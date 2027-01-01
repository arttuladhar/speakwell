window.views = (() => {
  function renderResources(lesson, icon, escapeHtml) {
    if (!lesson.resources?.length) return "";
    return `<details class="learning-resources"><summary>${icon("book")} Supporting resources <span>${lesson.resources.length} optional learning tools</span></summary><div class="resource-list"><p>Explore before you start, or come back after practice. Articles open in a new tab.</p>${lesson.resources
      .map(
        (resource) =>
          `<article class="resource-card"><div class="resource-meta">${escapeHtml(resource.type)} · ${escapeHtml(resource.source)}</div>${resource.url ? `<h4><a href="${escapeHtml(resource.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(resource.title)} ${icon("arrow")}<span class="sr-only"> (opens in a new tab)</span></a></h4><p>${escapeHtml(resource.description)}</p>` : `<h4>${escapeHtml(resource.title)}</h4><ol>${resource.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>`}</article>`,
      )
      .join("")}</div></details>`;
  }

  function renderStats(course, logs, icon) {
    const lessons = course.modules.flatMap((module) => module.lessons);
    const completed = lessons.filter(
      (lesson) => lesson.progress.status === "completed",
    ).length;
    const rated = logs.filter((log) => log.confidence_level !== null);
    const confidence = rated.length
      ? (
          rated.reduce((total, log) => total + log.confidence_level, 0) /
          rated.length
        ).toFixed(1)
      : "—";
    return `<section class="stats" aria-label="Your practice statistics"><div class="stat"><span class="stat-icon">${icon("check")}</span><div><strong>${completed}<span> / ${lessons.length}</span></strong><p>Lessons completed</p></div></div><div class="stat"><span class="stat-icon">${icon("clock")}</span><div><strong>${logs.reduce((total, log) => total + log.duration_minutes, 0)}<span> min</span></strong><p>Time invested in you</p></div></div><div class="stat"><span class="stat-icon">${icon("chart")}</span><div><strong>${confidence}<span> / 10</span></strong><p>Average self-rated confidence</p></div></div></section>`;
  }

  function getStatus(lesson, recommendedKey) {
    return lesson.progress.status === "completed"
      ? "Completed"
      : lesson.progress.status === "in_progress"
        ? "In progress"
        : lesson.key === recommendedKey
          ? "Up next"
          : "Not started";
  }

  function renderFeedback(feedback, messages, capabilities, escapeHtml) {
    const e = escapeHtml;
    const metrics = feedback?.metrics;
    const verdict = feedback?.verdict;
    const list = (items) =>
      `<ul>${(items || []).map((item) => `<li>${e(item)}</li>`).join("")}</ul>`;
    const rubric = [
      ["clarity", "Clarity"],
      ["structure", "Structure"],
      ["deliveryPace", "Delivery & Pace"],
      ["fillerControl", "Filler Control"],
      ["lessonGoalFit", "Lesson-Goal Fit"],
    ];
    const seconds = (value) => {
      const number = Number(value);
      return Number.isFinite(number) ? number.toFixed(1) : "0.0";
    };
    return `${feedback?.errorMessage ? `<p class="form-error">${e(feedback.errorMessage)}</p>` : ""}
      ${metrics ? `<section><h4>Delivery metrics</h4><div class="feedback-metrics"><span><strong>${e(metrics.wordsPerMinute)}</strong> WPM</span><span><strong>${e(seconds(metrics.durationSeconds))}s</strong> duration</span><span><strong>${e(metrics.wordCount)}</strong> words</span><span><strong>${e(metrics.fillerWords?.total ?? 0)}</strong> fillers</span><span><strong>${e(metrics.pauses?.count ?? 0)}</strong> long pauses · longest ${e(seconds(metrics.pauses?.longestSeconds))}s</span></div><div class="feedback-chips">${Object.entries(metrics.fillerWords?.byWord || {}).map(([word, count]) => `<span>${e(word)}: ${e(count)}</span>`).join("")}</div></section>` : ""}
      ${feedback?.transcriptText != null ? `<section><h4>Transcript</h4><p class="feedback-text">${e(feedback.transcriptText || "No speech detected.")}</p>${feedback.segments?.length ? `<details><summary>Timestamped segments</summary><ul class="feedback-segments">${feedback.segments.map((segment) => `<li><span>${e(seconds(segment.start))}–${e(seconds(segment.end))}s</span> ${e(segment.text)}</li>`).join("")}</ul></details>` : ""}</section>` : ""}
      ${verdict ? `<section><h4>AI Judge Scorecard <span class="feedback-score">${e(verdict.overallScore)} / 10</span></h4><p class="feedback-text">${e(verdict.summary)}</p><div class="feedback-rubric">${rubric.map(([key, label]) => `<div><strong>${e(label)} <span>${e(verdict.rubric?.[key]?.score)} / 5</span></strong><p>${e(verdict.rubric?.[key]?.justification)}</p></div>`).join("")}</div><h5>Strengths</h5>${list(verdict.strengths)}<h5>Top Improvements</h5>${list(verdict.improvements)}<div class="feedback-drill"><strong>Concrete Next Drill</strong><p>${e(verdict.nextDrill)}</p></div>${verdict.progressNote ? `<h5>Progress Note</h5><p class="feedback-text">${e(verdict.progressNote)}</p>` : ""}</section>` : feedback?.transcriptText != null && !capabilities.judgeAvailable ? '<p class="recording-hint">AI judging requires ANTHROPIC_API_KEY.</p>' : ""}
      ${capabilities.judgeAvailable && feedback?.transcriptText ? `<section><h4>Follow-up chat</h4><div class="feedback-thread">${(messages || []).map((message) => `<div class="feedback-message"><strong>${message.role === "user" ? "You" : "Coach"}</strong><p>${e(message.content)}</p></div>`).join("")}</div><form class="feedback-chat"><label>Ask a follow-up question<textarea name="content" required maxlength="2000"></textarea></label><button class="button secondary" type="submit">Ask coach</button><p class="form-error" role="alert"></p></form></section>` : ""}`;
  }

  return { getStatus, renderResources, renderStats, renderFeedback };
})();
