/** What a user is allowed to do in ESPA. */
export type Role = 'student' | 'faculty' | 'admin';

/** The CCS programs ESPA serves. */
export type Program = 'BSIT' | 'BSCS' | 'MIT';

/** Every program, in display order. */
export const PROGRAMS: readonly Program[] = ['BSIT', 'BSCS', 'MIT'];
/** Every role, in display order. */
export const ROLES: readonly Role[] = ['student', 'faculty', 'admin'];

/** A user as the rest of the app sees it: never includes the password hash. */
export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  /** Set for students; null for faculty and admins. */
  program: Program | null;
  createdAt: string;
};
