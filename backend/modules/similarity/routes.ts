import { Router } from 'express';
import type { Database } from '../../db.ts';
import { requireString } from '../../shared/http.ts';
import { requireRole } from '../auth/middleware.ts';
import { findSimilarTitles } from './service.ts';

/** Routes under /api/similarity. */
export function similarityRoutes(db: Database): Router {
  const router = Router();

  // The live duplicate check while a student types their title.
  router.post('/title', requireRole(), (req, res) => {
    res.json({ matches: findSimilarTitles(db, requireString(req.body, 'title')) });
  });

  return router;
}
