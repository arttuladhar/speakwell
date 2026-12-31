const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { mkdtemp, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

test("SQLite initializes feedback tables with foreign-key cascades and indexes", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "speakwell-feedback-"));
  const code = `
    const { all, get, initDb, run } = require("./db");
    (async () => {
      await initDb();
      await run("INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)", ["user", "u@example.test", "User", "hash"]);
      await run("INSERT INTO user_recordings (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", ["recording", "user", 1, "1.1", "audio/webm", 1, 1, "x", Buffer.from("x")]);
      await run("INSERT INTO recording_feedback (recording_id, user_id, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)", ["recording", "user"]);
      await run("INSERT INTO recording_feedback_messages (recording_id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)", ["recording", "user", "assistant", "Hello"]);
      const foreignKeys = await get("PRAGMA foreign_keys");
      const feedbackIndexes = await all("PRAGMA index_list(recording_feedback)");
      const messageIndexes = await all("PRAGMA index_list(recording_feedback_messages)");
      await run("DELETE FROM user_recordings WHERE id = ?", ["recording"]);
      const remaining = await get("SELECT (SELECT COUNT(*) FROM recording_feedback) AS feedback, (SELECT COUNT(*) FROM recording_feedback_messages) AS messages");
      console.log(JSON.stringify({ foreignKeys, feedbackIndexes, messageIndexes, remaining }));
    })().catch((error) => { console.error(error); process.exitCode = 1; });
  `;
  try {
    const output = await runNode(code, directory);
    const result = JSON.parse(output);
    assert.equal(result.foreignKeys.foreign_keys, 1);
    assert.ok(
      result.feedbackIndexes.some((index) => index.name === "recording_feedback_user_recording_idx"),
    );
    assert.ok(
      result.messageIndexes.some(
        (index) => index.name === "recording_feedback_messages_recording_user_id_idx",
      ),
    );
    assert.deepEqual(result.remaining, { feedback: 0, messages: 0 });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

function runNode(code, dataDirectory) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["-e", code], {
      cwd: path.resolve(__dirname, "../.."),
      env: { ...process.env, DATABASE_URL: "", DATA_DIR: dataDirectory },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) reject(new Error(stderr || stdout));
      else resolve(stdout.trim());
    });
  });
}
