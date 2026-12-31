const path = require("path");
const { createHash } = require("node:crypto");
const express = require("express");
const { del, put } = require("@vercel/blob");
const { handleUpload } = require("@vercel/blob/client");
const {
  corePracticeLoop,
  curriculumLessons,
  findLesson,
  legacyLesson,
  modules,
} = require("./data/courseSeed");
const { all, get, initDb, isPostgres, run } = require("./db");
const whisper = require("./lib/whisper");
const judge = require("./lib/judge");
const { createFeedbackService } = require("./lib/feedbackService");
const {
  createSession,
  currentUser,
  destroySession,
  login,
  register,
  requireAuth,
  setSessionCookie,
} = require("./auth");

const app = express();
const PORT = process.env.PORT || 3000;
const defaultFeedbackDependencies = {
  db: { all, get, run },
  whisper,
  judge,
  env: process.env,
};
let feedbackService = createFeedbackService(defaultFeedbackDependencies);
let feedbackJudge = judge;

function setFeedbackDeps(dependencies = {}) {
  feedbackService = createFeedbackService({
    ...defaultFeedbackDependencies,
    ...dependencies,
    env: dependencies.env || process.env,
  });
  feedbackJudge = dependencies.judge || judge;
  return feedbackService;
}

function scheduleAutomaticFeedback(recordingId, userId) {
  if (
    !feedbackService.capabilities().transcriptionAvailable ||
    process.env.AUTO_FEEDBACK === "false"
  ) {
    return;
  }
  setImmediate(() => {
    void get(
      "SELECT * FROM user_recordings WHERE id = ? AND user_id = ?",
      [recordingId, userId],
    )
      .then((recording) => {
        if (recording) return feedbackService.startFeedback({ recording, userId });
        return null;
      })
      .catch(() => {
        console.error("Could not start automatic recording feedback.");
      });
  });
}

function progressFields(row) {
  return {
    status: row?.status || "not_started",
    notes: row?.notes || "",
    selfRating: row?.self_rating ?? null,
    completedAt: row?.completed_at ?? null,
    updatedAt: row?.updated_at ?? null,
  };
}

function lessonPayload(lesson, row) {
  return {
    key: lesson.key,
    kind: lesson.kind,
    title: lesson.title,
    displayTitle: lesson.displayTitle || lesson.title,
    pillar: lesson.pillar,
    category: lesson.category,
    legacyDay: lesson.legacyDay,
    focus: lesson.focus,
    presentation: lesson.presentation,
    exerciseDuration: lesson.exerciseDuration,
    durationSeconds: lesson.durationSeconds,
    exercise: lesson.exercise,
    reflection: lesson.reflection,
    resources: lesson.resources,
    progress: progressFields(row),
  };
}

async function ensureProgress(userId) {
  for (const lesson of [...curriculumLessons(), legacyLesson]) {
    await run(
      `INSERT INTO user_progress
        (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
       VALUES (?, ?, ?, 'not_started', '', NULL, NULL, CURRENT_TIMESTAMP)
       ON CONFLICT (user_id, lesson_key) DO NOTHING`,
      [userId, lesson.legacyDay, lesson.key],
    );
  }
}

// Fixed local account so contributors can sign in without registering. See README "Mock user".
const MOCK_USER = {
  name: "Demo Speaker",
  email: "demo@speakwell.dev",
  password: "password123",
};

async function seedMockUser() {
  const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
  if (isProduction || process.env.DISABLE_MOCK_USER === "true") return;
  try {
    await register(MOCK_USER);
    console.log(`Mock user ready → ${MOCK_USER.email} / ${MOCK_USER.password}`);
  } catch (error) {
    if (!/unique|duplicate/i.test(error.message)) throw error;
  }
}

