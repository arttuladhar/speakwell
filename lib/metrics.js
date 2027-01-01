const DEFAULT_FILLER_WORDS = [
  "um",
  "uh",
  "like",
  "you know",
  "so",
  "actually",
  "basically",
  "right",
  "i mean",
  "kind of",
  "sort of",
  "literally",
];
const DEFAULT_PAUSE_THRESHOLD_SECONDS = 1.5;

function getFillerWords(envValue) {
  if (typeof envValue !== "string" || !envValue.trim()) {
    return [...DEFAULT_FILLER_WORDS];
  }
  return [
    ...new Set(
      envValue
        .split(",")
        .map((word) => word.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

function getPauseThresholdSeconds(envValue) {
  const threshold = Number(envValue);
  return Number.isFinite(threshold) && threshold > 0
    ? threshold
    : DEFAULT_PAUSE_THRESHOLD_SECONDS;
}

function roundToOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

function getSegmentBounds(segments) {
  const valid = (Array.isArray(segments) ? segments : [])
    .map((segment) => ({
      start: Number(segment?.start),
      end: Number(segment?.end),
    }))
    .filter(
      (segment) =>
        Number.isFinite(segment.start) &&
        Number.isFinite(segment.end) &&
        segment.start >= 0 &&
        segment.end >= segment.start,
    );
  if (!valid.length) return { valid, duration: 0 };
    const end = valid.reduce(
      (latest, segment) => Math.max(latest, segment.end),
      0,
    );
    return { valid, duration: end };
}

function fillerExpression(word) {
  const escaped = word
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return new RegExp(`\\b${escaped}\\b`, "gi");
}

function countFillers(text, fillerWords) {
  const occupied = [];
  const byWord = {};
  const sortedWords = [...new Set(fillerWords.map((word) => word.trim().toLowerCase()))]
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);

  for (const word of sortedWords) {
    const matches = text.matchAll(fillerExpression(word));
    let count = 0;
    for (const match of matches) {
      const start = match.index;
      const end = start + match[0].length;
      if (occupied.some((range) => start < range.end && end > range.start)) continue;
      occupied.push({ start, end });
      count += 1;
    }
    if (count) byWord[word] = count;
  }

  return {
    total: Object.values(byWord).reduce((total, count) => total + count, 0),
    byWord,
  };
}

function computeDeliveryMetrics({
  text = "",
  segments = [],
  durationSeconds,
  fillerWords = DEFAULT_FILLER_WORDS,
  pauseThresholdSeconds = DEFAULT_PAUSE_THRESHOLD_SECONDS,
} = {}) {
  const transcript = typeof text === "string" ? text : "";
  const words = transcript.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || [];
  const { valid: validSegments, duration: derivedDuration } =
    getSegmentBounds(segments);
  const providedDuration = Number(durationSeconds);
  const duration =
    Number.isFinite(providedDuration) && providedDuration > 0
      ? providedDuration
      : derivedDuration;
  const threshold =
    Number.isFinite(Number(pauseThresholdSeconds)) &&
    Number(pauseThresholdSeconds) > 0
      ? Number(pauseThresholdSeconds)
      : DEFAULT_PAUSE_THRESHOLD_SECONDS;
  const fillerCounts = countFillers(
    transcript,
    Array.isArray(fillerWords) ? fillerWords : DEFAULT_FILLER_WORDS,
  );
  const sortedSegments = [...validSegments].sort(
    (left, right) => left.start - right.start || left.end - right.end,
  );
  const pauseItems = [];

  for (let index = 1; index < sortedSegments.length; index += 1) {
    const start = sortedSegments[index - 1].end;
    const end = sortedSegments[index].start;
    const gap = end - start;
    if (gap >= threshold) pauseItems.push({ start, end, duration: gap });
  }

  return {
    wordCount: words.length,
    durationSeconds: duration,
    wordsPerMinute:
      duration > 0 ? roundToOneDecimal((words.length / duration) * 60) : 0,
    fillerWords: {
      total: fillerCounts.total,
      perMinute: duration > 0 ? (fillerCounts.total / duration) * 60 : 0,
      byWord: fillerCounts.byWord,
    },
    pauses: {
      count: pauseItems.length,
      thresholdSeconds: threshold,
      longestSeconds: pauseItems.length
        ? pauseItems.reduce(
            (longest, pause) => Math.max(longest, pause.duration),
            0,
          )
        : 0,
      averageSeconds: pauseItems.length
        ? pauseItems.reduce((total, pause) => total + pause.duration, 0) /
          pauseItems.length
        : 0,
      items: pauseItems,
    },
  };
}

module.exports = {
  DEFAULT_FILLER_WORDS,
  DEFAULT_PAUSE_THRESHOLD_SECONDS,
  computeDeliveryMetrics,
  getFillerWords,
  getPauseThresholdSeconds,
};
