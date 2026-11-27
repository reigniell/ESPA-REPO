import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Database } from '../../db.ts';
import { HttpError } from '../../shared/http.ts';
import { PROGRAMS, ROLES, type Program, type Role, type User } from './types.ts';

/** Shortest password accepted for any account. */
export const MIN_PASSWORD_LENGTH = 8;
/** How long a login lasts before the user has to log in again. */
export const SESSION_DAYS = 7;
const KEY_LENGTH = 64;
// Same message for unknown email and wrong password, so attackers can't probe which emails exist.
const LOGIN_FAILED = 'Email or password is incorrect';
/** Failed logins allowed for one email before it is locked, and for how long. */
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;
const scryptAsync = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;

type UserRow = {
  id: number; name: string; email: string; password_hash: string;
  role: Role; program: Program | null; created_at: string;
};

function toUser(row: UserRow): User {
  return { id: row.id, name: row.name, email: row.email, role: row.role, program: row.program, createdAt: row.created_at };
}

/** Hashes a password with a random salt; the result is safe to store. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

/**
 * Checks a password against a stored hash in constant time. Asynchronous, so a burst of login attempts doesn't
 * freeze the server for everyone else while each hash is computed.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  if (expected.length !== KEY_LENGTH) return false;
  return timingSafeEqual(await scryptAsync(password, salt, KEY_LENGTH), expected);
}

/** The fields needed to create any account. */
export type NewUser = { name: string; email: string; password: string; role: Role; program: Program | null };

function checkPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
}

/**
 * Validates an account's details and returns them cleaned up: lowercased email, and a program only for students.
 * `existingId` is the account being edited, so it may keep its own email.
 */
function checkAccount(db: Database, input: Omit<NewUser, 'password'>, existingId?: number) {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
  if (!ROLES.includes(input.role)) throw new HttpError(400, `Role must be one of ${ROLES.join(', ')}`);
  if (input.role === 'student' && !PROGRAMS.includes(input.program as Program)) {
    throw new HttpError(400, `Program must be one of ${PROGRAMS.join(', ')}`);
  }
  const taken = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  if (taken && taken.id !== existingId) throw new HttpError(409, 'An account with this email already exists');
  return { name: input.name.trim(), email, role: input.role, program: input.role === 'student' ? input.program : null };
}

/** Creates an account of any role. Validates the email, password length and program. */
export function createUser(db: Database, input: NewUser): User {
  checkPassword(input.password);
  const account = checkAccount(db, input);
  const row = db
    .prepare('INSERT INTO users (name, email, password_hash, role, program) VALUES (?, ?, ?, ?, ?) RETURNING *')
    .get(account.name, account.email, hashPassword(input.password), account.role, account.program);
  return toUser(row as UserRow);
}

/** Every account, grouped by role, then by name. */
export function listUsers(db: Database): User[] {
  return (db.prepare('SELECT * FROM users ORDER BY role, name').all() as UserRow[]).map(toUser);
}

function getUser(db: Database, id: number): UserRow {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  if (!row) throw new HttpError(404, 'User not found');
  return row;
}

/**
 * An admin edits an account. A new `password` (optional) replaces the old one and logs the user out everywhere.
 * Admins can't change their own role, so there is always at least one admin.
 */
export function updateUser(db: Database, admin: User, id: number, input: Omit<NewUser, 'password'> & { password?: string }): User {
  getUser(db, id);
  if (id === admin.id && input.role !== admin.role) throw new HttpError(400, "You can't change your own role");
  if (input.password !== undefined) checkPassword(input.password);
  const account = checkAccount(db, input, id);

  db.prepare('UPDATE users SET name = ?, email = ?, role = ?, program = ? WHERE id = ?')
    .run(account.name, account.email, account.role, account.program, id);
  if (input.password !== undefined) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(input.password), id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }
  return toUser(getUser(db, id));
}

/** A user changes their own name; nothing else about the account. `name` is already trimmed and non-empty. */
export function renameSelf(db: Database, user: User, name: string): User {
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, user.id);
  return toUser(getUser(db, user.id));
}

