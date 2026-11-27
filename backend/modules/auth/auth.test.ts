import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { openDatabase } from '../../db.ts';
import { createClient, serve, startTestApp } from '../../shared/testing.ts';
import { createUser, hashPassword, verifyPassword } from './service.ts';
import { authenticate, requireRole } from './middleware.ts';
import { authRoutes } from './routes.ts';
import { handleErrors } from '../../shared/http.ts';

const STUDENT = { name: 'Ana Cruz', email: 'ana@lspu.edu.ph', password: 'correct horse', program: 'BSCS' };

// --- Password hashing ---

test('a hashed password verifies with the right password only', async () => {
  const stored = hashPassword('correct horse');
  assert.equal(await verifyPassword('correct horse', stored), true);
  assert.equal(await verifyPassword('wrong horse', stored), false);
});

test('the same password hashes differently each time (salted) and is never stored as plain text', () => {
  const a = hashPassword('correct horse');
  assert.notEqual(a, hashPassword('correct horse'));
  assert.doesNotMatch(a, /correct horse/);
});

test('a malformed stored hash fails verification instead of throwing', async () => {
  assert.equal(await verifyPassword('anything', 'not-a-hash'), false);
});

// --- Registration, login, sessions ---

test('a student registers, stays logged in, and logs out', async (t) => {
  const browser = startTestApp(t).client();

  const registered = await browser.request('POST', '/api/auth/register', STUDENT);
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.role, 'student');
  assert.equal(registered.body.user.password_hash, undefined);

  assert.equal((await browser.request('GET', '/api/auth/me')).body.user.email, STUDENT.email);

  assert.equal((await browser.request('POST', '/api/auth/logout')).status, 204);
  assert.equal((await browser.request('GET', '/api/auth/me')).status, 401);
});

test('register cannot create faculty or admin accounts', async (t) => {
  const browser = startTestApp(t).client();
  const res = await browser.request('POST', '/api/auth/register', { ...STUDENT, role: 'admin' });
  assert.equal(res.body.user.role, 'student');
});

test('register rejects a taken email, a short password, and an unknown program', async (t) => {
  const browser = startTestApp(t).client();
  await browser.request('POST', '/api/auth/register', STUDENT);

  assert.equal((await browser.request('POST', '/api/auth/register', { ...STUDENT, email: 'ANA@lspu.edu.ph' })).status, 409);
  assert.equal((await browser.request('POST', '/api/auth/register', { ...STUDENT, email: 'b@x.com', password: 'short' })).status, 400);
  assert.equal((await browser.request('POST', '/api/auth/register', { ...STUDENT, email: 'c@x.com', program: 'BSEE' })).status, 400);
});

test('login works from a second browser; wrong password and unknown email get the same 401', async (t) => {
  const app = startTestApp(t);
  await app.client().request('POST', '/api/auth/register', STUDENT);

  const ok = await app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password: STUDENT.password });
  assert.equal(ok.status, 200);

  const wrongPassword = await app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password: 'nope nope' });
  const unknownEmail = await app.client().request('POST', '/api/auth/login', { email: 'who@x.com', password: 'nope nope' });
  assert.equal(wrongPassword.status, 401);
  assert.deepEqual(wrongPassword.body, unknownEmail.body);
});

test('a password is kept exactly as typed, spaces included, and registering logs the student in', async (t) => {
  const app = startTestApp(t);
  const reg = await app.client().request('POST', '/api/auth/register', { ...STUDENT, password: '  correct horse  ' });

  assert.equal(reg.status, 201);
  const login = (password: string) => app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password });
  assert.equal((await login('  correct horse  ')).status, 200);
  assert.equal((await login('correct horse')).status, 401);
});

test('after 5 wrong passwords the email is locked, even for the right password; other emails are not', async (t) => {
  const app = startTestApp(t);
  await app.client().request('POST', '/api/auth/register', STUDENT);
  const login = (email: string, password: string) => app.client().request('POST', '/api/auth/login', { email, password });

  for (let i = 0; i < 5; i++) assert.equal((await login(STUDENT.email, 'wrong password')).status, 401);

  const locked = await login(STUDENT.email, STUDENT.password);
  assert.equal(locked.status, 429);
  assert.match(locked.body.error, /Try again in 15 minute/);
  assert.equal((await login('someone@lspu.edu.ph', 'wrong password')).status, 401);
});

test('a successful login clears the failed attempts', async (t) => {
  const app = startTestApp(t);
  await app.client().request('POST', '/api/auth/register', STUDENT);
  const login = (password: string) => app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password });

  for (let i = 0; i < 4; i++) await login('wrong password');
  assert.equal((await login(STUDENT.password)).status, 200);
  for (let i = 0; i < 4; i++) await login('wrong password');

  assert.equal((await login(STUDENT.password)).status, 200);
});

// --- Edit profile ---

