const { legacyDayToLessonKey } = require("./data/courseSeed");

const IDENTIFIER = /^[a-z_]+$/;

function lessonKeyExpr(dayExpr, isPostgres) {
  const whens = Object.entries(legacyDayToLessonKey)
    .map(([day, key]) => `WHEN ${Number(day)} THEN '${key}'`)
    .join(" ");
  const fallback = isPostgres
    ? `'legacy.day.' || (${dayExpr})::text`
    : `'legacy.day.' || (${dayExpr})`;
  return `CASE ${dayExpr} ${whens} ELSE ${fallback} END`;
}

function assertIdentifier(name) {
  if (!IDENTIFIER.test(name)) throw new Error(`Unexpected identifier: ${name}`);
  return name;
}

async function sqliteColumns(db, table) {
  const rows = await db.all(`PRAGMA table_info(${assertIdentifier(table)})`);
  return rows.map((row) => ({
    name: row.name,
    nullable: row.notnull === 0,
    pk: row.pk,
  }));
}

async function sqliteTableExists(db, name) {
  const row = await db.get(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
    [name],
  );
  return Boolean(row);
}

async function pgColumns(db, table) {
  return db.all(
    `SELECT column_name AS name, is_nullable AS nullable
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ?`,
    [table],
  );
}

async function pgPrimaryKey(db, table) {
  const rows = await db.all(
    `SELECT a.attname AS name
     FROM pg_constraint c
     JOIN pg_class rel ON rel.oid = c.conrelid
     JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
     JOIN unnest(c.conkey) WITH ORDINALITY AS cols(attnum, ord) ON true
     JOIN pg_attribute a ON a.attrelid = rel.oid AND a.attnum = cols.attnum
     WHERE c.contype = 'p' AND nsp.nspname = 'public' AND rel.relname = ?
     ORDER BY cols.ord`,
    [table],
  );
  return rows.map((row) => row.name);
}

async function pgTableExists(db, table) {
  const row = await db.get(`SELECT to_regclass(?) AS name`, [`public.${table}`]);
  return Boolean(row && row.name);
}

async function dropDayForeignKeys(db, table) {
  const names = await db.all(
    `SELECT c.conname AS name
     FROM pg_constraint c
     JOIN pg_class rel ON rel.oid = c.conrelid
     JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
     JOIN unnest(c.conkey) AS cols(attnum) ON true
     JOIN pg_attribute a ON a.attrelid = rel.oid AND a.attnum = cols.attnum
     WHERE c.contype = 'f' AND nsp.nspname = 'public' AND rel.relname = ? AND a.attname = 'day'`,
    [table],
  );
  for (const row of names) {
    if (!IDENTIFIER.test(row.name)) continue;
    await db.run(
      `ALTER TABLE ${assertIdentifier(table)} DROP CONSTRAINT IF EXISTS ${row.name}`,
    );
  }
}

async function backfillLessonKeys(db, table, isPostgres) {
  assertIdentifier(table);
  const pending = await db.get(
    `SELECT 1 AS found FROM ${table} WHERE lesson_key IS NULL AND day IS NOT NULL LIMIT 1`,
  );
  if (!pending) return;
  await db.run(
    `UPDATE ${table} SET lesson_key = ${lessonKeyExpr("day", isPostgres)}
     WHERE lesson_key IS NULL AND day IS NOT NULL`,
  );
}

async function addLessonKeyColumn(db, table, isPostgres) {
  assertIdentifier(table);
  const cols = isPostgres
    ? await pgColumns(db, table)
    : await sqliteColumns(db, table);
  if (!cols.some((column) => column.name === "lesson_key")) {
    await db.run(`ALTER TABLE ${table} ADD COLUMN lesson_key TEXT`);
  }
  await backfillLessonKeys(db, table, isPostgres);
}

