import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import { startTestApp, type TestClient } from '../../shared/testing.ts';

const PAPER = { title: 'Fingernail biomarkers for systemic disease detection', problem: 'Most studies only classify nail disorders.' };

async function loggedIn(client: TestClient, email: string, password: string) {
  await client.request('POST', '/api/auth/login', { email, password });
  return client;
}

/** Two students, one faculty member and one admin, each with their own browser. */
async function setup(t: Parameters<typeof startTestApp>[0]) {
  const app = startTestApp(t);
  const accounts = [
    { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS' },
    { name: 'Ben', email: 'ben@x.com', role: 'student', program: 'BSIT' },
    { name: 'Prof', email: 'prof@x.com', role: 'faculty', program: null },
    { name: 'Admin', email: 'admin@x.com', role: 'admin', program: null },
  ] as const;
  for (const a of accounts) createUser(app.db, { ...a, password: 'password123' });
  const [ana, ben, faculty, admin] = await Promise.all(
    accounts.map((a) => loggedIn(app.client(), a.email, 'password123')),
  );
  return { ana, ben, faculty, admin, anonymous: app.client() };
}

test('a student creates a proposal; its title and program come from the paper and the student', async (t) => {
  const { ana } = await setup(t);

  const res = await ana.request('POST', '/api/proposals', { sections: PAPER });

  assert.equal(res.status, 201);
  assert.equal(res.body.proposal.title, PAPER.title);
  assert.equal(res.body.proposal.program, 'BSCS');
  assert.equal(res.body.proposal.sections.problem, PAPER.problem);
  assert.equal(res.body.proposal.sections.proposed_solution, '', 'unwritten sections are empty, not missing');
});

test('the owner updates their proposal and the change is saved', async (t) => {
  const { ana } = await setup(t);
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;

  await ana.request('PUT', `/api/proposals/${id}`, { sections: { ...PAPER, title: 'A better title' } });

  assert.equal((await ana.request('GET', `/api/proposals/${id}`)).body.proposal.title, 'A better title');
});

test('unknown sections and non-text values are rejected', async (t) => {
  const { ana } = await setup(t);
  assert.equal((await ana.request('POST', '/api/proposals', { sections: { ...PAPER, budget: '1M' } })).status, 400);
  assert.equal((await ana.request('POST', '/api/proposals', { sections: { title: 42 } })).status, 400);
  assert.equal((await ana.request('POST', '/api/proposals', {})).status, 400);
});

test('a title of 255 characters saves; 256 is refused on create and on save', async (t) => {
  const { ana } = await setup(t);
  const longest = 'a'.repeat(255);

  const created = await ana.request('POST', '/api/proposals', { sections: { ...PAPER, title: longest } });
  assert.equal(created.status, 201);
  assert.equal(created.body.proposal.title, longest);

  const tooLong = { sections: { ...PAPER, title: longest + 'a' } };
  const refused = await ana.request('POST', '/api/proposals', tooLong);
  assert.equal(refused.status, 400);
  assert.match(refused.body.error, /"Project Title" is longer than 255 characters/);
  assert.equal((await ana.request('PUT', `/api/proposals/${created.body.proposal.id}`, tooLong)).status, 400);
});

test("a student can't read or edit another student's proposal, and gets 404 (not 403) so ids don't leak", async (t) => {
  const { ana, ben } = await setup(t);
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;

  assert.equal((await ben.request('GET', `/api/proposals/${id}`)).status, 404);
  assert.equal((await ben.request('PUT', `/api/proposals/${id}`, { sections: PAPER })).status, 404);
  assert.equal((await ben.request('GET', '/api/proposals/999')).status, 404);
});

test('students list their own proposals, faculty those assigned to them, admins everyone\'s, with the student name', async (t) => {
  const { ana, ben, faculty, admin } = await setup(t);
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;
  await ben.request('POST', '/api/proposals', { sections: { title: "Ben's paper" } });
  const titles = async (client: typeof ana) => (await client.request('GET', '/api/proposals')).body.proposals.map((p: any) => p.title);

  assert.deepEqual(await titles(ana), [PAPER.title]);
  assert.deepEqual(await titles(faculty), []);
  const [prof] = (await ana.request('GET', '/api/proposals/faculty')).body.faculty;
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [prof.id] });
  assert.deepEqual(await titles(faculty), [PAPER.title]);
  const all = (await admin.request('GET', '/api/proposals')).body.proposals;
  assert.equal(all.length, 2);
  assert.ok(all.every((p: any) => p.studentName));
});

test('faculty read only proposals assigned to them (others are 404); admins read any', async (t) => {
  const { ana, faculty, admin } = await setup(t);
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;

  assert.equal((await faculty.request('GET', `/api/proposals/${id}`)).status, 404);
  assert.equal((await admin.request('GET', `/api/proposals/${id}`)).status, 200);
  const [prof] = (await ana.request('GET', '/api/proposals/faculty')).body.faculty;
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [prof.id] });
  assert.equal((await faculty.request('GET', `/api/proposals/${id}`)).status, 200);

  // Removing the faculty member takes their access away again.
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [] });
  assert.equal((await faculty.request('GET', `/api/proposals/${id}`)).status, 404);
});

test('faculty and admins cannot create or edit a proposal', async (t) => {
  const { ana, faculty, admin } = await setup(t);
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;
  const [prof] = (await ana.request('GET', '/api/proposals/faculty')).body.faculty;
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [prof.id] });

  for (const staff of [faculty, admin]) {
    assert.equal((await staff.request('POST', '/api/proposals', { sections: PAPER })).status, 403);
    assert.equal((await staff.request('PUT', `/api/proposals/${id}`, { sections: PAPER })).status, 403);
  }
});

test('logged-out requests get 401', async (t) => {
  const { anonymous } = await setup(t);
  assert.equal((await anonymous.request('GET', '/api/proposals')).status, 401);
});
