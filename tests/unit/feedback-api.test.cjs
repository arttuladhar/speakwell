const assert = require("node:assert/strict");
const { mkdtemp, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const testVerdict = {
  overallScore: 8,
  summary: "A clear, purposeful take.",
  rubric: {
    clarity: { score: 4, justification: "The message is clear." },
    structure: { score: 4, justification: "The parts are easy to follow." },
    deliveryPace: { score: 4, justification: "The pace is comfortable." },
    fillerControl: { score: 3, justification: "A few fillers can be replaced with pauses." },
    lessonGoalFit: { score: 5, justification: "The lesson goal is demonstrated." },
  },
  strengths: ["Clear message"],
  improvements: ["Use a pause before the close"],
  nextDrill: "Repeat the close with a deliberate pause.",
  progressNote: "The message is becoming clearer.",
};

let directory;
let server;
let baseUrl;
let setFeedbackDeps;
let userCookie;
let otherCookie;
let recordingNumber = 0;
let transcriptionAvailable = true;
let judgeAvailable = true;
let transcribeAudioBuffer;
let lastJudgeInput;
let lastFollowUp;

const whisperMock = {
  isWhisperConfigured: () => ({
    available: transcriptionAvailable,
    reason: transcriptionAvailable ? undefined : "mock whisper is off",
  }),
  transcribeAudioBuffer: (...args) => transcribeAudioBuffer(...args),
};
const judgeMock = {
  isJudgeConfigured: () => ({
    available: judgeAvailable,
    model: "claude-test-model",
  }),
  judgeRecording: async (input) => {
    lastJudgeInput = input;
    return testVerdict;
  },
  askFollowUp: async (input) => {
    lastFollowUp = input;
    return "Pause briefly before your final point.";
  },
};

before(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "speakwell-feedback-api-"));
  process.env.DATA_DIR = directory;
  process.env.DATABASE_URL = "";
  process.env.AUTO_FEEDBACK = "false";
  process.env.DISABLE_MOCK_USER = "true";
  process.env.ANTHROPIC_API_KEY = "";
  const serverModule = require("../../server");
  setFeedbackDeps = serverModule.setFeedbackDeps;
  setFeedbackDeps({ whisper: whisperMock, judge: judgeMock });
  await serverModule.ready;
  server = serverModule.app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  userCookie = await register("speaker@example.test", "First Speaker");
  otherCookie = await register("other@example.test", "Other Speaker");
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (directory) await rm(directory, { recursive: true, force: true });
  delete process.env.DATA_DIR;
  delete process.env.DATABASE_URL;
  delete process.env.AUTO_FEEDBACK;
  delete process.env.DISABLE_MOCK_USER;
  delete process.env.ANTHROPIC_API_KEY;
});

async function register(email, name) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name, password: "speaking-test-password" }),
  });
  assert.equal(response.status, 201);
  return response.headers.get("set-cookie").split(";", 1)[0];
}

async function createRecording(cookie = userCookie) {
  recordingNumber += 1;
  const id = recordingNumber.toString(16).padStart(32, "0");
  const media = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 1, 2, 3]);
  const response = await fetch(
    `${baseUrl}/api/recordings/${id}?lesson=1.1&duration=12`,
    {
      method: "PUT",
      headers: { "Content-Type": "audio/webm", Cookie: cookie },
      body: media,
    },
  );
  assert.equal(response.status, 201);
  return id;
}

async function request(pathname, cookie, options = {}) {
  return fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Cookie: cookie,
      ...options.headers,
    },
  });
}

async function waitForCompleted(id, cookie = userCookie) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const response = await request(`/api/recordings/${id}/feedback`, cookie);
    const body = await response.json();
    if (body.feedback?.status === "completed" || body.feedback?.status === "failed") {
      return body.feedback;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Feedback did not finish for recording ${id}.`);
}

test("capabilities are authenticated and feedback endpoints isolate recordings by user", async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/feedback/capabilities`);
  assert.equal(unauthenticated.status, 401);

  const capabilities = await request("/api/feedback/capabilities", userCookie);
  assert.deepEqual(await capabilities.json(), {
    transcriptionAvailable: true,
    judgeAvailable: true,
  });

  const recordingId = await createRecording();
  const missing = await request(`/api/recordings/${recordingId}/feedback`, otherCookie);
  assert.equal(missing.status, 404);
  const denied = await request(`/api/recordings/${recordingId}/feedback`, otherCookie, {
    method: "POST",
    body: "{}",
  });
  assert.equal(denied.status, 404);

  const list = await request("/api/recordings", userCookie);
  const recordings = await list.json();
  assert.equal(recordings.find((recording) => recording.id === recordingId).feedbackStatus, null);
});

