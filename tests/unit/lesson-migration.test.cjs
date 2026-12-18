const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const { mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { Client } = require("pg");
const sqlite3 = require("sqlite3");
const {
  applyLessonKeyMigration,
  reverseLessonKeyMigration,
} = require("../../lessonMigration");

const POSTGRES_URL = "postgres://speakwell:speakwell@127.0.0.1:5432/postgres";
const media = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 9, 9, 9]);

function sqliteAdapter(file) {
  const db = new sqlite3.Database(file);
  const run = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.run(sql, params, function onRun(error) {
        if (error) reject(error);
        else resolve({ changes: this.changes, lastID: this.lastID });
      });
    });
  const get = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row)));
    });
  const all = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows)));
    });
  return {
    isPostgres: false,
    run,
    get,
    all,
    close: () => new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve()))),
  };
}

function pgAdapter(client) {
  const query = (sql, params = []) => {
    let index = 0;
    return client.query({
      text: sql.replace(/\?/g, () => `$${++index}`),
      values: params,
    });
  };
  return {
    isPostgres: true,
    run: (sql, params) => query(sql, params).then((result) => ({ changes: result.rowCount, rows: result.rows })),
    get: (sql, params) => query(sql, params).then((result) => result.rows[0]),
    all: (sql, params) => query(sql, params).then((result) => result.rows),
  };
}

