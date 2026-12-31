const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  DEFAULT_FILLER_WORDS,
  DEFAULT_PAUSE_THRESHOLD_SECONDS,
  computeDeliveryMetrics,
  getFillerWords,
  getPauseThresholdSeconds,
} = require("../../lib/metrics");

test("computes word count, duration, and rounded words per minute", () => {
  const metrics = computeDeliveryMetrics({
    text: "Clear ideas arrive with practice.",
    durationSeconds: 30,
  });
  assert.equal(metrics.wordCount, 5);
  assert.equal(metrics.durationSeconds, 30);
  assert.equal(metrics.wordsPerMinute, 10);
});

test("counts single and multi-word fillers without double-counting", () => {
  const metrics = computeDeliveryMetrics({
    text: "Um, you know, I mean—like, LIKE!",
    durationSeconds: 60,
  });
  assert.equal(metrics.fillerWords.total, 5);
  assert.deepEqual(metrics.fillerWords.byWord, {
    "you know": 1,
    "i mean": 1,
    um: 1,
    like: 2,
  });
});

test("uses custom filler words and matches word boundaries case-insensitively", () => {
  assert.deepEqual(getFillerWords("  well, sort of, WELL,, "), [
    "well",
    "sort of",
  ]);
  const metrics = computeDeliveryMetrics({
    text: "Well, wellness is different; WELL!",
    durationSeconds: 60,
    fillerWords: getFillerWords("well"),
  });
  assert.equal(metrics.fillerWords.total, 2);
  assert.deepEqual(metrics.fillerWords.byWord, { well: 2 });
});

test("detects pauses between sorted segments and derives duration", () => {
  const metrics = computeDeliveryMetrics({
    text: "One two three.",
    segments: [
      { start: 0, end: 1 },
      { start: 3, end: 4 },
      { start: 6, end: 7 },
    ],
  });
  assert.equal(metrics.durationSeconds, 7);
  assert.equal(metrics.wordsPerMinute, 25.7);
  assert.equal(metrics.pauses.count, 2);
  assert.equal(metrics.pauses.longestSeconds, 2);
  assert.equal(metrics.pauses.averageSeconds, 2);
  assert.deepEqual(metrics.pauses.items, [
    { start: 1, end: 3, duration: 2 },
    { start: 4, end: 6, duration: 2 },
  ]);
  assert.equal(metrics.pauses.thresholdSeconds, DEFAULT_PAUSE_THRESHOLD_SECONDS);
});

test("handles empty text, zero duration, and invalid environment values", () => {
  const metrics = computeDeliveryMetrics({ text: "", durationSeconds: 0 });
  assert.equal(metrics.wordCount, 0);
  assert.equal(metrics.durationSeconds, 0);
  assert.equal(metrics.wordsPerMinute, 0);
  assert.deepEqual(metrics.fillerWords.byWord, {});
  assert.equal(metrics.pauses.count, 0);
  assert.deepEqual(getFillerWords(undefined), DEFAULT_FILLER_WORDS);
  assert.equal(getPauseThresholdSeconds("2.25"), 2.25);
  assert.equal(getPauseThresholdSeconds("0"), DEFAULT_PAUSE_THRESHOLD_SECONDS);
});
