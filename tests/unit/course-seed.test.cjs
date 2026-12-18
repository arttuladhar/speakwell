const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const {
  corePracticeLoop,
  curriculumLessons,
  findLesson,
  legacyDayToLessonKey,
  legacyLesson,
  modules,
  pillars,
} = require("../../data/courseSeed");

const expectedOrder = {
  organization: ["1.1", "1.2", "1.3", "1.4", "1.5", "1.checkpoint"],
  precision: ["2.1", "2.2", "2.3", "2.4", "2.checkpoint"],
  conciseness: ["3.1", "3.2", "3.3", "3.4", "3.checkpoint"],
  eloquence: ["4.1", "4.2", "4.3", "4.4", "4.checkpoint"],
  relevance: ["5.1", "5.2", "5.3", "5.4", "5.checkpoint"],
  confidence: ["6.1", "6.2", "6.3", "6.4", "6.checkpoint", "6.capstone"],
};

test("course seed defines six pillar modules and the lesson map", () => {
  assert.deepEqual(pillars, [
    "Organization",
    "Precision",
    "Conciseness",
    "Eloquence",
    "Relevance",
    "Confidence",
  ]);
  assert.equal(modules.length, 6);
  assert.deepEqual(
    modules.map((module) => module.slug),
    Object.keys(expectedOrder),
  );
  for (const module of modules) {
    assert.equal(module.pillar, module.title);
    assert.deepEqual(
      module.lessons.map((lesson) => lesson.key),
      expectedOrder[module.slug],
    );
    for (const lesson of module.lessons) {
      assert.equal(lesson.pillar, module.pillar);
      assert.equal(lesson.category, module.pillar);
    }
  }
  assert.deepEqual(legacyDayToLessonKey, {
    1: "6.1",
    2: "4.1",
    3: "3.2",
    4: "6.2",
    5: "1.1",
    6: "legacy.6",
    7: "3.1",
    8: "5.1",
    9: "1.2",
    10: "1.3",
  });
});

test("every lesson keeps the prepare, practice, reflect shape and two resources", () => {
  for (const lesson of [...curriculumLessons(), legacyLesson]) {
    assert.ok(lesson.title);
    assert.ok(lesson.focus);
    assert.ok(lesson.presentation);
    assert.ok(lesson.exerciseDuration);
    assert.equal(typeof lesson.durationSeconds, "number");
    assert.ok(lesson.exercise.length > 0);
    assert.ok(lesson.reflection.length > 0);
    assert.equal(lesson.resources.length, 2);
    assert.equal(lesson.resources[0].type, "Article");
    assert.ok(lesson.resources[0].url);
    assert.equal(lesson.resources[1].type, "Practice card");
    assert.equal(lesson.resources[1].steps.length, 3);
  }
  assert.equal(corePracticeLoop.length, 3);
});

test("migrated lessons keep their original exercise, reflection, and resource text", () => {
  const preserved = {
    "6.1": ["Pick any object nearby.", "Your no-filter prompt bank"],
    "4.1": [
      "Speak on any topic while changing volume every 15-20 seconds.",
      "One sentence, three deliveries",
    ],
    "3.2": [
      "Aim for zero fillers (um/uh).",
      "A pause-and-listen scorecard",
    ],
    "6.2": [
      "Pick a positive topic and smile for 3 seconds before speaking.",
      "Match your face to your message",
    ],
    "1.1": [
      "Use signposts: In the past..., But now..., And in the future....",
      "Your three-part story outline",
    ],
    "3.1": [
      "Stop immediately after the BLUF.",
      "Answer-first flash prompts",
    ],
    "5.1": [
      "Part 2 (30-45s): Explain why using natural associations.",
      "The “because” bridge",
    ],
    "1.2": [
      "Use signposts: What's happening is..., This is important because..., So our next step is....",
      "A one-minute update template",
    ],
    "1.3": [
      "Point: restate your claim as the conclusion.",
      "Build your first PREP argument",
    ],
    "legacy.6": [
      "Complete five 2-minute recordings.",
      "Drill 1: Fluency only.",
      "Drill 2: Volume variety only.",
      "Drill 3: No fillers only.",
      "Drill 4: Smile and expression only.",
      "Drill 5: Past-Present-Future structure only.",
      "Your five-skill review sheet",
    ],
  };
  for (const [key, snippets] of Object.entries(preserved)) {
    const lesson = findLesson(key);
    const blob = JSON.stringify({
      exercise: lesson.exercise,
      reflection: lesson.reflection,
      resources: lesson.resources,
      focus: lesson.focus,
      presentation: lesson.presentation,
      exerciseDuration: lesson.exerciseDuration,
    });
    for (const snippet of snippets) assert.ok(blob.includes(snippet), `${key} lost: ${snippet}`);
  }
  assert.ok(
    findLesson("5.1").resources[0].description.includes("Day 10"),
    "Existing resource wording stays even when it names an old lesson",
  );
  assert.equal(legacyLesson.displayTitle, "Integration & Recap (legacy)");
  assert.equal(legacyLesson.title, "Integration & Recap");
});

test("day 6 drills move to the checkpoints of the pillars they train", () => {
  const drills = {
    "6.checkpoint": ["Drill 1: Fluency only.", "Drill 4: Smile and expression only."],
    "4.checkpoint": ["Drill 2: Volume variety only."],
    "3.checkpoint": ["Drill 3: No fillers only."],
    "1.checkpoint": ["Drill 5: Past-Present-Future structure only."],
  };
  for (const [key, lines] of Object.entries(drills)) {
    for (const line of lines) {
      assert.ok(findLesson(key).exercise.includes(line), `${key} missing ${line}`);
    }
    assert.equal(findLesson(key).kind, "checkpoint");
  }
  assert.equal(findLesson("2.checkpoint").kind, "checkpoint");
  assert.equal(findLesson("5.checkpoint").kind, "checkpoint");
  assert.equal(findLesson("6.capstone").kind, "capstone");
  assert.equal(findLesson("6.capstone").title, "Talk using all pillars");
});

test("new lessons do not use day wording and link a source for their claims", () => {
  const dayWord = /\b[Dd]ays?\b/;
  for (const lesson of curriculumLessons()) {
    if (lesson.legacyDay) continue;
    const blob = JSON.stringify(lesson);
    assert.equal(dayWord.test(blob), false, `${lesson.key} contains day wording`);
    assert.ok(lesson.resources.some((resource) => resource.url), lesson.key);
  }
});

test("the client no longer keeps a second copy of titles, durations, or categories", () => {
  const ui = fs.readFileSync(path.join(__dirname, "../../public/ui.js"), "utf8");
  assert.equal(ui.includes("titles:"), false);
  assert.equal(ui.includes("durations:"), false);
  assert.equal(ui.includes("categories:"), false);
  const files = ["public/app.js", "public/views.js", "public/recordings.js", "public/index.html"];
  const forbidden = [
    /10 focused days/,
    /Days completed/,
    /10-day journey/,
    /complete day/i,
    /this day/i,
    /Previous day/,
    /Next day/,
    /one day at a time/i,
    /Start today’s practice/,
    /Day \$\{/,
  ];
  for (const file of files) {
    const source = fs.readFileSync(path.join(__dirname, "../../", file), "utf8");
    for (const pattern of forbidden) {
      assert.equal(pattern.test(source), false, `${file} matches ${pattern}`);
    }
  }
});
