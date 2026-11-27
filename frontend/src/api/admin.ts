import type { ImportResult, Overview } from '../../../backend/modules/admin/types.ts';
import type { Program, Role, User } from '../../../backend/modules/auth/types.ts';
import type { PastResearch } from '../../../backend/modules/similarity/types.ts';
import { api } from './client.ts';

/** The fields an admin sets on an account. `password` is required to create one; left empty on edit, it stays the same. */
export type AccountInput = { name: string; email: string; role: Role; program: Program | null; password: string };

/** Every account (admins only). */
export async function listUsers(): Promise<User[]> {
  return (await api<{ users: User[] }>('GET', '/users')).users;
}

/** Creates an account of any role. */
export async function createUser(input: AccountInput): Promise<User> {
  return (await api<{ user: User }>('POST', '/users', input)).user;
}

/** Edits an account; a non-empty password replaces the old one and logs the user out. */
export async function updateUser(id: number, input: AccountInput): Promise<User> {
  return (await api<{ user: User }>('PUT', `/users/${id}`, input)).user;
}

/** Deletes an account with its proposals, evaluations and reviews. */
export async function deleteUser(id: number): Promise<void> {
  await api('DELETE', `/users/${id}`);
}

/** Totals for the admin overview. */
export async function getOverview(): Promise<Overview> {
  return (await api<{ overview: Overview }>('GET', '/admin/overview')).overview;
}

/** Every past CCS study, newest first. */
export async function listResearch(): Promise<PastResearch[]> {
  return (await api<{ research: PastResearch[] }>('GET', '/research')).research;
}

/** Imports the text of a past-research CSV. `replace` deletes the existing records first. */
export async function importResearch(csv: string, replace: boolean): Promise<ImportResult> {
  return api('POST', '/research/import', { csv, replace });
}
