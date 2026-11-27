import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import { startTestApp } from '../../shared/testing.ts';

/** Two students (Ana owns a proposal), two faculty members and an admin. */
async function setup(t: Parameters<typeof startTestApp>[0]) {
  const app = startTestApp(t);
  const accounts = [
    { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS' },
    { name: 'Ben', email: 'ben@x.com', role: 'student', program: 'BSIT' },
    { name: 'Prof Reyes', email: 'reyes@x.com', role: 'faculty', program: null },
    { name: 'Prof Cruz', email: 'cruz@x.com', role: 'faculty', program: null },
    { name: 'Admin', email: 'admin@x.com', role: 'admin', program: null },
  ] as const;
  const ids = accounts.map((a) => createUser(app.db, { ...a, password: 'password123' }).id);
  const [ana, ben, faculty] = await Promise.all(accounts.slice(0, 3).map(async (a) => {
    const client = app.client();
    await client.request('POST', '/api/auth/login', { email: a.email, password: 'password123' });
    return client;
  }));
  const { id } = (await ana.request('POST', '/api/proposals', { sections: { title: 'Crop disease detection' } })).body.proposal;
  return { ana, ben, faculty, id, reyes: ids[2], cruz: ids[3], admin: ids[4] };
}

test('a student picks reviewers from the faculty, by name', async (t) => {
  const { ana, faculty, reyes, cruz } = await setup(t);
  assert.deepEqual((await ana.request('GET', '/api/proposals/faculty')).body.faculty, [{ id: cruz, name: 'Prof Cruz' }, { id: reyes, name: 'Prof Reyes' }]);
  assert.equal((await faculty.request('GET', '/api/proposals/faculty')).status, 403);
});

test('the owner assigns reviewers; the proposal and the faculty list show them', async (t) => {
  const { ana, faculty, id, reyes, cruz } = await setup(t);

  const res = await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyes, cruz, reyes] });

  assert.equal(res.status, 200);
  const expected = [{ id: cruz, name: 'Prof Cruz' }, { id: reyes, name: 'Prof Reyes' }];
  assert.deepEqual(res.body.proposal.reviewers, expected);
  assert.deepEqual((await faculty.request('GET', '/api/proposals')).body.proposals[0].reviewers, expected);

  // Saving again replaces the list.
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [cruz] });
  assert.deepEqual((await ana.request('GET', `/api/proposals/${id}`)).body.proposal.reviewers, [{ id: cruz, name: 'Prof Cruz' }]);
});

test('only faculty can be reviewers, and only the owner assigns them', async (t) => {
  const { ana, ben, faculty, id, reyes, admin } = await setup(t);
  const put = (client: typeof ana, facultyIds: unknown) => client.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds });

  assert.equal((await put(ana, [admin])).status, 400);
  assert.equal((await put(ana, [999])).status, 400);
  assert.equal((await put(ana, 'all')).status, 400);
  assert.equal((await put(ben, [reyes])).status, 404);
  assert.equal((await put(faculty, [reyes])).status, 403);
  assert.deepEqual((await ana.request('GET', `/api/proposals/${id}`)).body.proposal.reviewers, []);
});

test('a faculty member reviews only proposals assigned to them', async (t) => {
  const { ana, faculty, id, reyes, cruz } = await setup(t);
  const review = { finalScore: 80, verdict: 'Approved with Revisions', comments: '' };

  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [cruz] });
  assert.equal((await faculty.request('POST', `/api/proposals/${id}/reviews`, review)).status, 404);
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyes] });
  assert.equal((await faculty.request('POST', `/api/proposals/${id}/reviews`, review)).status, 201);
});
