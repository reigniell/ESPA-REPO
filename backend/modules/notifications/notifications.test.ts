import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import { startTestApp } from '../../shared/testing.ts';

/** A student (Ana) with a proposal, two faculty members, each logged in. */
async function setup(t: Parameters<typeof startTestApp>[0]) {
  const app = startTestApp(t);
  const accounts = [
    { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS' },
    { name: 'Prof Reyes', email: 'reyes@x.com', role: 'faculty', program: null },
    { name: 'Prof Cruz', email: 'cruz@x.com', role: 'faculty', program: null },
  ] as const;
  const ids = accounts.map((a) => createUser(app.db, { ...a, password: 'password123' }).id);
  const [ana, reyes, cruz] = await Promise.all(accounts.map(async (a) => {
    const client = app.client();
    await client.request('POST', '/api/auth/login', { email: a.email, password: 'password123' });
    return client;
  }));
  const { id } = (await ana.request('POST', '/api/proposals', { sections: { title: 'Crop disease detection' } })).body.proposal;
  return { ana, reyes, cruz, id, reyesId: ids[1], cruzId: ids[2] };
}

test('faculty are notified when a student asks them to review, once per assignment', async (t) => {
  const { ana, reyes, cruz, id, reyesId, cruzId } = await setup(t);

  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyesId] });
  // Saving again with Reyes still on the list doesn't notify him twice; Cruz is new.
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyesId, cruzId] });

  const forReyes = (await reyes.request('GET', '/api/notifications')).body;
  assert.equal(forReyes.unread, 1);
  assert.deepEqual(forReyes.notifications.map((n: any) => [n.proposalId, n.message, n.read]), [[id, 'Ana asked you to review "Crop disease detection"', false]]);
  assert.equal((await cruz.request('GET', '/api/notifications')).body.unread, 1);
  assert.equal((await ana.request('GET', '/api/notifications')).body.unread, 0);
});

test('faculty removed from a proposal lose their notifications about it', async (t) => {
  const { ana, reyes, cruz, id, reyesId, cruzId } = await setup(t);
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyesId, cruzId] });

  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [cruzId] });

  assert.deepEqual((await reyes.request('GET', '/api/notifications')).body, { notifications: [], unread: 0 });
  assert.equal((await cruz.request('GET', '/api/notifications')).body.unread, 1);
});

test('the student is notified when a faculty member reviews their proposal', async (t) => {
  const { ana, reyes, id, reyesId } = await setup(t);
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyesId] });

  await reyes.request('POST', `/api/proposals/${id}/reviews`, { finalScore: 82, verdict: 'Approved with Revisions' });

  const { notifications, unread } = (await ana.request('GET', '/api/notifications')).body;
  assert.equal(unread, 1);
  assert.equal(notifications[0].message, 'Prof Reyes reviewed "Crop disease detection": 82, Approved with Revisions');
});

test('marking read clears only the user\'s own unread count', async (t) => {
  const { ana, reyes, cruz, id, reyesId, cruzId } = await setup(t);
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [reyesId, cruzId] });

  const res = await reyes.request('POST', '/api/notifications/read');

  assert.equal(res.body.unread, 0);
  assert.equal(res.body.notifications[0].read, true);
  assert.equal((await cruz.request('GET', '/api/notifications')).body.unread, 1);
});

test('notifications need a login', async (t) => {
  const app = startTestApp(t);
  assert.equal((await app.client().request('GET', '/api/notifications')).status, 401);
});
