import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from './db.ts';

const TABLES = ['assigned_reviewers', 'chat_messages', 'chats', 'evaluations', 'notifications', 'past_research', 'proposals', 'reviews', 'sessions', 'users'];

function tableNames(db: ReturnType<typeof openDatabase>) {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((row) => row.name);
}

test('creates every table', () => {
  assert.deepEqual(tableNames(openDatabase(':memory:')), TABLES);
});

test('opening an existing database again keeps its data', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'espa-')), 'test.db');
  openDatabase(path).exec("INSERT INTO past_research (code, title, program) VALUES ('TH1', 'A thesis', 'BSCS')");

  const reopened = openDatabase(path);

  assert.deepEqual(tableNames(reopened), TABLES);
  assert.equal(reopened.prepare('SELECT COUNT(*) AS n FROM past_research').get()?.n, 1);
});

test('rejects rows that break the rules', () => {
  const db = openDatabase(':memory:');
  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');

  assert.throws(() => insertUser.run('A', 'a@x.com', 'h', 'superuser'), /CHECK/);
  insertUser.run('A', 'a@x.com', 'h', 'student');
  assert.throws(() => insertUser.run('B', 'A@X.COM', 'h', 'student'), /UNIQUE/);
});

test('papers saved with the old 8 sections are rewritten into the form\'s boxes, keeping all their text', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'espa-')), 'old.db');
  const db = openDatabase(path);
  db.exec("INSERT INTO users (id, name, email, password_hash, role, program) VALUES (1, 'Ana', 'ana@x.com', 'h', 'student', 'BSCS')");
  const old = { title: 'T', introduction: 'Intro.', gap: '', problem: 'P', description: 'Desc.', objectives: 'O', rrl: 'R', methodology: 'M' };
  db.prepare("INSERT INTO proposals (id, student_id, program, title, sections) VALUES (1, 1, 'BSCS', 'T', ?)").run(JSON.stringify(old));
  db.prepare("INSERT INTO evaluations (proposal_id, sections, final_score, verdict, feedback, warnings, model) VALUES (1, ?, 80, 'Approved with Revisions', '{}', '[]', 'm')").run(JSON.stringify(old));

  const reopened = openDatabase(path);

  const expected = {
    title: 'T', topic: '', technical_description: 'Intro.\n\nDesc.', problem: 'P', objectives: 'O',
    related_work: 'R', proposed_solution: 'M', beneficiaries: '', significance: '', references: '',
  };
  for (const table of ['proposals', 'evaluations']) {
    assert.deepEqual(JSON.parse(reopened.prepare(`SELECT sections FROM ${table}`).get()!.sections as string), expected, table);
  }
  openDatabase(path); // a second open leaves migrated papers alone
  assert.deepEqual(JSON.parse(reopened.prepare('SELECT sections FROM proposals').get()!.sections as string), expected);
});
