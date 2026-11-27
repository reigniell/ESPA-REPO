import { DatabaseSync } from 'node:sqlite';

/** The SQLite connection every module receives. */
export type Database = DatabaseSync;

// Rules the data must always follow (roles, programs, verdicts) are CHECK
// constraints, so bad rows are rejected even if a module forgets to validate.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
  program       TEXT CHECK (program IN ('BSIT', 'BSCS', 'MIT')),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS proposals (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program    TEXT NOT NULL CHECK (program IN ('BSIT', 'BSCS', 'MIT')),
  title      TEXT NOT NULL,
  sections   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS evaluations (
  id          INTEGER PRIMARY KEY,
  proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  sections    TEXT NOT NULL,
  final_score INTEGER NOT NULL CHECK (final_score BETWEEN 0 AND 100),
  verdict     TEXT NOT NULL CHECK (verdict IN ('Approved', 'Approved with Revisions', 'Disapproved')),
  feedback    TEXT NOT NULL,
  warnings    TEXT NOT NULL,
  model       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY,
  proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  faculty_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  final_score INTEGER NOT NULL CHECK (final_score BETWEEN 0 AND 100),
  verdict     TEXT NOT NULL CHECK (verdict IN ('Approved', 'Approved with Revisions', 'Disapproved')),
  comments    TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- The faculty a student asked to review their proposal.
CREATE TABLE IF NOT EXISTS assigned_reviewers (
  proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  faculty_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (proposal_id, faculty_id)
);

-- What a user should know about: a student asked them to review a proposal, or a faculty member reviewed theirs.
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  is_read     INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Lookups that run once per proposal in every list, and the bell's unread count every 30 seconds.
CREATE INDEX IF NOT EXISTS evaluations_by_proposal ON evaluations(proposal_id);
CREATE INDEX IF NOT EXISTS reviews_by_proposal ON reviews(proposal_id);
CREATE INDEX IF NOT EXISTS notifications_by_user ON notifications(user_id);

-- Past CCS theses and department research, for the duplicate checks. Replaced the separate
-- theses and kb_entries tables (sample data only), so those are dropped.
DROP TABLE IF EXISTS theses;
DROP TABLE IF EXISTS kb_entries;
CREATE TABLE IF NOT EXISTS past_research (
  id       INTEGER PRIMARY KEY,
  code     TEXT NOT NULL UNIQUE,
  title    TEXT NOT NULL,
  abstract TEXT NOT NULL DEFAULT '',
  program  TEXT NOT NULL CHECK (program IN ('BSIT', 'BSCS', 'MIT')),
  year     INTEGER
);

CREATE TABLE IF NOT EXISTS chats (
  id          INTEGER PRIMARY KEY,
  student_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proposal_id INTEGER UNIQUE REFERENCES proposals(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id         INTEGER PRIMARY KEY,
  chat_id    INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  persona    TEXT CHECK (persona IN ('adviser', 'systems_expert', 'editor')),
  content    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

/**
 * Concept papers were first saved with 8 sections (title, introduction, gap, problem, description, objectives,
 * rrl, methodology). The sections became the concept paper form's boxes on 2026-10-20, so papers and evaluation
 * snapshots saved before then are rewritten: introduction, gap and description go into the technical
 * description, rrl becomes related_work, and methodology becomes proposed_solution. No text is lost.
 */
export function migrateOldSections(db: Database): void {
  for (const table of ['proposals', 'evaluations']) {
    const rows = db.prepare(`SELECT id, sections FROM ${table} WHERE json_type(sections, '$.methodology') IS NOT NULL`).all() as { id: number; sections: string }[];
    const update = db.prepare(`UPDATE ${table} SET sections = ? WHERE id = ?`);
    for (const row of rows) {
      const old = JSON.parse(row.sections) as Record<string, string>;
      const sections = {
        title: old.title ?? '',
        topic: '',
        technical_description: [old.introduction, old.gap, old.description].filter((t) => t?.trim()).join('\n\n'),
        problem: old.problem ?? '',
        objectives: old.objectives ?? '',
        related_work: old.rrl ?? '',
        proposed_solution: old.methodology ?? '',
        beneficiaries: '',
        significance: '',
        references: '',
      };
      update.run(JSON.stringify(sections), row.id);
    }
  }
}

/** Opens the database at `path` (":memory:" for tests), creates any missing tables and migrates old data. */
export function openDatabase(path: string): Database {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  migrateOldSections(db);
  return db;
}