test("manual feedback moves from pending to completed with transcript, metrics and verdict", async () => {
  let release;
  let transcriptionStarted = false;
  let transcriptionCalls = 0;
  transcribeAudioBuffer = async (audio, mimeType) => {
    transcriptionCalls += 1;
    assert.ok(Buffer.isBuffer(audio));
    assert.equal(mimeType, "audio/webm");
    transcriptionStarted = true;
    await new Promise((resolve) => {
      release = resolve;
    });
    return {
      text: "I learned to pause, um, and organize my story.",
      segments: [
        { start: 0, end: 2, text: "I learned to pause, um," },
        { start: 4, end: 7, text: "and organize my story." },
      ],
    };
  };
  const recordingId = await createRecording();
  const started = await request(`/api/recordings/${recordingId}/feedback`, userCookie, {
    method: "POST",
    body: "{}",
  });
  assert.equal(started.status, 202);
  assert.equal((await started.json()).status, "pending");

  const pending = await request(`/api/recordings/${recordingId}/feedback`, userCookie);
  assert.equal((await pending.json()).feedback.status, "pending");
  while (!transcriptionStarted) await new Promise((resolve) => setTimeout(resolve, 5));
  const duplicate = await request(`/api/recordings/${recordingId}/feedback`, userCookie, {
    method: "POST",
    body: "{}",
  });
  assert.equal(duplicate.status, 202);
  assert.equal((await duplicate.json()).status, "pending");
  assert.equal(transcriptionCalls, 1);
  release();

  const feedback = await waitForCompleted(recordingId);
  assert.equal(feedback.status, "completed");
  assert.equal(feedback.transcriptText, "I learned to pause, um, and organize my story.");
  assert.equal(feedback.metrics.wordCount, 9);
  assert.equal(feedback.metrics.fillerWords.total, 1);
  assert.equal(feedback.metrics.pauses.count, 1);
  assert.deepEqual(feedback.verdict, testVerdict);
  assert.equal(feedback.model, "claude-test-model");
  assert.equal(lastJudgeInput.lesson.key, "1.1");
  assert.equal(lastJudgeInput.previousTakes.length, 1);
  assert.equal(lastJudgeInput.previousTakes[0].durationSeconds, 12);
  assert.equal(lastJudgeInput.previousTakes[0].overallScore, null);
  const list = await request("/api/recordings", userCookie);
  assert.equal(
    (await list.json()).find((recording) => recording.id === recordingId).feedbackStatus,
    "completed",
  );
});

test("follow-up chat validates input and persists both turns for the recording owner", async () => {
  const recordingId = await createRecording();
  transcribeAudioBuffer = async () => ({
    text: "I can structure my story.",
    segments: [{ start: 0, end: 3, text: "I can structure my story." }],
  });
  const start = await request(`/api/recordings/${recordingId}/feedback`, userCookie, {
    method: "POST",
    body: "{}",
  });
  assert.equal(start.status, 202);
  await waitForCompleted(recordingId);

  for (const content of ["", " ".repeat(4), "x".repeat(2001)]) {
    const invalid = await request(
      `/api/recordings/${recordingId}/feedback/messages`,
      userCookie,
      { method: "POST", body: JSON.stringify({ content }) },
    );
    assert.equal(invalid.status, 400);
  }
  const response = await request(
    `/api/recordings/${recordingId}/feedback/messages`,
    userCookie,
    { method: "POST", body: JSON.stringify({ content: "How can I make the close stronger?" }) },
  );
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.userMessage.role, "user");
  assert.equal(result.assistantMessage.role, "assistant");
  assert.equal(result.assistantMessage.content, "Pause briefly before your final point.");
  assert.equal(result.messages.length, 2);
  assert.equal(lastFollowUp.question, "How can I make the close stronger?");

  const isolated = await request(
    `/api/recordings/${recordingId}/feedback/messages`,
    otherCookie,
    { method: "POST", body: JSON.stringify({ content: "Can I see this?" }) },
  );
  assert.equal(isolated.status, 404);
});