test('a user renames themselves; email, role and program in the body are ignored', async (t) => {
  const browser = startTestApp(t).client();
  await browser.request('POST', '/api/auth/register', STUDENT);

  const res = await browser.request('PUT', '/api/auth/me', { name: '  Ana Dela Cruz  ', email: 'x@x.com', role: 'admin', program: 'MIT' });

  assert.equal(res.status, 200);
  const { user } = (await browser.request('GET', '/api/auth/me')).body;
  assert.equal(user.name, 'Ana Dela Cruz');
  assert.deepEqual([user.email, user.role, user.program], [STUDENT.email, 'student', 'BSCS']);
});

test('a blank name is refused; logged-out renames get 401', async (t) => {
  const app = startTestApp(t);
  const browser = app.client();
  await browser.request('POST', '/api/auth/register', STUDENT);

  assert.equal((await browser.request('PUT', '/api/auth/me', { name: '   ' })).status, 400);
  assert.equal((await browser.request('GET', '/api/auth/me')).body.user.name, STUDENT.name);
  assert.equal((await app.client().request('PUT', '/api/auth/me', { name: 'Someone' })).status, 401);
});

test('changing your password needs the current one; a wrong one or a short new one changes nothing', async (t) => {
  const app = startTestApp(t);
  const browser = app.client();
  await browser.request('POST', '/api/auth/register', STUDENT);

  const wrong = await browser.request('PUT', '/api/auth/me/password', { currentPassword: 'not it at all', newPassword: 'brand new pass' });
  assert.equal(wrong.status, 400);
  assert.match(wrong.body.error, /Current password is incorrect/);
  const short = await browser.request('PUT', '/api/auth/me/password', { currentPassword: STUDENT.password, newPassword: 'short' });
  assert.equal(short.status, 400);

  assert.equal((await app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password: STUDENT.password })).status, 200);
  assert.equal((await app.client().request('PUT', '/api/auth/me/password', { currentPassword: STUDENT.password, newPassword: 'brand new pass' })).status, 401);
});

test('wrong current passwords count towards the login lockout, so they cannot be guessed from a logged-in session', async (t) => {
  const app = startTestApp(t);
  const browser = app.client();
  await browser.request('POST', '/api/auth/register', STUDENT);
  const guess = () => browser.request('PUT', '/api/auth/me/password', { currentPassword: 'a wrong guess', newPassword: 'brand new pass' });

  for (let i = 0; i < 5; i++) assert.equal((await guess()).status, 400);

  assert.equal((await guess()).status, 429);
  assert.equal((await browser.request('PUT', '/api/auth/me/password', { currentPassword: STUDENT.password, newPassword: 'brand new pass' })).status, 429, 'locked even for the right password');
  assert.equal((await app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password: STUDENT.password })).status, 429, 'and for logging in');
});

test('after changing your password you stay logged in here, other sessions end, and only the new password works', async (t) => {
  const app = startTestApp(t);
  const browser = app.client();
  await browser.request('POST', '/api/auth/register', STUDENT);
  const otherDevice = app.client();
  await otherDevice.request('POST', '/api/auth/login', { email: STUDENT.email, password: STUDENT.password });

  const res = await browser.request('PUT', '/api/auth/me/password', { currentPassword: STUDENT.password, newPassword: 'brand new pass' });

  assert.equal(res.status, 204);
  assert.equal((await browser.request('GET', '/api/auth/me')).status, 200, 'this session stays');
  assert.equal((await otherDevice.request('GET', '/api/auth/me')).status, 401, 'other sessions end');
  assert.equal((await app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password: 'brand new pass' })).status, 200);
  assert.equal((await app.client().request('POST', '/api/auth/login', { email: STUDENT.email, password: STUDENT.password })).status, 401);
});

test('a forged session cookie is not accepted', async (t) => {
  const { baseUrl } = startTestApp(t);
  const res = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: 'espa_session=forged' } });
  assert.equal(res.status, 401);
});

// --- Role checks used by other modules ---

test('requireRole: 401 when logged out, 403 for the wrong role, 200 for the right role', async (t) => {
  const db = openDatabase(':memory:');
  const app = express();
  app.use(express.json());
  app.use(authenticate(db));
  app.get('/admin-only', requireRole('admin'), (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/auth', authRoutes(db));
  app.use(handleErrors);
  const baseUrl = serve(t, app);

  createUser(db, { name: 'Admin', email: 'admin@x.com', password: 'admin password', role: 'admin', program: null });
  const student = createClient(baseUrl);
  const admin = createClient(baseUrl);
  await student.request('POST', '/api/auth/register', STUDENT);
  await admin.request('POST', '/api/auth/login', { email: 'admin@x.com', password: 'admin password' });

  assert.equal((await createClient(baseUrl).request('GET', '/admin-only')).status, 401);
  assert.equal((await student.request('GET', '/admin-only')).status, 403);
  assert.equal((await admin.request('GET', '/admin-only')).status, 200);
});