/**
 * A user changes their own password after proving they know the current one. The session `token` they're using stays
 * logged in; every other session of theirs ends, as with an admin reset. Wrong current passwords count towards the
 * login lockout, so someone at a computer left logged in can't guess the password by trying many.
 */
export async function changeOwnPassword(db: Database, user: User, token: string, currentPassword: string, newPassword: string): Promise<void> {
  refuseIfLocked(db, user.email);
  if (!(await verifyPassword(currentPassword, getUser(db, user.id).password_hash))) {
    countFailure(db, user.email);
    throw new HttpError(400, 'Current password is incorrect');
  }
  failuresIn(db).delete(user.email);
  checkPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(user.id, token);
}

/** An admin deletes an account, with its proposals, evaluations and reviews. Admins can't delete themselves. */
export function deleteUser(db: Database, admin: User, id: number): void {
  if (id === admin.id) throw new HttpError(400, "You can't delete your own account");
  getUser(db, id);
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
}

/** Creates a student account (the only kind anyone can create for themselves). */
export function registerStudent(db: Database, input: Omit<NewUser, 'role'>): User {
  return createUser(db, { ...input, role: 'student' });
}

// ponytail: failed-login counts live in memory, per database (so tests don't share them), and reset on restart.
// Enough for one machine on a LAN; a multi-server deployment would keep them in the database.
const failedLogins = new WeakMap<Database, Map<string, { count: number; lockedUntil: number }>>();

function failuresIn(db: Database) {
  if (!failedLogins.has(db)) failedLogins.set(db, new Map());
  return failedLogins.get(db)!;
}

/** Refuses (429) an email with MAX_FAILED_LOGINS wrong passwords in a row, for LOCK_MINUTES. */
function refuseIfLocked(db: Database, email: string): void {
  const record = failuresIn(db).get(email);
  if (record && record.lockedUntil > Date.now()) {
    throw new HttpError(429, `Too many failed attempts. Try again in ${Math.ceil((record.lockedUntil - Date.now()) / 60_000)} minute(s).`);
  }
}

/** Counts a wrong password for an email, locking it at MAX_FAILED_LOGINS. An expired lock starts a fresh count. */
function countFailure(db: Database, email: string): void {
  const record = failuresIn(db).get(email);
  const count = (record && record.lockedUntil === 0 ? record.count : 0) + 1;
  failuresIn(db).set(email, { count, lockedUntil: count >= MAX_FAILED_LOGINS ? Date.now() + LOCK_MINUTES * 60_000 : 0 });
}

/**
 * Checks credentials and starts a session. Returns the session token to put in a cookie.
 * After MAX_FAILED_LOGINS wrong attempts for an email, that email is refused (429) for LOCK_MINUTES, so passwords
 * can't be guessed by trying many. A successful login clears the count. Wrong current passwords when changing a
 * password (`changeOwnPassword`) count too.
 */
export async function login(db: Database, email: string, password: string): Promise<{ token: string; user: User }> {
  const key = email.trim().toLowerCase();
  refuseIfLocked(db, key);

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(key) as UserRow | undefined;
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    countFailure(db, key);
    throw new HttpError(401, LOGIN_FAILED);
  }
  failuresIn(db).delete(key);
  // Expired sessions are never used again; clear them out while we're here.
  db.prepare("DELETE FROM sessions WHERE created_at <= datetime('now', ?)").run(`-${SESSION_DAYS} days`);

  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, row.id);
  return { token, user: toUser(row) };
}

/** Finds the logged-in user for a session token, or null if the token is unknown or expired. */
export function findUserBySession(db: Database, token: string): User | null {
  const row = db
    .prepare(
      `SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token = ? AND sessions.created_at > datetime('now', ?)`,
    )
    .get(token, `-${SESSION_DAYS} days`) as UserRow | undefined;
  return row ? toUser(row) : null;
}

/** Ends a session. */
export function logout(db: Database, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/** How many accounts each role has. */
export function countUsersByRole(db: Database): Record<Role, number> {
  const counts = Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<Role, number>;
  for (const row of db.prepare('SELECT role, COUNT(*) AS n FROM users GROUP BY role').all() as { role: Role; n: number }[]) counts[row.role] = row.n;
  return counts;
}
