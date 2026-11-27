import { Router } from 'express';
import type { Database } from '../../db.ts';
import { currentUser, requireRole } from '../auth/middleware.ts';
import { listNotifications, markAllRead } from './service.ts';

/** Routes under /api/notifications. Each user sees only their own. */
export function notificationRoutes(db: Database): Router {
  const router = Router();

  router.get('/', requireRole(), (req, res) => {
    res.json(listNotifications(db, currentUser(req)));
  });

  router.post('/read', requireRole(), (req, res) => {
    markAllRead(db, currentUser(req));
    res.json(listNotifications(db, currentUser(req)));
  });

  return router;
}
