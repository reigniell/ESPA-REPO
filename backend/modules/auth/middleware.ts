import type { Request, RequestHandler } from 'express';
import type { Database } from '../../db.ts';
import { HttpError } from '../../shared/http.ts';
import { findUserBySession } from './service.ts';
import type { Role, User } from './types.ts';

/** Name of the httpOnly cookie that holds the session token. */
export const SESSION_COOKIE = 'espa_session';

declare global {
  namespace Express {
    interface Request {
      /** The logged-in user, set by `authenticate`. */
      user?: User;
    }
  }
}

/** Reads the session token from the request's cookies, if any. */
export function sessionToken(req: Request): string | undefined {
  const pair = req.headers.cookie?.split(';').find((c) => c.trim().startsWith(`${SESSION_COOKIE}=`));
  return pair?.split('=')[1];
}

/** Attaches the logged-in user (if any) to every request as `req.user`. */
export function authenticate(db: Database): RequestHandler {
  return (req, _res, next) => {
    const token = sessionToken(req);
    req.user = (token && findUserBySession(db, token)) || undefined;
    next();
  };
}

/** Allows the request only for logged-in users with one of `roles` (any role if none given). */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) throw new HttpError(401, 'Please log in');
    if (roles.length > 0 && !roles.includes(req.user.role)) throw new HttpError(403, 'You do not have access to this');
    next();
  };
}

/** Returns the logged-in user; only call after `requireRole`. */
export function currentUser(req: Request): User {
  if (!req.user) throw new HttpError(401, 'Please log in');
  return req.user;
}
