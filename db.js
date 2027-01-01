const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();
const { Pool } = require("pg");
const { catalogDays } = require("./data/courseSeed");
const { applyLessonKeyMigration } = require("./lessonMigration");

const usePostgres = Boolean(process.env.DATABASE_URL);
let sqlite;
let pool;

if (usePostgres) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false },
  });
} else {
  const defaultDataDir =
    process.env.VERCEL === "1"
      ? path.join("/tmp", "speakwell-data")
      : path.join(__dirname, "data");
  const dataDir = process.env.DATA_DIR || defaultDataDir;
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  sqlite = new sqlite3.Database(path.join(dataDir, "workshop.db"));
}

function postgresSql(sql, params) {
  let index = 0;
  return {
    text: sql.replace(/\?/g, () => `$${++index}`),
    values: params,
  };
}

function run(sql, params = []) {
  if (usePostgres) {
    return pool.query(postgresSql(sql, params)).then((result) => ({
      changes: result.rowCount,
      lastID: result.rows[0]?.id,
      rows: result.rows,
    }));
  }
  return new Promise((resolve, reject) => {
    sqlite.run(sql, params, function onRun(error) {
      if (error) return reject(error);
      resolve({ changes: this.changes, lastID: this.lastID, rows: [] });
    });
  });
}

