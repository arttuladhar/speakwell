const { findLesson } = require("../data/courseSeed");
const {
  computeDeliveryMetrics,
  getFillerWords,
  getPauseThresholdSeconds,
} = require("./metrics");
const whisperDefaults = require("./whisper");
const judgeDefaults = require("./judge");
const databaseDefaults = require("../db");

const SAFE_FAILURE = "Feedback processing failed. Please retry.";

function parseJson(value, fallback = null) {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function feedbackPayload(row) {
  if (!row) return null;
  return {
    recordingId: row.recording_id,
    status: row.status,
    errorMessage: row.error_message || null,
    transcriptText: row.transcript_text ?? null,
    segments: parseJson(row.segments_json, null),
    metrics: parseJson(row.metrics_json, null),
    verdict: parseJson(row.verdict_json, null),
    model: row.model || null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function createFeedbackService({
  db = databaseDefaults,
  whisper = whisperDefaults,
  judge = judgeDefaults,
  env = process.env,
  fetchImpl = globalThis.fetch,
} = {}) {
  const jobs = new Map();

  function capabilities() {
    return {
      transcriptionAvailable: whisper.isWhisperConfigured(env).available,
      judgeAvailable: judge.isJudgeConfigured(env).available,
    };
  }

  async function getFeedback(recordingId, userId) {
    return db.get(
      "SELECT * FROM recording_feedback WHERE recording_id = ? AND user_id = ?",
      [recordingId, userId],
    );
  }

  async function getMessages(recordingId, userId) {
    const rows = await db.all(
      `SELECT id, role, content, created_at FROM recording_feedback_messages
       WHERE recording_id = ? AND user_id = ? ORDER BY id`,
      [recordingId, userId],
    );
    return rows.map((row) => ({
      id: row.id,
      role: row.role,
      content: row.content,
      createdAt: row.created_at,
    }));
  }

  async function persistFields(recordingId, userId, fields) {
    const assignments = [];
    const values = [];
    const allowed = {
      status: "status",
      errorMessage: "error_message",
      transcriptText: "transcript_text",
      segments: "segments_json",
      metrics: "metrics_json",
      verdict: "verdict_json",
      model: "model",
    };
    for (const [key, column] of Object.entries(allowed)) {
      if (!Object.hasOwn(fields, key)) continue;
      assignments.push(`${column} = ?`);
      const value = fields[key];
      values.push(
        ["segments", "metrics", "verdict"].includes(key) && value !== null
          ? JSON.stringify(value)
          : value,
      );
    }
    assignments.push("updated_at = CURRENT_TIMESTAMP");
    await db.run(
      `UPDATE recording_feedback SET ${assignments.join(", ")}
       WHERE recording_id = ? AND user_id = ?`,
      [...values, recordingId, userId],
    );
  }

  async function loadAudio(recording) {
    if (Buffer.isBuffer(recording.media) && recording.media.length) {
      return recording.media;
    }
    if (recording.blob_url && typeof fetchImpl === "function") {
      let url;
      try {
        url = new URL(recording.blob_url);
      } catch {
        throw new Error("Recording audio is unavailable.");
      }
      if (url.protocol !== "https:") throw new Error("Recording audio is unavailable.");
      const response = await fetchImpl(url);
      if (!response.ok) throw new Error("Recording audio is unavailable.");
      const data = Buffer.from(await response.arrayBuffer());
      if (!data.length) throw new Error("Recording audio is unavailable.");
      return data;
    }
    throw new Error("Recording audio is unavailable.");
  }

  async function userReflection(userId, lessonKey) {
    const progress = await db.get(
      `SELECT notes, self_rating FROM user_progress
       WHERE user_id = ? AND lesson_key = ?`,
      [userId, lessonKey],
    );
    const logs = await db.all(
      `SELECT confidence_level, energy_level, notes, created_at
       FROM user_practice_logs WHERE user_id = ? AND lesson_key = ?
       ORDER BY created_at DESC, id DESC LIMIT 5`,
      [userId, lessonKey],
    );
    return {
      notes: progress?.notes || "",
      selfRating: progress?.self_rating ?? null,
      recentPracticeLogs: logs.map((log) => ({
        confidence: log.confidence_level ?? null,
        energy: log.energy_level ?? null,
        notes: log.notes || "",
        createdAt: log.created_at,
      })),
    };
  }

  async function previousTakes(recording, userId) {
    const rows = await db.all(
      `SELECT r.id, r.created_at, r.duration_seconds, f.metrics_json, f.verdict_json
       FROM user_recordings r
       LEFT JOIN recording_feedback f
         ON f.recording_id = r.id AND f.user_id = r.user_id
       WHERE r.user_id = ? AND r.lesson_key = ? AND r.id <> ?
       ORDER BY r.created_at DESC LIMIT 10`,
      [userId, recording.lesson_key, recording.id],
    );
    return rows.map((row) => {
      const metrics = parseJson(row.metrics_json, {});
      const verdict = parseJson(row.verdict_json, {});
      return {
        createdAt: row.created_at,
        durationSeconds: row.duration_seconds ?? metrics.durationSeconds ?? null,
        wordsPerMinute: metrics.wordsPerMinute ?? null,
        fillerTotal: metrics.fillerWords?.total ?? null,
        overallScore: verdict.overallScore ?? null,
        summary: verdict.summary ?? null,
      };
    });
  }

  async function getJudgeContext(recording, userId) {
    const [reflection, earlierTakes] = await Promise.all([
      userReflection(userId, recording.lesson_key),
      previousTakes(recording, userId),
    ]);
    return { reflection, previousTakes: earlierTakes };
  }

  async function processRecording({ recording, userId, judgeOnly }) {
    const existing = await getFeedback(recording.id, userId);
    let transcript = existing?.transcript_text || "";
    let segments = parseJson(existing?.segments_json, []);
    let metrics = parseJson(existing?.metrics_json, null);

    if (!judgeOnly) {
      const audio = await loadAudio(recording);
      const transcription = await whisper.transcribeAudioBuffer(
        audio,
        recording.mime_type,
      );
      transcript = typeof transcription?.text === "string" ? transcription.text : "";
      segments = Array.isArray(transcription?.segments) ? transcription.segments : [];
      metrics = computeDeliveryMetrics({
        text: transcript,
        segments,
        durationSeconds: recording.duration_seconds,
        fillerWords: getFillerWords(env.FILLER_WORDS),
        pauseThresholdSeconds: getPauseThresholdSeconds(env.PAUSE_THRESHOLD_SECONDS),
      });
      const judgeAvailable = judge.isJudgeConfigured(env).available;
      await persistFields(recording.id, userId, {
        transcriptText: transcript,
        segments,
        metrics,
        status: judgeAvailable ? "judging" : "completed",
        errorMessage: null,
        verdict: null,
        model: null,
      });
      if (!judgeAvailable) return;
    } else {
      await persistFields(recording.id, userId, {
        status: "judging",
        errorMessage: null,
      });
    }

    const lesson = findLesson(recording.lesson_key);
    if (!lesson) throw new Error("Lesson not found.");
    const { reflection, previousTakes: earlierTakes } = await getJudgeContext(
      recording,
      userId,
    );
    const judged = await judge.judgeRecording({
      recording: {
        id: recording.id,
        mime_type: recording.mime_type,
        duration_seconds: recording.duration_seconds,
        created_at: recording.created_at,
      },
      lesson,
      transcript,
      segments,
      metrics,
      reflection,
      previousTakes: earlierTakes,
      model: judge.isJudgeConfigured(env).model,
    });
    const verdict = judged?.verdict || judged;
    const model = judged?.model || judge.isJudgeConfigured(env).model || null;
    await persistFields(recording.id, userId, {
      verdict,
      model,
      status: "completed",
      errorMessage: null,
    });
  }

  async function startFeedback({ recording, userId, judgeOnly = false }) {
    if (!recording || !recording.id || !userId) {
      throw new TypeError("A user-owned recording is required.");
    }
    const current = jobs.get(recording.id);
    if (current) {
      await current.ready;
      return feedbackPayload(await getFeedback(recording.id, userId));
    }

    let resolveReady;
    let rejectReady;
    const entry = {
      ready: new Promise((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
      }),
    };
    jobs.set(recording.id, entry);

    void (async () => {
      try {
        await db.run(
          `INSERT INTO recording_feedback
            (recording_id, user_id, status, created_at, updated_at)
           VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT (recording_id) DO UPDATE SET
             status = excluded.status, error_message = NULL,
             updated_at = CURRENT_TIMESTAMP`,
          [recording.id, userId, judgeOnly ? "judging" : "pending"],
        );
        const feedback = await getFeedback(recording.id, userId);
        resolveReady(feedbackPayload(feedback));
        try {
          await processRecording({ recording, userId, judgeOnly });
        } catch {
          try {
            await persistFields(recording.id, userId, {
              status: "failed",
              errorMessage: SAFE_FAILURE,
            });
          } catch {
            console.error("Could not persist failed feedback status.");
          }
        }
      } catch (error) {
        rejectReady(error);
      } finally {
        jobs.delete(recording.id);
      }
    })();
    return entry.ready;
  }

  return {
    capabilities,
    feedbackPayload,
    getFeedback,
    getJudgeContext,
    getMessages,
    startFeedback,
  };
}

module.exports = { createFeedbackService, feedbackPayload };
