import type { Role } from '../../../../backend/modules/auth/types.ts';

/** Where each role lands after logging in. */
export const HOME_PATH: Record<Role, string> = {
  student: '/student',
  faculty: '/faculty',
  admin: '/admin',
};