function get(sql, params = []) {
  if (usePostgres)
    return pool.query(postgresSql(sql, params)).then((result) => result.rows[0]);
  return new Promise((resolve, reject) => {
    sqlite.get(sql, params, (error, row) => {
      if (error) return reject(error);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  if (usePostgres)
    return pool.query(postgresSql(sql, params)).then((result) => result.rows);
  return new Promise((resolve, reject) => {
    sqlite.all(sql, params, (error, rows) => {
      if (error) return reject(error);
      resolve(rows);
    });
  });
}

async function initDb() {
  if (usePostgres) {
    await run(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await run(`CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await run(`CREATE TABLE IF NOT EXISTS course_days (
      day INTEGER PRIMARY KEY, lesson_key TEXT, title TEXT NOT NULL, focus TEXT NOT NULL,
      presentation TEXT NOT NULL, exercise_duration TEXT NOT NULL,
      exercise_json TEXT NOT NULL, reflection_json TEXT NOT NULL
    )`);
    await run(`CREATE TABLE IF NOT EXISTS user_progress (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day INTEGER, lesson_key TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson_key), status TEXT NOT NULL DEFAULT 'not_started',
      notes TEXT NOT NULL DEFAULT '', self_rating INTEGER, completed_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL
    )`);
    await run(`CREATE TABLE IF NOT EXISTS user_practice_logs (
      id BIGSERIAL PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day INTEGER, lesson_key TEXT NOT NULL, duration_minutes INTEGER NOT NULL,
      energy_level INTEGER, confidence_level INTEGER, notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL
    )`);
    await run(`CREATE TABLE IF NOT EXISTS user_recordings (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day INTEGER, lesson_key TEXT NOT NULL, mime_type TEXT NOT NULL,
      duration_seconds INTEGER, size_bytes INTEGER NOT NULL, checksum TEXT NOT NULL,
      blob_url TEXT NOT NULL, blob_pathname TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await applyLessonKeyMigration({ run, get, all, isPostgres: true });
    await run(`CREATE TABLE IF NOT EXISTS recording_feedback (
      recording_id TEXT PRIMARY KEY REFERENCES user_recordings(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      error_message TEXT,
      transcript_text TEXT,
      segments_json TEXT,
      metrics_json TEXT,
      verdict_json TEXT,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await run(`CREATE TABLE IF NOT EXISTS recording_feedback_messages (
      id BIGSERIAL PRIMARY KEY,
      recording_id TEXT NOT NULL REFERENCES user_recordings(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await run(
      `CREATE INDEX IF NOT EXISTS recording_feedback_user_recording_idx
       ON recording_feedback (user_id, recording_id)`,
    );
    await run(
      `CREATE INDEX IF NOT EXISTS recording_feedback_messages_recording_user_id_idx
       ON recording_feedback_messages (recording_id, user_id, id)`,
    );
    await seedCourseDays();
    return;
  }

  await run("PRAGMA foreign_keys = ON");
  await run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await run(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  await run(`CREATE TABLE IF NOT EXISTS course_days (
    day INTEGER PRIMARY KEY, lesson_key TEXT, title TEXT NOT NULL, focus TEXT NOT NULL,
    presentation TEXT NOT NULL, exercise_duration TEXT NOT NULL,
    exercise_json TEXT NOT NULL, reflection_json TEXT NOT NULL
  )`);
  await run(`CREATE TABLE IF NOT EXISTS progress (
    day INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'not_started',
    notes TEXT NOT NULL DEFAULT '', self_rating INTEGER, completed_at TEXT,
    updated_at TEXT NOT NULL, FOREIGN KEY(day) REFERENCES course_days(day)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS practice_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER NOT NULL, duration_minutes INTEGER NOT NULL,
    energy_level INTEGER, confidence_level INTEGER, notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, FOREIGN KEY(day) REFERENCES course_days(day)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS recordings (
    id TEXT PRIMARY KEY, day INTEGER NOT NULL, mime_type TEXT NOT NULL,
    duration_seconds INTEGER, size_bytes INTEGER NOT NULL, checksum TEXT NOT NULL,
    media BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(day) REFERENCES course_days(day)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS user_progress (
    user_id TEXT NOT NULL, day INTEGER, lesson_key TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started', notes TEXT NOT NULL DEFAULT '',
    self_rating INTEGER, completed_at TEXT, updated_at TEXT NOT NULL,
    PRIMARY KEY(user_id, lesson_key), FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS user_practice_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, day INTEGER,
    lesson_key TEXT NOT NULL, duration_minutes INTEGER NOT NULL, energy_level INTEGER,
    confidence_level INTEGER, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS user_recordings (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, day INTEGER, lesson_key TEXT NOT NULL,
    mime_type TEXT NOT NULL, duration_seconds INTEGER, size_bytes INTEGER NOT NULL,
    checksum TEXT NOT NULL, media BLOB NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  await applyLessonKeyMigration({ run, get, all, isPostgres: false });
  await run(`CREATE TABLE IF NOT EXISTS recording_feedback (
    recording_id TEXT PRIMARY KEY REFERENCES user_recordings(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending',
    error_message TEXT,
    transcript_text TEXT,
    segments_json TEXT,
    metrics_json TEXT,
    verdict_json TEXT,
    model TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`);
  await run(`CREATE TABLE IF NOT EXISTS recording_feedback_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recording_id TEXT NOT NULL REFERENCES user_recordings(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);
  await run(
    `CREATE INDEX IF NOT EXISTS recording_feedback_user_recording_idx
     ON recording_feedback (user_id, recording_id)`,
  );
  await run(
    `CREATE INDEX IF NOT EXISTS recording_feedback_messages_recording_user_id_idx
     ON recording_feedback_messages (recording_id, user_id, id)`,
  );
  await seedCourseDays();
}

async function seedCourseDays() {
  for (const day of catalogDays()) {
    await run(
      `INSERT INTO course_days
        (day, lesson_key, title, focus, presentation, exercise_duration, exercise_json, reflection_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (day) DO UPDATE SET
         lesson_key = excluded.lesson_key,
         title = excluded.title,
         focus = excluded.focus,
         presentation = excluded.presentation,
         exercise_duration = excluded.exercise_duration,
         exercise_json = excluded.exercise_json,
         reflection_json = excluded.reflection_json`,
      [
        day.day,
        day.lessonKey,
        day.title,
        day.focus,
        day.presentation,
        day.exerciseDuration,
        JSON.stringify(day.exercise),
        JSON.stringify(day.reflection),
      ],
    );
  }
}

module.exports = { all, get, initDb, isPostgres: usePostgres, run };