async function seedOldSqlite(db) {
  await db.run(`CREATE TABLE users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await db.run(`CREATE TABLE course_days (
    day INTEGER PRIMARY KEY, title TEXT NOT NULL, focus TEXT NOT NULL,
    presentation TEXT NOT NULL, exercise_duration TEXT NOT NULL,
    exercise_json TEXT NOT NULL, reflection_json TEXT NOT NULL
  )`);
  await db.run(`CREATE TABLE progress (
    day INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'not_started',
    notes TEXT NOT NULL DEFAULT '', self_rating INTEGER, completed_at TEXT,
    updated_at TEXT NOT NULL
  )`);
  await db.run(`CREATE TABLE practice_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER NOT NULL, duration_minutes INTEGER NOT NULL,
    energy_level INTEGER, confidence_level INTEGER, notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`);
  await db.run(`CREATE TABLE recordings (
    id TEXT PRIMARY KEY, day INTEGER NOT NULL, mime_type TEXT NOT NULL,
    duration_seconds INTEGER, size_bytes INTEGER NOT NULL, checksum TEXT NOT NULL,
    media BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await db.run(`CREATE TABLE user_progress (
    user_id TEXT NOT NULL, day INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'not_started',
    notes TEXT NOT NULL DEFAULT '', self_rating INTEGER, completed_at TEXT,
    updated_at TEXT NOT NULL, PRIMARY KEY(user_id, day)
  )`);
  await db.run(`CREATE TABLE user_practice_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, day INTEGER NOT NULL,
    duration_minutes INTEGER NOT NULL, energy_level INTEGER, confidence_level INTEGER,
    notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
  )`);
  await db.run(`CREATE TABLE user_recordings (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, day INTEGER NOT NULL, mime_type TEXT NOT NULL,
    duration_seconds INTEGER, size_bytes INTEGER NOT NULL, checksum TEXT NOT NULL,
    media BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await seedRows(db, false);
}

async function seedOldPostgres(db) {
  await db.run(`CREATE TABLE users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await db.run(`CREATE TABLE course_days (
    day INTEGER PRIMARY KEY, title TEXT NOT NULL, focus TEXT NOT NULL,
    presentation TEXT NOT NULL, exercise_duration TEXT NOT NULL,
    exercise_json TEXT NOT NULL, reflection_json TEXT NOT NULL
  )`);
  await db.run(`CREATE TABLE user_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL,
    PRIMARY KEY (user_id, day), status TEXT NOT NULL DEFAULT 'not_started',
    notes TEXT NOT NULL DEFAULT '', self_rating INTEGER, completed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL, FOREIGN KEY(day) REFERENCES course_days(day)
  )`);
  await db.run(`CREATE TABLE user_practice_logs (
    id BIGSERIAL PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day INTEGER NOT NULL, duration_minutes INTEGER NOT NULL,
    energy_level INTEGER, confidence_level INTEGER, notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL, FOREIGN KEY(day) REFERENCES course_days(day)
  )`);
  await db.run(`CREATE TABLE user_recordings (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day INTEGER NOT NULL, mime_type TEXT NOT NULL,
    duration_seconds INTEGER, size_bytes INTEGER NOT NULL, checksum TEXT NOT NULL,
    blob_url TEXT NOT NULL, blob_pathname TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY(day) REFERENCES course_days(day)
  )`);
  await seedRows(db, true);
}

async function seedRows(db, postgres) {
  await db.run(`INSERT INTO users (id, email, name, password_hash) VALUES ('u1', 'one@example.com', 'One', 'x')`);
  await db.run(`INSERT INTO users (id, email, name, password_hash) VALUES ('u2', 'two@example.com', 'Two', 'x')`);
  for (let day = 1; day <= 10; day += 1) {
    await db.run(
      `INSERT INTO course_days (day, title, focus, presentation, exercise_duration, exercise_json, reflection_json)
       VALUES (?, 'Old title', 'focus', 'presentation', '2 minutes', '[]', '[]')`,
      [day],
    );
    await db.run(
      `INSERT INTO user_progress (user_id, day, status, notes, self_rating, completed_at, updated_at)
       VALUES ('u1', ?, ?, ?, ?, ?, '2026-01-01')`,
      [
        day,
        day === 3 || day === 6 ? "completed" : "not_started",
        day === 6 ? "Recap notes" : "",
        day === 6 ? 7 : null,
        day === 3 || day === 6 ? "2026-01-02" : null,
      ],
    );
  }
  await db.run(
    `INSERT INTO user_progress (user_id, day, status, notes, self_rating, completed_at, updated_at)
     VALUES ('u2', 6, 'in_progress', 'Other account', 4, NULL, '2026-01-03')`,
  );
  await db.run(
    `INSERT INTO user_practice_logs (user_id, day, duration_minutes, energy_level, confidence_level, notes, created_at)
     VALUES ('u1', 6, 12, 6, 7, 'Fluency felt easier', '2026-01-02')`,
  );
  await db.run(
    `INSERT INTO user_practice_logs (user_id, day, duration_minutes, energy_level, confidence_level, notes, created_at)
     VALUES ('u2', 1, 4, 5, 5, 'Other log', '2026-01-03')`,
  );
  if (postgres) {
    await db.run(
      `INSERT INTO user_recordings
        (id, user_id, day, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname)
       VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'u1', 6, 'video/webm', 8, 5, 'abc', 'https://example.test/a', 'recordings/a')`,
    );
    await db.run(
      `INSERT INTO user_recordings
        (id, user_id, day, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname)
       VALUES ('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'u2', 1, 'audio/webm', 3, 4, 'def', 'https://example.test/b', 'recordings/b')`,
    );
  } else {
    await db.run(
      `INSERT INTO user_recordings
        (id, user_id, day, mime_type, duration_seconds, size_bytes, checksum, media)
       VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'u1', 6, 'video/webm', 8, ?, 'abc', ?)`,
      [media.length, media],
    );
    await db.run(
      `INSERT INTO user_recordings
        (id, user_id, day, mime_type, duration_seconds, size_bytes, checksum, media)
       VALUES ('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'u2', 1, 'audio/webm', 3, 4, 'def', ?)`,
      [Buffer.from("wave")],
    );
    await db.run(
      `INSERT INTO practice_logs (day, duration_minutes, notes, created_at) VALUES (6, 9, 'anonymous log', '2026-01-04')`,
    );
    await db.run(
      `INSERT INTO progress (day, status, notes, updated_at) VALUES (6, 'completed', 'anonymous progress', '2026-01-04')`,
    );
  }
}

async function snapshot(db, postgres) {
  const progress = await db.all(
    `SELECT user_id, day, lesson_key, status, notes, self_rating FROM user_progress ORDER BY user_id, lesson_key`,
  );
  const logs = await db.all(
    `SELECT user_id, day, lesson_key, duration_minutes, notes FROM user_practice_logs ORDER BY user_id, id`,
  );
  const recordings = await db.all(
    postgres
      ? `SELECT id, user_id, day, lesson_key, blob_url, size_bytes FROM user_recordings ORDER BY id`
      : `SELECT id, user_id, day, lesson_key, size_bytes, media FROM user_recordings ORDER BY id`,
  );
  return {
    progress,
    logs,
    recordings: recordings.map((row) => ({
      ...row,
      media: row.media ? Buffer.from(row.media).toString("hex") : undefined,
    })),
  };
}

async function assertMigrated(db, postgres) {
  const progress = await db.all(
    `SELECT user_id, day, lesson_key, status, notes, self_rating FROM user_progress ORDER BY user_id, day`,
  );
  assert.equal(progress.length, 11);
  const recap = progress.find((row) => row.user_id === "u1" && row.day === 6);
  assert.equal(recap.lesson_key, "legacy.6");
  assert.equal(recap.status, "completed");
  assert.equal(recap.notes, "Recap notes");
  assert.equal(Number(recap.self_rating), 7);
  assert.equal(
    progress.find((row) => row.user_id === "u1" && row.day === 3).lesson_key,
    "3.2",
  );
  assert.equal(
    progress.find((row) => row.user_id === "u1" && row.day === 1).lesson_key,
    "6.1",
  );
  const other = progress.find((row) => row.user_id === "u2");
  assert.equal(other.lesson_key, "legacy.6");
  assert.equal(other.notes, "Other account");
  const logs = await db.all(
    `SELECT user_id, day, lesson_key, notes FROM user_practice_logs ORDER BY user_id`,
  );
  assert.deepEqual(
    logs.map((row) => [row.user_id, row.day, row.lesson_key, row.notes]),
    [
      ["u1", 6, "legacy.6", "Fluency felt easier"],
      ["u2", 1, "6.1", "Other log"],
    ],
  );
  const recordings = await db.all(
    `SELECT id, user_id, day, lesson_key, size_bytes${postgres ? "" : ", media"} FROM user_recordings ORDER BY id`,
  );
  assert.equal(recordings[0].lesson_key, "legacy.6");
  assert.equal(recordings[0].user_id, "u1");
  assert.equal(recordings[1].lesson_key, "6.1");
  assert.equal(recordings[1].user_id, "u2");
  if (!postgres) {
    assert.deepEqual(Buffer.from(recordings[0].media), media);
    const anon = await db.get(`SELECT day, lesson_key, notes FROM practice_logs`);
    assert.equal(anon.lesson_key, "legacy.6");
    assert.equal(anon.notes, "anonymous log");
    const anonProgress = await db.get(`SELECT status, lesson_key, notes FROM progress WHERE day = 6`);
    assert.equal(anonProgress.lesson_key, "legacy.6");
    assert.equal(anonProgress.status, "completed");
  }
}

async function exercise(db, postgres) {
  await applyLessonKeyMigration(db);
  await assertMigrated(db, postgres);
  const first = await snapshot(db, postgres);
  await applyLessonKeyMigration(db);
  assert.deepEqual(await snapshot(db, postgres), first);

  await db.run(
    `UPDATE user_progress SET status = 'completed', notes = 'updated after migration' WHERE user_id = 'u1' AND lesson_key = '3.2'`,
  );
  await db.run(
    `INSERT INTO user_progress (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
     VALUES ('u1', NULL, '1.4', 'in_progress', 'new lesson', NULL, NULL, '2026-02-01')`,
  );
  await reverseLessonKeyMigration(db);
  const reversed = await db.all(
    `SELECT user_id, day, status, notes FROM user_progress ORDER BY user_id, day`,
  );
  assert.equal(reversed.find((row) => row.user_id === "u1" && row.day === 6).status, "completed");
  assert.equal(reversed.find((row) => row.user_id === "u1" && row.day === 6).notes, "Recap notes");
  assert.equal(
    reversed.find((row) => row.user_id === "u1" && row.day === 3).notes,
    "updated after migration",
  );
  assert.equal(reversed.find((row) => row.user_id === "u2" && row.day === 6).notes, "Other account");
  assert.equal(reversed.some((row) => row.day == null), false);
  const held = await db.get(
    `SELECT lesson_key, notes, status FROM user_progress_held WHERE lesson_key = '1.4'`,
  );
  assert.equal(held.notes, "new lesson");
  assert.equal(held.status, "in_progress");
  const legacyLog = await db.get(
    `SELECT notes FROM user_practice_logs WHERE user_id = 'u1' AND day = 6`,
  );
  assert.equal(legacyLog.notes, "Fluency felt easier");

  await applyLessonKeyMigration(db);
  const recap = await db.get(
    `SELECT status, notes, lesson_key FROM user_progress WHERE user_id = 'u1' AND day = 6`,
  );
  assert.equal(recap.lesson_key, "legacy.6");
  assert.equal(recap.status, "completed");
  assert.equal(recap.notes, "Recap notes");
  const restored = await db.get(
    `SELECT status, notes, day FROM user_progress WHERE user_id = 'u1' AND lesson_key = '1.4'`,
  );
  assert.equal(restored.status, "in_progress");
  assert.equal(restored.notes, "new lesson");
  assert.equal(restored.day, null);
  const updated = await db.get(
    `SELECT status, notes FROM user_progress WHERE user_id = 'u1' AND lesson_key = '3.2'`,
  );
  assert.equal(updated.notes, "updated after migration");
  const heldGone = postgres
    ? await db.get(`SELECT to_regclass('public.user_progress_held') AS name`)
    : await db.get(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'user_progress_held'`,
      );
  assert.equal(heldGone?.name ?? null, null);
  const second = await snapshot(db, postgres);
  await applyLessonKeyMigration(db);
  assert.deepEqual(await snapshot(db, postgres), second);
}

test("sqlite lesson migration keeps progress, logs, and recordings and is idempotent", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "speakwell-mig-"));
  const db = sqliteAdapter(path.join(dir, "workshop.db"));
  try {
    await seedOldSqlite(db);
    await exercise(db, false);
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("sqlite initDb migrates an existing day database", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "speakwell-init-"));
  const file = path.join(dir, "workshop.db");
  const db = sqliteAdapter(file);
  try {
    await seedOldSqlite(db);
  } finally {
    await db.close();
  }
  const output = await runNode(
    `const { initDb, all } = require("./db");
     initDb().then(async () => {
       const rows = await all("SELECT user_id, day, lesson_key, status, notes FROM user_progress WHERE user_id = 'u1' AND day = 6");
       console.log(JSON.stringify(rows));
       process.exit(0);
     }).catch((error) => { console.error(error); process.exit(1); });`,
    { DATA_DIR: dir, DATABASE_URL: "" },
  );
  const rows = JSON.parse(output.trim());
  assert.equal(rows[0].lesson_key, "legacy.6");
  assert.equal(rows[0].status, "completed");
  assert.equal(rows[0].notes, "Recap notes");
  await rm(dir, { recursive: true, force: true });
});

async function postgresAvailable() {
  const client = new Client({ connectionString: POSTGRES_URL, ssl: false });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch (error) {
    console.log(`POSTGRES: not tested (${error.message})`);
    return false;
  }
}

async function withDatabase(name, fn) {
  const admin = new Client({ connectionString: POSTGRES_URL, ssl: false });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${name}`);
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  const client = new Client({
    connectionString: `postgres://speakwell:speakwell@127.0.0.1:5432/${name}`,
    ssl: false,
  });
  await client.connect();
  try {
    await fn(client);
  } finally {
    await client.end();
    const cleanup = new Client({ connectionString: POSTGRES_URL, ssl: false });
    await cleanup.connect();
    await cleanup.query(`DROP DATABASE IF EXISTS ${name}`);
    await cleanup.end();
  }
}

test("postgres lesson migration keeps progress, logs, and recordings and is idempotent", async (t) => {
  if (!(await postgresAvailable())) {
    t.skip("PostgreSQL is not running in this environment");
    return;
  }
  await withDatabase("speakwell_mig_lesson", async (client) => {
    const db = pgAdapter(client);
    await seedOldPostgres(db);
    await exercise(db, true);
  });
});

test("postgres initDb migrates an existing day database", async (t) => {
  if (!(await postgresAvailable())) {
    t.skip("PostgreSQL is not running in this environment");
    return;
  }
  await withDatabase("speakwell_mig_init", async (client) => {
    const db = pgAdapter(client);
    await seedOldPostgres(db);
    const output = await runNode(
      `const { initDb, all } = require("./db");
       initDb().then(async () => {
         const rows = await all("SELECT user_id, lesson_key, status, notes FROM user_progress WHERE user_id = 'u1' AND day = 6");
         const recording = await all("SELECT lesson_key FROM user_recordings WHERE user_id = 'u1'");
         console.log(JSON.stringify({ rows, recording }));
         process.exit(0);
       }).catch((error) => { console.error(error); process.exit(1); });`,
      {
        DATABASE_URL: "postgres://speakwell:speakwell@127.0.0.1:5432/speakwell_mig_init",
        DATABASE_SSL: "false",
      },
    );
    const parsed = JSON.parse(output.trim().split("\n").pop());
    assert.equal(parsed.rows[0].lesson_key, "legacy.6");
    assert.equal(parsed.rows[0].notes, "Recap notes");
    assert.equal(parsed.recording[0].lesson_key, "legacy.6");
  });
});

function runNode(code, env) {
  const childEnv = { ...process.env, ...env };
  if (env.DATABASE_URL === "") delete childEnv.DATABASE_URL;
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["-e", code], {
      cwd: path.resolve(__dirname, "../.."),
      env: childEnv,
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.stderr.on("data", (chunk) => {
      err += chunk;
    });
    child.on("close", (code) => {
      if (code) reject(new Error(err || out));
      else resolve(out);
    });
  });
}

test("migration source is present for operators", () => {
  assert.equal(
    fs.existsSync(path.join(__dirname, "../../lessonMigration.js")),
    true,
  );
});
