// Run with Playwright available: NODE_PATH=/path/to/node_modules node tests/user-flow.cjs
// Uses isolated API fixtures so checking the flow never changes personal progress.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { modules, legacyLesson, corePracticeLoop, legacyDayToLessonKey } = require("../data/courseSeed");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const withProgress = (lesson) => ({
      ...lesson,
      progress: { status: "not_started", notes: "", selfRating: null },
    });
    const course = {
      corePracticeLoop,
      modules: modules.map((module) => ({
        ...module,
        lessons: module.lessons.map(withProgress),
      })),
      legacyLesson: withProgress(legacyLesson),
    };
    const lessons = () => course.modules.flatMap((module) => module.lessons);
    const logs = [];
    let failCompletion = true;
    let feedbackCapabilities = { transcriptionAvailable: false, judgeAvailable: false };
    let recordingRows = [];
    let feedback = null;
    let feedbackMessages = [];
    let feedbackGets = 0;
    let finishFeedback = false;
    const verdict = {
      overallScore: 8,
      summary: "<script>unsafe verdict</script>",
      rubric: Object.fromEntries(["clarity", "structure", "deliveryPace", "fillerControl", "lessonGoalFit"].map((key) => [key, { score: 4, justification: "Thoughtful delivery" }])),
      strengths: ["Clear message"],
      improvements: ["Pause"],
      nextDrill: "Practice again",
      progressNote: "Making progress",
    };
    await page.route("**/api/**", async (route) => {
      const request = route.request(),
        url = new URL(request.url());
      let result;
      if (url.pathname === "/api/auth/me")
        result = {
          id: "fixture-user",
          email: "fixture@example.com",
          name: "Fixture Speaker",
        };
      else if (url.pathname === "/api/feedback/capabilities") result = feedbackCapabilities;
      else if (url.pathname === "/api/recordings") result = recordingRows;
      else if (/^\/api\/recordings\/[^/]+\/media$/.test(url.pathname))
        return route.fulfill({ status: 404, body: "Fixture media unavailable" });
      else if (/^\/api\/recordings\/[^/]+\/feedback\/messages$/.test(url.pathname)) {
        feedbackMessages = [
          ...feedbackMessages,
          { role: "user", content: request.postDataJSON().content },
          { role: "assistant", content: "<img src=x onerror=alert(1)> coaching" },
        ];
        result = { messages: feedbackMessages };
      } else if (/^\/api\/recordings\/[^/]+\/feedback$/.test(url.pathname)) {
        if (request.method() === "POST") {
          feedback = { status: "pending" };
          recordingRows[0].feedbackStatus = "pending";
          result = feedback;
        } else {
          feedbackGets++;
          if (finishFeedback && feedback?.status === "pending") {
            feedback = {
              status: "completed",
              transcriptText: "<script>unsafe transcript</script>",
              segments: [{ start: 0, end: 2, text: "Hello" }],
              metrics: { wordsPerMinute: 60, durationSeconds: 2, wordCount: 2, fillerWords: { total: 1, byWord: { um: 1 } }, pauses: { count: 1, longestSeconds: 2 } },
              verdict,
            };
            recordingRows[0].feedbackStatus = "completed";
          }
          result = { feedback, messages: feedbackMessages, capabilities: feedbackCapabilities };
        }
      }
      else if (url.pathname === "/api/config")
        result = { directRecordingUpload: false, recordingUploadError: null };
      else if (url.pathname === "/api/course") result = course;
      else if (url.pathname === "/api/logs" && request.method() === "GET")
        result = logs;
      else if (url.pathname === "/api/logs") {
        const data = request.postDataJSON();
        assert.equal(data.notes, "<script>unsafe</script> I kept going.");
        result = {
          id: 1,
          lesson_key: data.lessonKey,
          day: lessons().find((lesson) => lesson.key === data.lessonKey)?.legacyDay ?? null,
          duration_minutes: data.durationMinutes,
          energy_level: data.energyLevel,
          confidence_level: data.confidenceLevel,
          notes: data.notes,
          created_at: "2026-09-08 12:00:00",
        };
        logs.unshift(result);
      } else {
        const data = request.postDataJSON();
        if (data.status === "completed" && failCompletion) {
          failCompletion = false;
          return route.fulfill({
            status: 500,
            json: { error: "Temporary save failure" },
          });
        }
        const key = decodeURIComponent(url.pathname.split("/").pop());
        const lesson =
          lessons().find((item) => item.key === key) ||
          (course.legacyLesson.key === key ? course.legacyLesson : null);
        lesson.progress = { ...lesson.progress, ...data };
        result = data;
      }
      await route.fulfill({ json: result });
    });
    await page.goto(process.env.APP_URL || "http://localhost:3000");
    await page
      .getByRole("heading", { name: "Your voice. A little stronger." })
      .waitFor();
    assert.equal(await page.locator(".highlight-card").count(), 5);
    assert.equal(await page.locator(".module-card").count(), 6);
    await page.locator("a.module-card", { hasText: "Organization" }).click();
    await page.waitForURL(/#module\/organization/);
    await page.locator(".progress-row").first().waitFor();
    assert.equal(await page.locator(".progress-row").count(), 6);
    assert.equal(new URL(page.url()).hash, "#module/organization");
    await page.screenshot({
      path: "/tmp/speakwell-desktop.png",
      fullPage: true,
    });
    await page.getByRole("link", { name: "My progress", exact: true }).click();
    await page.getByRole("heading", { name: "Look how far you’re going." }).waitFor();
    assert.equal(await page.locator(".progress-row").count(), lessons().length);
    for (const lesson of lessons()) {
      assert.equal(lesson.resources.length, 2);
      await page.locator(`.progress-row button[data-lesson="${lesson.key}"]`).click();
      await page.locator("#practice-title").waitFor();
      assert.equal(new URL(page.url()).hash, `#lesson/${lesson.key}`);
      assert.equal(await page.locator("dialog").count(), 0);
      const link = page.locator(".resource-card a");
      assert.equal(await link.getAttribute("href"), lesson.resources[0].url);
      assert.equal(await link.getAttribute("target"), "_blank");
      assert.equal(await page.locator(".resource-card li").count(), 3);
      await page
        .getByRole("link", { name: "Back to workshop", exact: true })
        .click();
      await page.getByRole("heading", { name: "Your voice. A little stronger." }).waitFor();
      await page.getByRole("link", { name: "My progress", exact: true }).click();
      await page.getByRole("heading", { name: "Look how far you’re going." }).waitFor();
    }
    const base = process.env.APP_URL || "http://localhost:3000";
    const titles = {
      "6.1": "Removing the Filter",
      "4.1": "The Volume Dial",
      "3.2": "Conquering Filler Words",
      "6.2": "Speak with a Smile",
      "1.1": "Past, Present, Future",
      "legacy.6": "Integration & Recap (legacy)",
      "3.1": "BLUF",
      "5.1": "Word Association Lightning",
      "1.2": "What? So What? Now What?",
      "1.3": "PREP",
    };
    for (let day = 1; day <= 10; day += 1) {
      await page.goto(`${base}/#day/${day}`);
      const key = legacyDayToLessonKey[day];
      await page.getByRole("heading", { name: titles[key], exact: true }).waitFor();
      assert.equal(
        new URL(page.url()).hash,
        day === 6 ? "#day/6" : `#lesson/${key}`,
      );
    }
    await page.goto(`${base}/#day/5`);
    await page
      .getByRole("heading", { name: "Past, Present, Future", exact: true })
      .waitFor();
    await page.reload();
    await page
      .getByRole("heading", { name: "Past, Present, Future", exact: true })
      .waitFor();
    assert.equal(new URL(page.url()).hash, "#lesson/1.1");
    await page.getByRole("link", { name: "Next lesson", exact: true }).click();
    await page
      .getByRole("heading", { name: "What? So What? Now What?", exact: true })
      .waitFor();
    await page.goBack();
    await page
      .getByRole("heading", { name: "Past, Present, Future", exact: true })
      .waitFor();
    await page.goForward();
    await page
      .getByRole("heading", { name: "What? So What? Now What?", exact: true })
      .waitFor();
    await page.screenshot({
      path: "/tmp/speakwell-day-desktop.png",
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "Back to workshop", exact: true })
      .click();
    await page.getByRole("button", { name: "Start practice" }).click();
    await page.getByRole("button", { name: "Let’s practice" }).click();
    await page
      .getByRole("button", { name: "Start timer", exact: true })
      .click();
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    assert.notEqual(await page.locator("#timer-time").textContent(), "02:00");
    await page
      .getByRole("button", { name: "Resume timer", exact: true })
      .click();
    await page.getByRole("link", { name: "My progress", exact: true }).click();
    await page.goBack();
    await page
      .getByRole("button", { name: "Resume timer", exact: true })
      .waitFor();
    const returnedTime = await page.locator("#timer-time").textContent();
    await page.waitForTimeout(1100);
    assert.equal(
      await page.locator("#timer-time").textContent(),
      returnedTime,
      "Timer pauses when leaving the lesson",
    );
    await page.getByRole("button", { name: "Finish & reflect" }).click();
    await page
      .getByLabel("Your reflection")
      .fill("<script>unsafe</script> I kept going.");
    await page.getByLabel("Confidence (1–10)").fill("7");
    await page
      .getByRole("link", { name: "Practice journal", exact: true })
      .click();
    await page.goBack();
    await page.getByLabel("Your reflection").waitFor();
    assert.equal(
      await page.getByLabel("Your reflection").inputValue(),
      "<script>unsafe</script> I kept going.",
    );
    await page.getByRole("button", { name: "Save & complete lesson" }).click();
    await page.getByRole("button", { name: "Retry save" }).waitFor();
    assert.equal(logs.length, 1);
    await page.getByRole("button", { name: "Retry save" }).click();
    await page
      .getByRole("heading", { name: "You showed up for your voice." })
      .waitFor();
    assert.equal(logs.length, 1, "Retry must not duplicate a saved session");
    await page.getByRole("button", { name: "View your journal" }).click();
    await page.getByText("<script>unsafe</script> I kept going.").waitFor();
    assert.equal(await page.locator(".journal-entry script").count(), 0);
    await page.reload();
    await page.getByText("<script>unsafe</script> I kept going.").waitFor();
    await page.getByRole("link", { name: "My workshop", exact: true }).click();
    await page
      .getByRole("heading", { name: "What? So What? Now What?", exact: true })
      .first()
      .waitFor();
    for (const width of [390, 760]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `No horizontal overflow at ${width}px`,
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: "/tmp/speakwell-mobile.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Start practice" }).click();
    await page.getByRole("button", { name: "Let’s practice" }).click();
    await page.getByRole("button", { name: "Finish & reflect" }).click();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Lesson page fits mobile viewport",
    );
    await page.screenshot({
      path: "/tmp/speakwell-day-mobile.png",
      fullPage: true,
    });
    await page.getByLabel("Minutes practiced").fill("0");
    await page.getByRole("button", { name: "Save & complete lesson" }).click();
    assert.equal(
      await page.locator("#minutes").evaluate((el) => el.validity.valid),
      false,
    );
    assert.equal(logs.length, 1);
    recordingRows = [{
      id: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", lesson_key: "1.1",
      mime_type: "audio/webm", size_bytes: 1024, duration_seconds: 2,
      created_at: "2026-09-08 12:00:00", feedbackStatus: null,
    }];
    await page.reload();
    await page.getByText("Feedback unavailable on this deployment.").waitFor();
    assert.equal(await page.getByRole("link", { name: "Download", exact: true }).count(), 1);
    feedbackCapabilities = { transcriptionAvailable: true, judgeAvailable: true };
    await page.reload();
    await page.getByRole("button", { name: "Get feedback" }).click();
    await page.getByText("Pending", { exact: true }).waitFor();
    finishFeedback = true;
    await page.getByText("Ready", { exact: true }).waitFor({ timeout: 5000 });
    await page.getByText("<script>unsafe transcript</script>").waitFor();
    await page.getByText("<script>unsafe verdict</script>").waitFor();
    assert.equal(await page.locator(".take-feedback script").count(), 0);
    assert.equal(await page.locator(".feedback-rubric > div").count(), 5);
    await page.getByText("Timestamped segments").click();
    await page.getByText("0.0–2.0s").waitFor();
    await page.getByLabel("Ask a follow-up question").fill("<b>Question</b>");
    await page.getByRole("button", { name: "Ask coach" }).click();
    await page.getByText("<img src=x onerror=alert(1)> coaching").waitFor();
    assert.equal(await page.locator(".take-feedback img").count(), 0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("link", { name: "Practice journal", exact: true }).click();
    await page.getByRole("button", { name: "Show feedback" }).click();
    await page.getByText("<b>Question</b>").waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    feedbackCapabilities = { transcriptionAvailable: false, judgeAvailable: false };
    feedback.verdict = null;
    await page.reload();
    await page.getByRole("button", { name: "Show feedback" }).click();
    await page.getByText("AI judging requires ANTHROPIC_API_KEY.").waitFor();
    await page.getByText("<script>unsafe transcript</script>").waitFor();
    assert.equal(await page.locator(".feedback-chat").count(), 0);
    feedbackCapabilities = { transcriptionAvailable: true, judgeAvailable: true };
    feedback = { status: "failed", errorMessage: "Try again." };
    recordingRows[0].feedbackStatus = "failed";
    finishFeedback = false;
    await page.reload();
    await page.getByRole("button", { name: "Retry feedback" }).click();
    await page.getByText("Pending", { exact: true }).waitFor();
    feedback = { status: "pending" };
    recordingRows[0].feedbackStatus = "pending";
    finishFeedback = false;
    await page.reload();
    await page.getByText("Pending", { exact: true }).waitFor();
    await page.getByRole("link", { name: "My workshop", exact: true }).click();
    const getsAfterNavigation = feedbackGets;
    await page.waitForTimeout(2300);
    assert.equal(feedbackGets, getsAfterNavigation, "Polling stops after navigation");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: module and lesson screens, legacy day links, Back/Forward, retained drafts, auto-paused timers, resources, completion retries, journal, validation, and mobile layouts.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