app.use(express.json());
// Prevent conditional-GET caching from serving stale, per-user JSON (e.g. 304 with outdated recordings list).
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json(req.user);
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const user = await register(req.body || {});
    setSessionCookie(res, await createSession(user.id));
    res.status(201).json(user);
  } catch (error) {
    const duplicate = /unique|duplicate/i.test(error.message);
    res.status(duplicate ? 409 : 400).json({
      error: duplicate ? "An account with that email already exists." : error.message,
    });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const user = await login(req.body || {});
    setSessionCookie(res, await createSession(user.id));
    res.json(user);
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

app.post("/api/auth/logout", async (req, res, next) => {
  try {
    await destroySession(req, res);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

const recordingTypes = new Set([
  "video/webm",
  "audio/webm",
  "video/mp4",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
]);
const validRecordingId = (id) => /^[a-f0-9]{32}$/.test(id);
const maxRecordingBytes = 50 * 1024 * 1024;

async function uploadedBlobSize(blob) {
  if (Number.isSafeInteger(blob.size)) return blob.size;
  // Storage can briefly lag right after upload, so retry a few times before giving up.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    try {
      const response = await fetch(blob.url, { method: "HEAD" });
      if (!response.ok) continue;
      const header = response.headers.get("content-length");
      if (!header) continue;
      const size = Number(header);
      if (Number.isSafeInteger(size) && size > 0) return size;
    } catch {
      // Network hiccup: fall through and retry.
    }
  }
  return null;
}

app.post("/api/recordings/client-upload", async (req, res) => {
  if (!isPostgres || !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(404).json({ error: "Direct uploads are unavailable." });
  }
  if (!["blob.generate-client-token", "blob.upload-completed"].includes(req.body?.type)) {
    return res.status(400).json({ error: "Invalid recording upload request." });
  }
  try {
    const result = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await currentUser(req);
        if (!user) throw new Error("Please sign in to continue.");
        const recording = JSON.parse(clientPayload || "{}");
        const lesson = findLesson(recording.lessonKey);
        if (
          pathname !== `recordings/${recording.id}` ||
          !validRecordingId(recording.id) ||
          !lesson ||
          (recording.duration !== null &&
            (!Number.isInteger(recording.duration) ||
              recording.duration < 1 ||
              recording.duration > 86400)) ||
          !recordingTypes.has(recording.mime) ||
          !/^[a-f0-9]{64}$/.test(recording.checksum)
        ) {
          throw new Error("Invalid recording details.");
        }
        return {
          allowedContentTypes: [...recordingTypes],
          maximumSizeInBytes: maxRecordingBytes,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify({ ...recording, userId: user.id }),
          // Compute the callback URL from the request instead of relying on Vercel's
          // auto-injected VERCEL_URL/VERCEL_ENV vars, which require a project setting
          // ("Automatically expose System Environment Variables") that may be off.
          callbackUrl: `${req.headers["x-forwarded-proto"] || "https"}://${req.headers.host}${req.originalUrl}`,
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const recording = JSON.parse(tokenPayload || "{}");
        const expectedPathname = `recordings/${recording.id}`;
        const size = await uploadedBlobSize(blob);
        const sizeInvalid =
          !Number.isSafeInteger(size) || size <= 0 || size > maxRecordingBytes;
        if (
          blob.pathname !== expectedPathname ||
          blob.contentType !== recording.mime ||
          sizeInvalid
        ) {
          // Log which field mismatched; the client only sees a generic error.
          console.error("Recording upload mismatch:", {
            blobPathname: blob.pathname,
            expectedPathname,
            blobContentType: blob.contentType,
            expectedMime: recording.mime,
            blobSize: size,
            sizeInvalid,
          });
          throw new Error("Uploaded recording details did not match the request.");
        }
        const lesson = findLesson(recording.lessonKey);
        await run(
          `INSERT INTO user_recordings
            (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
          [
            recording.id,
            recording.userId,
            lesson.legacyDay,
            lesson.key,
            recording.mime,
            recording.duration,
            size,
            recording.checksum,
            blob.url,
            blob.pathname,
          ],
        );
        scheduleAutomaticFeedback(recording.id, recording.userId);
      },
    });
    res.status(200).json(result);
  } catch (error) {
    console.error("Could not authorize direct recording upload:", error);
    res.status(400).json({
      error:
        error.message?.includes("No blob credentials")
          ? "Recording storage credentials are unavailable. Verify BLOB_READ_WRITE_TOKEN in Vercel and redeploy."
          : "Could not start the recording upload. Check Vercel Function logs and retry.",
    });
  }
});

app.use("/api", requireAuth);

app.get("/api/config", (req, res) => {
  const directRecordingUpload = isPostgres && Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  res.json({
    directRecordingUpload,
    recordingUploadError:
      isPostgres && !directRecordingUpload
        ? "Recording storage is not configured. Set BLOB_READ_WRITE_TOKEN in Vercel."
        : null,
  });
});


app.get("/api/course", async (req, res) => {
  try {
    await ensureProgress(req.user.id);
    const rows = await all(
      `SELECT * FROM user_progress WHERE user_id = ?`,
      [req.user.id],
    );
    const byKey = new Map(rows.map((row) => [row.lesson_key, row]));
    const lessons = curriculumLessons();
    const completedLessons = lessons.filter(
      (lesson) => byKey.get(lesson.key)?.status === "completed",
    ).length;
    return res.json({
      corePracticeLoop,
      modules: modules.map((module) => ({
        slug: module.slug,
        number: module.number,
        title: module.title,
        pillar: module.pillar,
        summary: module.summary,
        lessons: module.lessons.map((lesson) =>
          lessonPayload(lesson, byKey.get(lesson.key)),
        ),
      })),
      legacyLesson: lessonPayload(legacyLesson, byKey.get(legacyLesson.key)),
      stats: {
        totalLessons: lessons.length,
        completedLessons,
        byPillar: modules.map((module) => ({
          pillar: module.pillar,
          slug: module.slug,
          total: module.lessons.length,
          completed: module.lessons.filter(
            (lesson) => byKey.get(lesson.key)?.status === "completed",
          ).length,
        })),
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.put("/api/progress/:lessonKey", async (req, res) => {
  try {
    const lesson = findLesson(req.params.lessonKey);
    const { status, notes, selfRating } = req.body;
    const validStatuses = new Set(["not_started", "in_progress", "completed"]);

    if (!lesson) {
      return res.status(400).json({ error: "Invalid lesson" });
    }

    if (!validStatuses.has(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const ratingValue =
      selfRating === null || selfRating === undefined
        ? null
        : Number(selfRating);
    if (
      ratingValue !== null &&
      (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 10)
    ) {
      return res
        .status(400)
        .json({ error: "selfRating must be between 1 and 10" });
    }

    await ensureProgress(req.user.id);
    const completedAt = status === "completed" ? "CURRENT_TIMESTAMP" : "NULL";
    await run(
      `
      UPDATE user_progress
      SET status = ?,
          notes = ?,
          self_rating = ?,
          completed_at = ${completedAt},
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ? AND lesson_key = ?
    `,
      [status, String(notes || ""), ratingValue, req.user.id, lesson.key],
    );

    const updated = await get(
      `SELECT * FROM user_progress WHERE user_id = ? AND lesson_key = ?`,
      [req.user.id, lesson.key],
    );
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/logs", async (req, res) => {
  try {
    const { lessonKey, durationMinutes, energyLevel, confidenceLevel, notes } =
      req.body;
    const lesson = findLesson(lessonKey);
    const parsedDuration = Number(durationMinutes);
    const parsedEnergy =
      energyLevel === undefined || energyLevel === null
        ? null
        : Number(energyLevel);
    const parsedConfidence =
      confidenceLevel === undefined || confidenceLevel === null
        ? null
        : Number(confidenceLevel);

    if (!lesson) {
      return res.status(400).json({ error: "Invalid lesson" });
    }
    if (
      !Number.isInteger(parsedDuration) ||
      parsedDuration < 1 ||
      parsedDuration > 180
    ) {
      return res
        .status(400)
        .json({ error: "durationMinutes must be between 1 and 180" });
    }
    if (
      parsedEnergy !== null &&
      (!Number.isInteger(parsedEnergy) || parsedEnergy < 1 || parsedEnergy > 10)
    ) {
      return res
        .status(400)
        .json({ error: "energyLevel must be between 1 and 10" });
    }
    if (
      parsedConfidence !== null &&
      (!Number.isInteger(parsedConfidence) ||
        parsedConfidence < 1 ||
        parsedConfidence > 10)
    ) {
      return res
        .status(400)
        .json({ error: "confidenceLevel must be between 1 and 10" });
    }

    const result = await run(
      `
      INSERT INTO user_practice_logs
      (user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)${isPostgres ? " RETURNING id" : ""}
    `,
      [
        req.user.id,
        lesson.legacyDay,
        lesson.key,
        parsedDuration,
        parsedEnergy,
        parsedConfidence,
        String(notes || ""),
      ],
    );

    const row = await get(
      `SELECT * FROM user_practice_logs WHERE id = ? AND user_id = ?`,
      [result.lastID || result.rows[0]?.id, req.user.id],
    );
    return res.status(201).json(row);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get("/api/logs", async (req, res) => {
  try {
    const lesson =
      req.query.lesson === undefined ? null : findLesson(req.query.lesson);
    if (req.query.lesson !== undefined && !lesson) {
      return res.status(400).json({ error: "Invalid lesson" });
    }

    const logs = lesson
      ? await all(
          `SELECT * FROM user_practice_logs WHERE user_id = ? AND lesson_key = ? ORDER BY id DESC`,
          [req.user.id, lesson.key],
        )
      : await all(
          `SELECT * FROM user_practice_logs WHERE user_id = ? ORDER BY id DESC`,
          [req.user.id],
        );

    return res.json(logs);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

const recordingFields =
  "ur.id, ur.day, ur.lesson_key, ur.mime_type, ur.duration_seconds, ur.size_bytes, ur.created_at";

app.get("/api/recordings", async (req, res) => {
  const lesson =
    req.query.lesson === undefined ? null : findLesson(req.query.lesson);
  if (req.query.lesson !== undefined && !lesson) {
    return res.status(400).json({ error: "Invalid lesson" });
  }
  try {
    res.json(
      await all(
        `SELECT ${recordingFields}, rf.status AS "feedbackStatus"
         FROM user_recordings ur
         LEFT JOIN recording_feedback rf
           ON rf.recording_id = ur.id AND rf.user_id = ur.user_id
         WHERE ur.user_id = ?${lesson ? " AND ur.lesson_key = ?" : ""}
         ORDER BY ur.created_at DESC, ur.id DESC`,
        lesson ? [req.user.id, lesson.key] : [req.user.id],
      ),
    );
  } catch (error) {
    res.status(500).json({ error: "Could not load recordings. Please retry." });
  }
});

app.put(
  "/api/recordings/:id",
  (req, res, next) => {
    const lesson = findLesson(req.query.lesson);
    const mime = (req.get("Content-Type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const duration =
      req.query.duration === undefined ? null : Number(req.query.duration);
    if (
      !validRecordingId(req.params.id) ||
      !lesson ||
      (duration !== null &&
        (!Number.isInteger(duration) || duration < 1 || duration > 86400))
    ) {
      return res.status(400).json({ error: "Invalid recording details" });
    }
    if (!recordingTypes.has(mime))
      return res
        .status(415)
        .json({ error: "Use a WebM, MP4, Ogg audio, or WAV recording." });
    req.recording = { lesson, mime, duration };
    next();
  },
  express.raw({ type: () => true, limit: "50mb" }),
  async (req, res) => {
    const { lesson, mime, duration } = req.recording;
    const media = req.body;
    if (!Buffer.isBuffer(media) || !media.length)
      return res.status(400).json({ error: "The recording is empty." });
    const signature = mime.endsWith("/webm")
      ? media.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
      : mime.endsWith("/mp4")
        ? media.toString("ascii", 4, 8) === "ftyp"
        : mime === "audio/ogg"
          ? media.toString("ascii", 0, 4) === "OggS"
          : media.toString("ascii", 0, 4) === "RIFF" &&
            media.toString("ascii", 8, 12) === "WAVE";
    if (!signature)
      return res
        .status(415)
        .json({
          error: "This file does not match a supported recording format.",
        });
    try {
      const checksum = createHash("sha256").update(media).digest("hex");
      // A stable client ID makes retrying an interrupted upload safe.
      if (isPostgres) {
        const blob = await put(`recordings/${req.params.id}`, media, {
          access: "public",
          addRandomSuffix: false,
          contentType: mime,
        });
        await run(
          `INSERT INTO user_recordings
            (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
          [
            req.params.id,
            req.user.id,
            lesson.legacyDay,
            lesson.key,
            mime,
            duration,
            media.length,
            checksum,
            blob.url,
            blob.pathname,
          ],
        );
      } else {
        await run(
          `INSERT OR IGNORE INTO user_recordings (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            req.params.id,
            req.user.id,
            lesson.legacyDay,
            lesson.key,
            mime,
            duration,
            media.length,
            checksum,
            media,
          ],
        );
      }
      const saved = await get(
        `SELECT ${recordingFields}, ur.checksum
         FROM user_recordings ur WHERE ur.id = ? AND ur.user_id = ?`,
        [req.params.id, req.user.id],
      );
      if (
        !saved ||
        saved.checksum !== checksum ||
        saved.lesson_key !== lesson.key ||
        (saved.day ?? null) !== (lesson.legacyDay ?? null) ||
        saved.mime_type !== mime ||
        saved.duration_seconds !== duration
      ) {
        return res
          .status(409)
          .json({
            error: "This recording ID is already used by another take.",
          });
      }
      delete saved.checksum;
      res.status(201).json(saved);
      scheduleAutomaticFeedback(req.params.id, req.user.id);
    } catch (error) {
      console.error("Could not save recording:", error);
      res
        .status(500)
        .json({
          error:
            "Could not save the recording. Your preview is still available; please retry.",
        });
    }
  },
);

app.get("/api/feedback/capabilities", (req, res) => {
  res.json(feedbackService.capabilities());
});

app.get("/api/recordings/:id/feedback", async (req, res) => {
  if (!validRecordingId(req.params.id)) {
    return res.status(404).json({ error: "Recording not found." });
  }
  try {
    const recording = await get(
      "SELECT id FROM user_recordings WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (!recording) return res.status(404).json({ error: "Recording not found." });
    const [row, messages] = await Promise.all([
      feedbackService.getFeedback(req.params.id, req.user.id),
      feedbackService.getMessages(req.params.id, req.user.id),
    ]);
    return res.json({
      capabilities: feedbackService.capabilities(),
      feedback: feedbackService.feedbackPayload(row),
      messages,
    });
  } catch {
    return res.status(500).json({ error: "Could not load recording feedback." });
  }
});

app.post("/api/recordings/:id/feedback", async (req, res) => {
  if (!validRecordingId(req.params.id)) {
    return res.status(404).json({ error: "Recording not found." });
  }
  try {
    const recording = await get(
      "SELECT * FROM user_recordings WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (!recording) return res.status(404).json({ error: "Recording not found." });

    const existing = await feedbackService.getFeedback(req.params.id, req.user.id);
    const capabilities = feedbackService.capabilities();
    const judgeOnly = Boolean(existing?.transcript_text && capabilities.judgeAvailable);
    if (!capabilities.transcriptionAvailable && !judgeOnly) {
      return res.status(503).json({
        error: "Transcription is not configured. Configure whisper.cpp and ffmpeg to process recordings.",
      });
    }
    const feedback = await feedbackService.startFeedback({
      recording,
      userId: req.user.id,
      judgeOnly,
    });
    return res.status(202).json(feedback);
  } catch {
    return res.status(500).json({ error: "Could not start recording feedback." });
  }
});

app.post("/api/recordings/:id/feedback/messages", async (req, res) => {
  if (!validRecordingId(req.params.id)) {
    return res.status(404).json({ error: "Recording not found." });
  }
  const content = req.body?.content;
  if (typeof content !== "string" || !content.trim() || content.length > 2000) {
    return res.status(400).json({
      error: "content must be a non-empty string of at most 2000 characters.",
    });
  }
  try {
    const recording = await get(
      `SELECT r.id, r.user_id, r.lesson_key, r.mime_type, r.duration_seconds, r.created_at
       FROM user_recordings r WHERE r.id = ? AND r.user_id = ?`,
      [req.params.id, req.user.id],
    );
    if (!recording) return res.status(404).json({ error: "Recording not found." });
    if (!feedbackService.capabilities().judgeAvailable) {
      return res.status(503).json({ error: "AI feedback is not configured." });
    }
    const feedback = await feedbackService.getFeedback(req.params.id, req.user.id);
    if (!feedback?.transcript_text) {
      return res.status(400).json({ error: "This recording does not have a transcript yet." });
    }
    const messages = await feedbackService.getMessages(req.params.id, req.user.id);
    const lesson = findLesson(recording.lesson_key);
    const { reflection, previousTakes } = await feedbackService.getJudgeContext(
      recording,
      req.user.id,
    );
    const payload = feedbackService.feedbackPayload(feedback);
    const assistantContent = await feedbackJudge.askFollowUp({
      recording,
      lesson,
      transcript: feedback.transcript_text,
      segments: payload.segments || [],
      metrics: payload.metrics,
      reflection,
      previousTakes,
      verdict: payload.verdict,
      messages,
      question: content.trim(),
      model: feedback.model || feedbackService.capabilities().model,
    });
    await run(
      `INSERT INTO recording_feedback_messages
        (recording_id, user_id, role, content, created_at)
       VALUES (?, ?, 'user', ?, CURRENT_TIMESTAMP)`,
      [recording.id, req.user.id, content.trim()],
    );
    await run(
      `INSERT INTO recording_feedback_messages
        (recording_id, user_id, role, content, created_at)
       VALUES (?, ?, 'assistant', ?, CURRENT_TIMESTAMP)`,
      [recording.id, req.user.id, String(assistantContent)],
    );
    const savedMessages = await feedbackService.getMessages(recording.id, req.user.id);
    return res.json({
      userMessage: savedMessages.at(-2),
      assistantMessage: savedMessages.at(-1),
      messages: savedMessages,
    });
  } catch {
    return res.status(500).json({ error: "Could not answer the feedback question." });
  }
});

app.get("/api/recordings/:id/media", async (req, res) => {
  if (!validRecordingId(req.params.id))
    return res.status(404).json({ error: "Recording not found" });
  try {
    if (isPostgres) {
      const row = await get(
        "SELECT blob_url FROM user_recordings WHERE id = ? AND user_id = ?",
        [req.params.id, req.user.id],
      );
      if (!row) return res.status(404).json({ error: "Recording not found" });
      return res.redirect(307, row.blob_url);
    }
    // ponytail: bounded 50 MB blobs suit this personal app; stream files if storage or concurrency grows.
    const row = await get(
      "SELECT mime_type, media, size_bytes, day, lesson_key FROM user_recordings WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (!row) return res.status(404).json({ error: "Recording not found" });
    res.set({
      "Content-Type": row.mime_type,
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
    });
    if (req.query.download === "1")
      res.set(
        "Content-Disposition",
        `attachment; filename="speakwell-${String(row.lesson_key || "lesson").replace(/[^A-Za-z0-9.-]/g, "")}-${req.params.id}.${row.mime_type.split("/")[1]}"`,
      );
    let start = 0,
      end = row.size_bytes - 1;
    if (req.headers.range) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if (range && (range[1] || range[2])) {
        if (range[1]) {
          start = Number(range[1]);
          end = range[2] ? Math.min(Number(range[2]), end) : end;
        } else {
          start = Math.max(0, row.size_bytes - Number(range[2]));
        }
      } else start = row.size_bytes;
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start > end ||
        start >= row.size_bytes
      ) {
        return res
          .status(416)
          .set("Content-Range", `bytes */${row.size_bytes}`)
          .end();
      }
      res
        .status(206)
        .set("Content-Range", `bytes ${start}-${end}/${row.size_bytes}`);
    }
    res
      .set("Content-Length", String(end - start + 1))
      .end(row.media.subarray(start, end + 1));
  } catch (error) {
    res.status(500).json({ error: "Could not play the recording." });
  }
});

app.delete("/api/recordings/:id", async (req, res) => {
  if (!validRecordingId(req.params.id))
    return res.status(404).json({ error: "Recording not found" });
  try {
    if (isPostgres) {
      const row = await get(
        "SELECT blob_url FROM user_recordings WHERE id = ? AND user_id = ?",
        [req.params.id, req.user.id],
      );
      if (!row) return res.status(404).json({ error: "Recording not found" });
      await del(row.blob_url);
    }
    const result = await run(
      "DELETE FROM user_recordings WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );
    if (!result.changes)
      return res.status(404).json({ error: "Recording not found" });
    res.json({ deleted: true });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Could not delete the recording. Please retry." });
  }
});

app.use((error, _req, res, _next) => {
  res
    .status(error.status || 500)
    .json({
      error:
        error.type === "entity.too.large"
          ? "Recordings must be 50 MB or smaller."
          : "Could not read your request. Please retry.",
    });
});

const ready = initDb();

if (require.main === module) {
  ready
    .then(() => seedMockUser())
    .then(() => {
      const server = app.listen(PORT, () => {
        console.log(
          `Workshop app running at http://localhost:${server.address().port}`,
        );
      });
    })
    .catch((err) => {
      console.error("Failed to initialize database:", err);
      process.exit(1);
    });
}

module.exports = { app, ready, setFeedbackDeps };
