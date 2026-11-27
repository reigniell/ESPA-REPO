import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import { startTestApp } from '../../shared/testing.ts';

const PAPER = { title: 'Fingernail biomarkers for systemic disease detection' };
const REVIEW = { finalScore: 80, verdict: 'Approved with Revisions', comments: 'Narrow the scope to three diseases.' };

/** Two students (Ana owns a proposal, assigned to the faculty member), a faculty member and an admin. */
async function setup(t: Parameters<typeof startTestApp>[0]) {
  const app = startTestApp(t);
  const accounts = [
    { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS' },
    { name: 'Ben', email: 'ben@x.com', role: 'student', program: 'BSIT' },
    { name: 'Prof Cruz', email: 'prof@x.com', role: 'faculty', program: null },
    { name: 'Admin', email: 'admin@x.com', role: 'admin', program: null },
  ] as const;
  for (const a of accounts) createUser(app.db, { ...a, password: 'password123' });
  const [ana, ben, faculty, admin] = await Promise.all(accounts.map(async (a) => {
    const client = app.client();
    await client.request('POST', '/api/auth/login', { email: a.email, password: 'password123' });
    return client;
  }));
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;
  const [prof] = (await ana.request('GET', '/api/proposals/faculty')).body.faculty;
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [prof.id] });
  return { ana, ben, faculty, admin, id };
}

test('faculty post a review; the owner sees it with the reviewer name', async (t) => {
  const { ana, faculty, id } = await setup(t);

  const res = await faculty.request('POST', `/api/proposals/${id}/reviews`, REVIEW);

  assert.equal(res.status, 201);
  const { reviews } = (await ana.request('GET', `/api/proposals/${id}`)).body;
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].facultyName, 'Prof Cruz');
  assert.equal(reviews[0].finalScore, 80);
  assert.equal(reviews[0].verdict, 'Approved with Revisions');
  assert.equal(reviews[0].comments, REVIEW.comments);
});

test("the proposal list shows the number of faculty reviews and the latest one", async (t) => {
  const { ana, faculty, id } = await setup(t);
  const summary = async () => (await ana.request('GET', '/api/proposals')).body.proposals[0];
  assert.equal((await summary()).reviewCount, 0);
  assert.equal((await summary()).latestReview, null);

  await faculty.request('POST', `/api/proposals/${id}/reviews`, REVIEW);
  await faculty.request('POST', `/api/proposals/${id}/reviews`, { finalScore: 90, verdict: 'Approved' });

  assert.equal((await summary()).reviewCount, 2);
  assert.deepEqual((await summary()).latestReview, { facultyName: 'Prof Cruz', finalScore: 90, verdict: 'Approved' });
});

test('only faculty can post a review', async (t) => {
  const { ana, ben, admin, id } = await setup(t);
  for (const other of [ana, ben, admin]) {
    assert.equal((await other.request('POST', `/api/proposals/${id}/reviews`, REVIEW)).status, 403);
  }
});

test("a student can't see reviews of another student's proposal", async (t) => {
  const { ben, faculty, id } = await setup(t);
  await faculty.request('POST', `/api/proposals/${id}/reviews`, REVIEW);
  assert.equal((await ben.request('GET', `/api/proposals/${id}`)).status, 404);
});

test('the verdict must be one of the three bands, and the score a whole number from 0 to 100', async (t) => {
  const { faculty, id } = await setup(t);
  const post = (body: object) => faculty.request('POST', `/api/proposals/${id}/reviews`, { ...REVIEW, ...body });

  assert.equal((await post({ verdict: 'Passed' })).status, 400);
  assert.equal((await post({ finalScore: 101 })).status, 400);
  assert.equal((await post({ finalScore: 80.5 })).status, 400);
  assert.equal((await post({ comments: 5 })).status, 400);
  assert.equal((await post({ comments: undefined })).status, 201, 'comments are optional');
});

test('reviewing a proposal that does not exist gives 404', async (t) => {
  const { faculty } = await setup(t);
  assert.equal((await faculty.request('POST', '/api/proposals/999/reviews', REVIEW)).status, 404);
});

test('reviews are listed newest first', async (t) => {
  const { faculty, admin, id } = await setup(t);
  await faculty.request('POST', `/api/proposals/${id}/reviews`, { ...REVIEW, finalScore: 70, verdict: 'Disapproved' });
  await faculty.request('POST', `/api/proposals/${id}/reviews`, { ...REVIEW, finalScore: 88, verdict: 'Approved' });

  const { reviews } = (await admin.request('GET', `/api/proposals/${id}`)).body;
  assert.deepEqual(reviews.map((r: any) => r.finalScore), [88, 70]);
});
