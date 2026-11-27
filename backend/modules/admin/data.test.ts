import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import { startTestApp } from '../../shared/testing.ts';

// The format of datasets/to_collect/past_research.csv.
const CSV = `code,title,abstract,program,year
TH1,Web Based Vegetable Production Management System,,BS Info.Tech.,2019
TH2,Deep Learning Classification of Rice Leaf Diseases,"Classifies rice leaf diseases from photos, using a CNN.",BSCS,2022
`;

async function setup(t: Parameters<typeof startTestApp>[0]) {
  const app = startTestApp(t);
  createUser(app.db, { name: 'Admin', email: 'admin@x.com', password: 'password123', role: 'admin', program: null });
  createUser(app.db, { name: 'Prof', email: 'prof@x.com', password: 'password123', role: 'faculty', program: null });
  const login = async (email: string) => {
    const client = app.client();
    await client.request('POST', '/api/auth/login', { email, password: 'password123' });
    return client;
  };
  return { app, admin: await login('admin@x.com'), faculty: await login('prof@x.com') };
}

test('importing the same CSV twice adds no duplicates, and maps the catalog course to a program', async (t) => {
  const { admin } = await setup(t);

  const first = await admin.request('POST', '/api/research/import', { csv: CSV });
  const second = await admin.request('POST', '/api/research/import', { csv: CSV });

  assert.deepEqual(first.body, { added: 2, skipped: 0 });
  assert.deepEqual(second.body, { added: 0, skipped: 2 });
  const { research } = (await admin.request('GET', '/api/research')).body;
  assert.deepEqual(research.map((r: any) => [r.code, r.program, r.year]), [['TH2', 'BSCS', 2022], ['TH1', 'BSIT', 2019]]);
  assert.equal(research[0].abstract, 'Classifies rice leaf diseases from photos, using a CNN.');
});

test('"replace" removes the existing records first (to swap sample data for real data)', async (t) => {
  const { admin } = await setup(t);
  await admin.request('POST', '/api/research/import', { csv: CSV });

  const res = await admin.request('POST', '/api/research/import', { csv: CSV.split('\n').slice(0, 2).join('\n'), replace: true });

  assert.deepEqual(res.body, { added: 1, skipped: 0 });
  assert.equal((await admin.request('GET', '/api/research')).body.research.length, 1);
});

test('imported titles appear in the live title check immediately', async (t) => {
  const { admin, faculty } = await setup(t);
  await admin.request('POST', '/api/research/import', { csv: CSV });

  const { matches } = (await faculty.request('POST', '/api/similarity/title', { title: 'Deep learning classification of rice leaf diseases' })).body;
  assert.ok(matches.some((m: any) => m.code === 'TH2' && m.similarityPercent === 100));
});

test('a bad file is rejected with the row that is wrong, and nothing is imported', async (t) => {
  const { admin } = await setup(t);

  const res = await admin.request('POST', '/api/research/import', { csv: `${CSV}TH3,,,BSIT,2020\n` });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /Row 4: "title" is empty/);
  assert.equal((await admin.request('GET', '/api/research')).body.research.length, 0);
});

test('non-admins get 403 on the data and overview routes', async (t) => {
  const { faculty } = await setup(t);
  for (const [method, path] of [['GET', '/api/research'], ['POST', '/api/research/import'], ['GET', '/api/admin/overview']]) {
    assert.equal((await faculty.request(method, path, method === 'POST' ? { csv: CSV } : undefined)).status, 403, `${method} ${path}`);
  }
});

test('the overview counts match the database; verdicts count each proposal by its latest evaluation', async (t) => {
  const { app, admin } = await setup(t);
  const student = createUser(app.db, { name: 'Ana', email: 'ana@x.com', password: 'password123', role: 'student', program: 'BSCS' });
  const proposal = (title: string) => (app.db.prepare("INSERT INTO proposals (student_id, program, title, sections) VALUES (?, 'BSCS', ?, '{}') RETURNING id").get(student.id, title) as { id: number }).id;
  const evaluate = (id: number, score: number, verdict: string) => app.db
    .prepare("INSERT INTO evaluations (proposal_id, sections, final_score, verdict, feedback, warnings, model) VALUES (?, '{}', ?, ?, '{}', '[]', 'm')")
    .run(id, score, verdict);
  const a = proposal('A');
  proposal('B');
  evaluate(a, 70, 'Disapproved');
  evaluate(a, 80, 'Approved with Revisions');
  await admin.request('POST', '/api/research/import', { csv: CSV });

  const { overview } = (await admin.request('GET', '/api/admin/overview')).body;

  assert.deepEqual(overview.users, { student: 1, faculty: 1, admin: 1 });
  assert.equal(overview.proposals, 2);
  assert.equal(overview.evaluations, 2);
  assert.equal(overview.reviews, 0);
  // By the calibrated verdict: A's latest raw 80 shows as 97, Approved.
  assert.deepEqual(overview.latestVerdicts, { Approved: 1, 'Approved with Revisions': 0, Disapproved: 0, 'Not evaluated': 1 });
  assert.equal(overview.pastResearch, 2);
  assert.equal(overview.withAbstract, 1);
});
