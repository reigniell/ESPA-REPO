import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import { startTestApp } from '../../shared/testing.ts';

const FACULTY = { name: 'Prof Cruz', email: 'cruz@x.com', password: 'password123', role: 'faculty' };

/** An admin, a student and a faculty member, each logged in on their own client. */
async function setup(t: Parameters<typeof startTestApp>[0]) {
  const app = startTestApp(t);
  const accounts = [
    { name: 'Admin', email: 'admin@x.com', role: 'admin', program: null },
    { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS' },
    { name: 'Prof', email: 'prof@x.com', role: 'faculty', program: null },
  ] as const;
  const ids = accounts.map((a) => createUser(app.db, { ...a, password: 'password123' }).id);
  const [admin, student, faculty] = await Promise.all(accounts.map(async (a) => {
    const client = app.client();
    await client.request('POST', '/api/auth/login', { email: a.email, password: 'password123' });
    return client;
  }));
  return { app, admin, student, faculty, adminId: ids[0], studentId: ids[1] };
}

test('an admin creates a faculty account that can then log in', async (t) => {
  const { app, admin } = await setup(t);

  const res = await admin.request('POST', '/api/users', FACULTY);

  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'faculty');
  assert.equal(res.body.user.password_hash, undefined, 'the hash is never sent');
  const login = await app.client().request('POST', '/api/auth/login', { email: FACULTY.email, password: FACULTY.password });
  assert.equal(login.status, 200);
});

test('an admin lists every user without password hashes', async (t) => {
  const { admin } = await setup(t);
  const { users } = (await admin.request('GET', '/api/users')).body;
  assert.equal(users.length, 3);
  assert.ok(users.every((u: any) => u.email && !('password_hash' in u) && !('passwordHash' in u)));
});

test('non-admins get 403 and logged-out requests 401 on every /api/users route', async (t) => {
  const { app, student, faculty, studentId } = await setup(t);
  const calls: [string, string, object?][] = [
    ['GET', '/api/users'],
    ['POST', '/api/users', FACULTY],
    ['PUT', `/api/users/${studentId}`, { name: 'X', email: 'x@x.com', role: 'admin' }],
    ['DELETE', `/api/users/${studentId}`],
  ];
  for (const [method, path, body] of calls) {
    for (const client of [student, faculty]) assert.equal((await client.request(method, path, body)).status, 403, `${method} ${path}`);
    assert.equal((await app.client().request(method, path, body)).status, 401, `${method} ${path}`);
  }
});

test('an admin edits a user; a student keeps a program and staff have none', async (t) => {
  const { admin, studentId } = await setup(t);

  const res = await admin.request('PUT', `/api/users/${studentId}`, { name: 'Ana Reyes', email: 'ana@x.com', role: 'student', program: 'BSIT' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.name, 'Ana Reyes');
  assert.equal(res.body.user.program, 'BSIT');

  const promoted = await admin.request('PUT', `/api/users/${studentId}`, { name: 'Ana Reyes', email: 'ana@x.com', role: 'faculty', program: 'BSIT' });
  assert.equal(promoted.body.user.program, null);

  assert.equal((await admin.request('PUT', `/api/users/${studentId}`, { name: 'Ana', email: 'ana@x.com', role: 'student' })).status, 400, 'students need a program');
});

test("an admin can't take another account's email", async (t) => {
  const { admin, studentId } = await setup(t);
  const res = await admin.request('PUT', `/api/users/${studentId}`, { name: 'Ana', email: 'prof@x.com', role: 'student', program: 'BSCS' });
  assert.equal(res.status, 409);
});

test('an admin resets a password: the new one works, the old one and existing sessions stop working', async (t) => {
  const { app, admin, student, studentId } = await setup(t);

  const res = await admin.request('PUT', `/api/users/${studentId}`, { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS', password: 'new-password' });

  assert.equal(res.status, 200);
  assert.equal((await student.request('GET', '/api/auth/me')).status, 401, 'logged out everywhere');
  assert.equal((await app.client().request('POST', '/api/auth/login', { email: 'ana@x.com', password: 'password123' })).status, 401);
  assert.equal((await app.client().request('POST', '/api/auth/login', { email: 'ana@x.com', password: 'new-password' })).status, 200);
  assert.equal((await admin.request('PUT', `/api/users/${studentId}`, { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS', password: 'short' })).status, 400);
});

test('an admin deletes a user, but not their own account, and cannot change their own role', async (t) => {
  const { admin, adminId, studentId } = await setup(t);

  assert.equal((await admin.request('DELETE', `/api/users/${adminId}`)).status, 400);
  assert.equal((await admin.request('PUT', `/api/users/${adminId}`, { name: 'Admin', email: 'admin@x.com', role: 'faculty' })).status, 400);
  assert.equal((await admin.request('DELETE', `/api/users/${studentId}`)).status, 204);
  assert.equal((await admin.request('DELETE', `/api/users/${studentId}`)).status, 404);
  assert.equal((await admin.request('GET', '/api/users')).body.users.length, 2);
});
