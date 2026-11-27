import { Router, type Response } from 'express';
import type { Database } from '../../db.ts';
import { requirePassword, requireString } from '../../shared/http.ts';
import { currentUser, requireRole, SESSION_COOKIE, sessionToken } from './middleware.ts';
import { changeOwnPassword, login, logout, registerStudent, renameSelf, SESSION_DAYS } from './service.ts';
import type { Program } from './types.ts';

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

/** Routes under /api/auth: register, login, logout, me (read, rename yourself, change your password). */
export function authRoutes(db: Database): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const email = requireString(req.body, 'email');
    const password = requirePassword(req.body);
    registerStudent(db, { name: requireString(req.body, 'name'), email, password, program: requireString(req.body, 'program') as Program });
    const session = await login(db, email, password);
    setSessionCookie(res, session.token);
    res.status(201).json({ user: session.user });
  });

  router.post('/login', async (req, res) => {
    const session = await login(db, requireString(req.body, 'email'), requirePassword(req.body));
    setSessionCookie(res, session.token);
    res.json({ user: session.user });
  });

  router.post('/logout', (req, res) => {
    const token = sessionToken(req);
    if (token) logout(db, token);
    res.clearCookie(SESSION_COOKIE).status(204).end();
  });

  router.get('/me', requireRole(), (req, res) => {
    res.json({ user: currentUser(req) });
  });

  // Only the name: email, role and program stay with admins (/api/users).
  router.put('/me', requireRole(), (req, res) => {
    res.json({ user: renameSelf(db, currentUser(req), requireString(req.body, 'name')) });
  });

  router.put('/me/password', requireRole(), async (req, res) => {
    // requireRole() has found a user, so the request has a session token.
    await changeOwnPassword(db, currentUser(req), sessionToken(req)!, requirePassword(req.body, 'currentPassword'), requirePassword(req.body, 'newPassword'));
    res.status(204).end();
  });

  return router;
}
