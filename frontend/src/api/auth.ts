import type { Program, User } from '../../../backend/modules/auth/types.ts';
import { api } from './client.ts';

/** The logged-in user, or null if nobody is logged in. */
export async function fetchCurrentUser(): Promise<User | null> {
  try {
    return (await api<{ user: User }>('GET', '/auth/me')).user;
  } catch {
    return null;
  }
}

/** Logs in and returns the user. Throws `ApiError` with a readable message on failure. */
export async function login(email: string, password: string): Promise<User> {
  return (await api<{ user: User }>('POST', '/auth/login', { email, password })).user;
}

/** Creates a student account, logs in, and returns the user. */
export async function register(input: { name: string; email: string; password: string; program: Program }): Promise<User> {
  return (await api<{ user: User }>('POST', '/auth/register', input)).user;
}

/** Ends the session. */
export async function logout(): Promise<void> {
  await api('POST', '/auth/logout');
}

/** Changes the logged-in user's own name and returns the updated user. */
export async function rename(name: string): Promise<User> {
  return (await api<{ user: User }>('PUT', '/auth/me', { name })).user;
}

/** Changes the logged-in user's own password. Other sessions end; this one stays logged in. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api('PUT', '/auth/me/password', { currentPassword, newPassword });
}