function progressReady(columns, primaryKey) {
  const lesson = columns.find((column) => column.name === "lesson_key");
  const day = columns.find((column) => column.name === "day");
  if (!lesson || !day) return false;
  if (primaryKey) {
    return (
      primaryKey.length === 2 &&
      primaryKey[0] === "user_id" &&
      primaryKey[1] === "lesson_key" &&
      day.nullable === "YES" &&
      lesson.nullable === "NO"
    );
  }
  return lesson.pk > 0 && day.nullable;
}

function looseDayReady(columns, isPostgres) {
  const lesson = columns.find((column) => column.name === "lesson_key");
  const day = columns.find((column) => column.name === "day");
  if (!lesson || !day) return false;
  if (isPostgres) return day.nullable === "YES" && lesson.nullable === "NO";
  return day.nullable && lesson.nullable === false;
}

async function rebuildSqliteProgress(db) {
  if (
    !(await sqliteTableExists(db, "user_progress")) &&
    (await sqliteTableExists(db, "user_progress_next"))
  ) {
    await db.run(`ALTER TABLE user_progress_next RENAME TO user_progress`);
  }
  const columns = await sqliteColumns(db, "user_progress");
  if (progressReady(columns)) return;
  const hasLessonKey = columns.some((column) => column.name === "lesson_key");
  await db.run(`DROP TABLE IF EXISTS user_progress_next`);
  await db.run(`CREATE TABLE user_progress_next (
    user_id TEXT NOT NULL,
    day INTEGER,
    lesson_key TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started',
    notes TEXT NOT NULL DEFAULT '',
    self_rating INTEGER,
    completed_at TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, lesson_key),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  const lessonKey = hasLessonKey
    ? `COALESCE(NULLIF(lesson_key, ''), ${lessonKeyExpr("day", false)})`
    : lessonKeyExpr("day", false);
  await db.run(`INSERT INTO user_progress_next
    (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
    SELECT user_id, day, ${lessonKey}, status, notes, self_rating, completed_at, updated_at
    FROM user_progress`);
  await db.run(`DROP TABLE user_progress`);
  await db.run(`ALTER TABLE user_progress_next RENAME TO user_progress`);
}

async function rebuildSqliteLogs(db) {
  if (
    !(await sqliteTableExists(db, "user_practice_logs")) &&
    (await sqliteTableExists(db, "user_practice_logs_next"))
  ) {
    await db.run(`ALTER TABLE user_practice_logs_next RENAME TO user_practice_logs`);
  }
  const columns = await sqliteColumns(db, "user_practice_logs");
  if (looseDayReady(columns, false)) return;
  const hasLessonKey = columns.some((column) => column.name === "lesson_key");
  await db.run(`DROP TABLE IF EXISTS user_practice_logs_next`);
  await db.run(`CREATE TABLE user_practice_logs_next (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    day INTEGER,
    lesson_key TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    energy_level INTEGER,
    confidence_level INTEGER,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  const lessonKey = hasLessonKey
    ? `COALESCE(NULLIF(lesson_key, ''), ${lessonKeyExpr("day", false)})`
    : lessonKeyExpr("day", false);
  await db.run(`INSERT INTO user_practice_logs_next
    (id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at)
    SELECT id, user_id, day, ${lessonKey}, duration_minutes, energy_level, confidence_level, notes, created_at
    FROM user_practice_logs`);
  await db.run(`DROP TABLE user_practice_logs`);
  await db.run(`ALTER TABLE user_practice_logs_next RENAME TO user_practice_logs`);
}

async function rebuildSqliteRecordings(db) {
  if (
    !(await sqliteTableExists(db, "user_recordings")) &&
    (await sqliteTableExists(db, "user_recordings_next"))
  ) {
    await db.run(`ALTER TABLE user_recordings_next RENAME TO user_recordings`);
  }
  const columns = await sqliteColumns(db, "user_recordings");
  if (looseDayReady(columns, false)) return;
  const hasLessonKey = columns.some((column) => column.name === "lesson_key");
  await db.run(`DROP TABLE IF EXISTS user_recordings_next`);
  await db.run(`CREATE TABLE user_recordings_next (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    day INTEGER,
    lesson_key TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    duration_seconds INTEGER,
    size_bytes INTEGER NOT NULL,
    checksum TEXT NOT NULL,
    media BLOB NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  const lessonKey = hasLessonKey
    ? `COALESCE(NULLIF(lesson_key, ''), ${lessonKeyExpr("day", false)})`
    : lessonKeyExpr("day", false);
  await db.run(`INSERT INTO user_recordings_next
    (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media, created_at)
    SELECT id, user_id, day, ${lessonKey}, mime_type, duration_seconds, size_bytes, checksum, media, created_at
    FROM user_recordings`);
  await db.run(`DROP TABLE user_recordings`);
  await db.run(`ALTER TABLE user_recordings_next RENAME TO user_recordings`);
}

async function restoreSqliteHeld(db) {
  if (await sqliteTableExists(db, "user_progress_held")) {
    await db.run(`INSERT INTO user_progress
      (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
      SELECT user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at
      FROM user_progress_held
      WHERE NOT EXISTS (
        SELECT 1 FROM user_progress AS current
        WHERE current.user_id = user_progress_held.user_id
          AND current.lesson_key = user_progress_held.lesson_key
      )`);
    await db.run(`DROP TABLE user_progress_held`);
  }
  if (await sqliteTableExists(db, "user_practice_logs_held")) {
    await db.run(`INSERT INTO user_practice_logs
      (id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at)
      SELECT id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at
      FROM user_practice_logs_held
      WHERE NOT EXISTS (
        SELECT 1 FROM user_practice_logs AS current WHERE current.id = user_practice_logs_held.id
      )`);
    await db.run(`DROP TABLE user_practice_logs_held`);
  }
  if (await sqliteTableExists(db, "user_recordings_held")) {
    await db.run(`INSERT INTO user_recordings
      (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media, created_at)
      SELECT id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media, created_at
      FROM user_recordings_held
      WHERE NOT EXISTS (
        SELECT 1 FROM user_recordings AS current WHERE current.id = user_recordings_held.id
      )`);
    await db.run(`DROP TABLE user_recordings_held`);
  }
}

async function applySqlite(db) {
  await rebuildSqliteProgress(db);
  await rebuildSqliteLogs(db);
  await rebuildSqliteRecordings(db);
  await restoreSqliteHeld(db);
  for (const table of ["progress", "practice_logs", "recordings", "course_days"]) {
    if (await sqliteTableExists(db, table)) await addLessonKeyColumn(db, table, false);
  }
}

async function migratePostgresProgress(db) {
  if (!(await pgTableExists(db, "user_progress"))) return;
  await addLessonKeyColumn(db, "user_progress", true);
  const columns = await pgColumns(db, "user_progress");
  const primaryKey = await pgPrimaryKey(db, "user_progress");
  if (progressReady(columns, primaryKey)) return;
  await dropDayForeignKeys(db, "user_progress");
  await db.run(`ALTER TABLE user_progress DROP CONSTRAINT IF EXISTS user_progress_pkey`);
  await db.run(`ALTER TABLE user_progress ALTER COLUMN day DROP NOT NULL`);
  await db.run(`ALTER TABLE user_progress ALTER COLUMN lesson_key SET NOT NULL`);
  await db.run(`ALTER TABLE user_progress ADD PRIMARY KEY (user_id, lesson_key)`);
}

async function migratePostgresLoose(db, table) {
  if (!(await pgTableExists(db, table))) return;
  await addLessonKeyColumn(db, table, true);
  const columns = await pgColumns(db, table);
  if (looseDayReady(columns, true)) return;
  await dropDayForeignKeys(db, table);
  await db.run(`ALTER TABLE ${table} ALTER COLUMN day DROP NOT NULL`);
  await db.run(`ALTER TABLE ${table} ALTER COLUMN lesson_key SET NOT NULL`);
}

async function restorePostgresHeld(db) {
  if (await pgTableExists(db, "user_progress_held")) {
    await db.run(`INSERT INTO user_progress
      (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
      SELECT user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at
      FROM user_progress_held
      WHERE NOT EXISTS (
        SELECT 1 FROM user_progress AS current
        WHERE current.user_id = user_progress_held.user_id
          AND current.lesson_key = user_progress_held.lesson_key
      )`);
    await db.run(`DROP TABLE user_progress_held`);
  }
  if (await pgTableExists(db, "user_practice_logs_held")) {
    await db.run(`INSERT INTO user_practice_logs
      (id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at)
      SELECT id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at
      FROM user_practice_logs_held
      WHERE NOT EXISTS (
        SELECT 1 FROM user_practice_logs AS current WHERE current.id = user_practice_logs_held.id
      )`);
    await db.run(
      `SELECT setval(pg_get_serial_sequence('user_practice_logs', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM user_practice_logs), 1), 1), true)`,
    );
    await db.run(`DROP TABLE user_practice_logs_held`);
  }
  if (await pgTableExists(db, "user_recordings_held")) {
    await db.run(`INSERT INTO user_recordings
      (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname, created_at)
      SELECT id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname, created_at
      FROM user_recordings_held
      WHERE NOT EXISTS (
        SELECT 1 FROM user_recordings AS current WHERE current.id = user_recordings_held.id
      )`);
    await db.run(`DROP TABLE user_recordings_held`);
  }
}

async function applyPostgres(db) {
  await migratePostgresProgress(db);
  await migratePostgresLoose(db, "user_practice_logs");
  await migratePostgresLoose(db, "user_recordings");
  await restorePostgresHeld(db);
  if (await pgTableExists(db, "course_days")) {
    await addLessonKeyColumn(db, "course_days", true);
  }
}

async function reverseSqlite(db) {
  const progressColumns = await sqliteColumns(db, "user_progress");
  if (progressColumns.some((column) => column.name === "lesson_key")) {
    await db.run(`CREATE TABLE IF NOT EXISTS user_progress_held (
      user_id TEXT NOT NULL,
      day INTEGER,
      lesson_key TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT NOT NULL,
      self_rating INTEGER,
      completed_at TEXT,
      updated_at TEXT NOT NULL
    )`);
    await db.run(`INSERT INTO user_progress_held
      (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
      SELECT user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at
      FROM user_progress
      WHERE (day IS NULL OR day < 1 OR day > 10)
        AND NOT EXISTS (
          SELECT 1 FROM user_progress_held AS held
          WHERE held.user_id = user_progress.user_id AND held.lesson_key = user_progress.lesson_key
        )`);
    await db.run(`CREATE TABLE user_progress_previous (
      user_id TEXT NOT NULL,
      day INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_started',
      notes TEXT NOT NULL DEFAULT '',
      self_rating INTEGER,
      completed_at TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, day),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);
    await db.run(`INSERT INTO user_progress_previous
      (user_id, day, status, notes, self_rating, completed_at, updated_at)
      SELECT user_id, day, status, notes, self_rating, completed_at, updated_at
      FROM user_progress
      WHERE day BETWEEN 1 AND 10`);
    await db.run(`DROP TABLE user_progress`);
    await db.run(`ALTER TABLE user_progress_previous RENAME TO user_progress`);
  }

  const logColumns = await sqliteColumns(db, "user_practice_logs");
  if (logColumns.some((column) => column.name === "lesson_key")) {
    await db.run(`CREATE TABLE IF NOT EXISTS user_practice_logs_held (
      id INTEGER,
      user_id TEXT NOT NULL,
      day INTEGER,
      lesson_key TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      energy_level INTEGER,
      confidence_level INTEGER,
      notes TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`);
    await db.run(`INSERT INTO user_practice_logs_held
      (id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at)
      SELECT id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at
      FROM user_practice_logs
      WHERE (day IS NULL OR day < 1 OR day > 10)
        AND NOT EXISTS (
          SELECT 1 FROM user_practice_logs_held AS held WHERE held.id = user_practice_logs.id
        )`);
    await db.run(`CREATE TABLE user_practice_logs_previous (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      day INTEGER NOT NULL,
      duration_minutes INTEGER NOT NULL,
      energy_level INTEGER,
      confidence_level INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);
    await db.run(`INSERT INTO user_practice_logs_previous
      (id, user_id, day, duration_minutes, energy_level, confidence_level, notes, created_at)
      SELECT id, user_id, day, duration_minutes, energy_level, confidence_level, notes, created_at
      FROM user_practice_logs
      WHERE day BETWEEN 1 AND 10`);
    await db.run(`DROP TABLE user_practice_logs`);
    await db.run(`ALTER TABLE user_practice_logs_previous RENAME TO user_practice_logs`);
  }

  const recordingColumns = await sqliteColumns(db, "user_recordings");
  if (recordingColumns.some((column) => column.name === "lesson_key")) {
    await db.run(`CREATE TABLE IF NOT EXISTS user_recordings_held (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      day INTEGER,
      lesson_key TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      duration_seconds INTEGER,
      size_bytes INTEGER NOT NULL,
      checksum TEXT NOT NULL,
      media BLOB NOT NULL,
      created_at TEXT NOT NULL
    )`);
    await db.run(`INSERT OR IGNORE INTO user_recordings_held
      (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media, created_at)
      SELECT id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, media, created_at
      FROM user_recordings
      WHERE day IS NULL OR day < 1 OR day > 10`);
    await db.run(`CREATE TABLE user_recordings_previous (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      day INTEGER NOT NULL,
      mime_type TEXT NOT NULL,
      duration_seconds INTEGER,
      size_bytes INTEGER NOT NULL,
      checksum TEXT NOT NULL,
      media BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);
    await db.run(`INSERT INTO user_recordings_previous
      (id, user_id, day, mime_type, duration_seconds, size_bytes, checksum, media, created_at)
      SELECT id, user_id, day, mime_type, duration_seconds, size_bytes, checksum, media, created_at
      FROM user_recordings
      WHERE day BETWEEN 1 AND 10`);
    await db.run(`DROP TABLE user_recordings`);
    await db.run(`ALTER TABLE user_recordings_previous RENAME TO user_recordings`);
  }

  for (const table of ["progress", "practice_logs", "recordings", "course_days"]) {
    if (!(await sqliteTableExists(db, table))) continue;
    const columns = await sqliteColumns(db, table);
    if (columns.some((column) => column.name === "lesson_key")) {
      await db.run(`ALTER TABLE ${table} DROP COLUMN lesson_key`);
    }
  }
}

async function reversePostgres(db) {
  if (await pgTableExists(db, "user_progress")) {
    const columns = await pgColumns(db, "user_progress");
    if (columns.some((column) => column.name === "lesson_key")) {
      await db.run(`CREATE TABLE IF NOT EXISTS user_progress_held (
        user_id TEXT NOT NULL,
        day INTEGER,
        lesson_key TEXT NOT NULL,
        status TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        self_rating INTEGER,
        completed_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL
      )`);
      await db.run(`INSERT INTO user_progress_held
        (user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at)
        SELECT user_id, day, lesson_key, status, notes, self_rating, completed_at, updated_at
        FROM user_progress
        WHERE (day IS NULL OR day < 1 OR day > 10)
          AND NOT EXISTS (
            SELECT 1 FROM user_progress_held AS held
            WHERE held.user_id = user_progress.user_id AND held.lesson_key = user_progress.lesson_key
          )`);
      await db.run(
        `DELETE FROM user_progress WHERE day IS NULL OR day < 1 OR day > 10`,
      );
      await db.run(`ALTER TABLE user_progress DROP CONSTRAINT IF EXISTS user_progress_pkey`);
      await db.run(`ALTER TABLE user_progress ALTER COLUMN day SET NOT NULL`);
      await db.run(`ALTER TABLE user_progress DROP COLUMN lesson_key`);
      await db.run(`ALTER TABLE user_progress ADD PRIMARY KEY (user_id, day)`);
      await dropDayForeignKeys(db, "user_progress");
      await db.run(
        `ALTER TABLE user_progress ADD CONSTRAINT user_progress_day_fkey FOREIGN KEY (day) REFERENCES course_days(day)`,
      );
    }
  }

  if (await pgTableExists(db, "user_practice_logs")) {
    const columns = await pgColumns(db, "user_practice_logs");
    if (columns.some((column) => column.name === "lesson_key")) {
      await db.run(`CREATE TABLE IF NOT EXISTS user_practice_logs_held (
        id BIGINT,
        user_id TEXT NOT NULL,
        day INTEGER,
        lesson_key TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL,
        energy_level INTEGER,
        confidence_level INTEGER,
        notes TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL
      )`);
      await db.run(`INSERT INTO user_practice_logs_held
        (id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at)
        SELECT id, user_id, day, lesson_key, duration_minutes, energy_level, confidence_level, notes, created_at
        FROM user_practice_logs
        WHERE (day IS NULL OR day < 1 OR day > 10)
          AND NOT EXISTS (
            SELECT 1 FROM user_practice_logs_held AS held WHERE held.id = user_practice_logs.id
          )`);
      await db.run(
        `DELETE FROM user_practice_logs WHERE day IS NULL OR day < 1 OR day > 10`,
      );
      await dropDayForeignKeys(db, "user_practice_logs");
      await db.run(`ALTER TABLE user_practice_logs ALTER COLUMN day SET NOT NULL`);
      await db.run(`ALTER TABLE user_practice_logs DROP COLUMN lesson_key`);
      await db.run(
        `ALTER TABLE user_practice_logs ADD CONSTRAINT user_practice_logs_day_fkey FOREIGN KEY (day) REFERENCES course_days(day)`,
      );
    }
  }

  if (await pgTableExists(db, "user_recordings")) {
    const columns = await pgColumns(db, "user_recordings");
    if (columns.some((column) => column.name === "lesson_key")) {
      await db.run(`CREATE TABLE IF NOT EXISTS user_recordings_held (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        day INTEGER,
        lesson_key TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        duration_seconds INTEGER,
        size_bytes INTEGER NOT NULL,
        checksum TEXT NOT NULL,
        blob_url TEXT NOT NULL,
        blob_pathname TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL
      )`);
      await db.run(`INSERT INTO user_recordings_held
        (id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname, created_at)
        SELECT id, user_id, day, lesson_key, mime_type, duration_seconds, size_bytes, checksum, blob_url, blob_pathname, created_at
        FROM user_recordings
        WHERE (day IS NULL OR day < 1 OR day > 10)
          AND NOT EXISTS (
            SELECT 1 FROM user_recordings_held AS held WHERE held.id = user_recordings.id
          )`);
      await db.run(
        `DELETE FROM user_recordings WHERE day IS NULL OR day < 1 OR day > 10`,
      );
      await dropDayForeignKeys(db, "user_recordings");
      await db.run(`ALTER TABLE user_recordings ALTER COLUMN day SET NOT NULL`);
      await db.run(`ALTER TABLE user_recordings DROP COLUMN lesson_key`);
      await db.run(
        `ALTER TABLE user_recordings ADD CONSTRAINT user_recordings_day_fkey FOREIGN KEY (day) REFERENCES course_days(day)`,
      );
    }
  }

  if (await pgTableExists(db, "course_days")) {
    const columns = await pgColumns(db, "course_days");
    if (columns.some((column) => column.name === "lesson_key")) {
      await db.run(`ALTER TABLE course_days DROP COLUMN lesson_key`);
    }
  }
}

async function applyLessonKeyMigration(db) {
  if (db.isPostgres) await applyPostgres(db);
  else await applySqlite(db);
}

async function reverseLessonKeyMigration(db) {
  if (db.isPostgres) await reversePostgres(db);
  else await reverseSqlite(db);
}

module.exports = {
  applyLessonKeyMigration,
  reverseLessonKeyMigration,
};
