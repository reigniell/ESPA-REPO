import { Router, type Request } from 'express';
import type { Database } from '../../db.ts';
import { HttpError, requirePassword, requireString } from '../../shared/http.ts';
import { currentUser, requireRole } from '../auth/middleware.ts';
import { createUser, deleteUser, listUsers, updateUser } from '../auth/service.ts';
import { importResearch, listResearch, parseResearchCsv } from '../similarity/service.ts';
import { getOverview } from './service.ts';
import type { Program, Role } from '../auth/types.ts';

function userId(req: Request): number {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'User not found');
  return id;
}

/** The account fields shared by create and edit. `program` is only required for students (checked by auth). */
function accountFields(body: unknown) {
  const program = (body as { program?: unknown } | undefined)?.program;
  return {
    name: requireString(body, 'name'),
    email: requireString(body, 'email'),
    role: requireString(body, 'role') as Role,
    program: (typeof program === 'string' && program !== '' ? program : null) as Program | null,
  };
}

/**
 * Admin-only routes, mounted at /api: /users, /research and /admin/overview.
 * Each route checks the role itself (not `router.use`), so other /api paths pass through untouched.
 */
export function adminRoutes(db: Database): Router {
  const router = Router();
  const admin = requireRole('admin');

  router.get('/admin/overview', admin, (_req, res) => {
    res.json({ overview: getOverview(db) });
  });

  router.get('/users', admin, (_req, res) => {
    res.json({ users: listUsers(db) });
  });

  router.post('/users', admin, (req, res) => {
    const user = createUser(db, { ...accountFields(req.body), password: requirePassword(req.body) });
    res.status(201).json({ user });
  });

  // Leave out "password" to keep the current one.
  router.put('/users/:id', admin, (req, res) => {
    const password = req.body?.password === undefined || req.body.password === '' ? undefined : requirePassword(req.body);
    const user = updateUser(db, currentUser(req), userId(req), { ...accountFields(req.body), password });
    res.json({ user });
  });

  router.delete('/users/:id', admin, (req, res) => {
    deleteUser(db, currentUser(req), userId(req));
    res.status(204).end();
  });

  router.get('/research', admin, (_req, res) => {
    res.json({ research: listResearch(db) });
  });

  // Takes { csv, replace? }: the text of a CSV in the past-research template's format; replace deletes what's there first.
  router.post('/research/import', admin, (req, res) => {
    res.json(importResearch(db, parseResearchCsv(req.body?.csv), { replace: req.body?.replace === true }));
  });

  return router;
}