test("unconfigured transcription returns 503, while configured transcription completes without a judge", async () => {
  transcriptionAvailable = false;
  judgeAvailable = false;
  const unavailableRecording = await createRecording();
  const unavailable = await request(
    `/api/recordings/${unavailableRecording}/feedback`,
    userCookie,
    { method: "POST", body: "{}" },
  );
  assert.equal(unavailable.status, 503);

  const chatUnavailable = await request(
    `/api/recordings/${unavailableRecording}/feedback/messages`,
    userCookie,
    { method: "POST", body: JSON.stringify({ content: "What should I practice?" }) },
  );
  assert.equal(chatUnavailable.status, 503);

  transcriptionAvailable = true;
  transcribeAudioBuffer = async () => ({
    text: "I can explain my idea clearly.",
    segments: [{ start: 0, end: 3, text: "I can explain my idea clearly." }],
  });
  const transcriptOnlyId = await createRecording();
  const started = await request(`/api/recordings/${transcriptOnlyId}/feedback`, userCookie, {
    method: "POST",
    body: "{}",
  });
  assert.equal(started.status, 202);
  const transcriptOnly = await waitForCompleted(transcriptOnlyId);
  assert.equal(transcriptOnly.status, "completed");
  assert.equal(transcriptOnly.transcriptText, "I can explain my idea clearly.");
  assert.equal(transcriptOnly.verdict, null);
  assert.equal(transcriptOnly.model, null);

  transcriptionAvailable = false;
  judgeAvailable = true;
  transcribeAudioBuffer = async () => {
    throw new Error("Judge-only mode should not transcribe.");
  };
  const judgeOnlyStarted = await request(
    `/api/recordings/${transcriptOnlyId}/feedback`,
    userCookie,
    { method: "POST", body: "{}" },
  );
  assert.equal(judgeOnlyStarted.status, 202);
  assert.equal((await judgeOnlyStarted.json()).status, "judging");
  const judgedOnly = await waitForCompleted(transcriptOnlyId);
  assert.deepEqual(judgedOnly.verdict, testVerdict);
});

test("new recordings start automatic feedback asynchronously when enabled", async () => {
  process.env.AUTO_FEEDBACK = "true";
  transcriptionAvailable = true;
  judgeAvailable = true;
  let release;
  let transcriptionStarted = false;
  transcribeAudioBuffer = async () => {
    transcriptionStarted = true;
    await new Promise((resolve) => {
      release = resolve;
    });
    return {
      text: "Automatic feedback is ready.",
      segments: [{ start: 0, end: 3, text: "Automatic feedback is ready." }],
    };
  };

  const recordingId = await createRecording();
  while (!transcriptionStarted) await new Promise((resolve) => setTimeout(resolve, 5));
  release();
  const feedback = await waitForCompleted(recordingId);
  assert.equal(feedback.status, "completed");
  assert.equal(feedback.transcriptText, "Automatic feedback is ready.");
});

test("configured filler words and pause threshold affect saved metrics", async () => {
  process.env.AUTO_FEEDBACK = "false";
  transcriptionAvailable = true;
  judgeAvailable = false;
  setFeedbackDeps({
    whisper: whisperMock,
    judge: judgeMock,
    env: { ...process.env, FILLER_WORDS: "well", PAUSE_THRESHOLD_SECONDS: "3" },
  });
  transcribeAudioBuffer = async () => ({
    text: "well um well",
    segments: [{ start: 0, end: 1 }, { start: 3, end: 4 }],
  });
  const id = await createRecording();
  await request(`/api/recordings/${id}/feedback`, userCookie, {
    method: "POST",
    body: "{}",
  });
  const result = await waitForCompleted(id);
  assert.deepEqual(result.metrics.fillerWords.byWord, { well: 2 });
  assert.equal(result.metrics.pauses.count, 0);
  assert.equal(result.metrics.pauses.thresholdSeconds, 3);
});
