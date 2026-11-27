import { Router, type Request } from 'express';
import type { Database } from '../../db.ts';
import { HttpError, requireInteger } from '../../shared/http.ts';
import { currentUser, requireRole } from '../auth/middleware.ts';
import type { EvaluationDeps } from '../evaluation/service.ts';
import { VERDICT_BANDS, type Verdict } from '../evaluation/types.ts';
import {
  addReview, cancelEvaluation, createProposal, evaluateProposal, evaluatingSeconds, getProposal, listEvaluations, listFaculty, listProposals, listReviews, parseSections,
  setReviewers, updateProposal,
} from './service.ts';

const VERDICTS: readonly string[] = VERDICT_BANDS.map((b) => b.verdict);
const MAX_COMMENTS_LENGTH = 10_000;

function proposalId(req: Request): number {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Proposal not found');
  return id;
}

/** Reads a review's score, verdict and comments (optional) from a request body. */
function parseReview(body: Record<string, unknown>): { finalScore: number; verdict: Verdict; comments: string } {
  const finalScore = requireInteger(body, 'finalScore', 0, 100);
  if (typeof body.verdict !== 'string' || !VERDICTS.includes(body.verdict)) {
    throw new HttpError(400, `"verdict" must be one of: ${VERDICTS.join(', ')}`);
  }
  const comments = body.comments ?? '';
  if (typeof comments !== 'string' || comments.length > MAX_COMMENTS_LENGTH) {
    throw new HttpError(400, `"comments" must be text of at most ${MAX_COMMENTS_LENGTH} characters`);
  }
  return { finalScore, verdict: body.verdict as Verdict, comments: comments.trim() };
}

/** Routes under /api/proposals. */
export function proposalRoutes(db: Database, ai: Omit<EvaluationDeps, 'db'>): Router {
  const router = Router();

  router.get('/', requireRole(), (req, res) => {
    res.json({ proposals: listProposals(db, currentUser(req)) });
  });

  router.post('/', requireRole('student'), (req, res) => {
    const proposal = createProposal(db, currentUser(req), parseSections(req.body.sections));
    res.status(201).json({ proposal });
  });

  // Before /:id, which would read "faculty" as an id.
  router.get('/faculty', requireRole('student'), (_req, res) => {
    res.json({ faculty: listFaculty(db) });
  });

  router.get('/:id', requireRole(), (req, res) => {
    const user = currentUser(req);
    const id = proposalId(req);
    res.json({
      proposal: getProposal(db, user, id), evaluations: listEvaluations(db, user, id), reviews: listReviews(db, user, id), evaluatingSeconds: evaluatingSeconds(db, id),
    });
  });

  router.put('/:id', requireRole('student'), (req, res) => {
    const proposal = updateProposal(db, currentUser(req), proposalId(req), parseSections(req.body.sections));
    res.json({ proposal });
  });

  router.put('/:id/reviewers', requireRole('student'), (req, res) => {
    const ids: unknown = req.body?.facultyIds;
    if (!Array.isArray(ids) || !ids.every((v) => Number.isInteger(v))) throw new HttpError(400, '"facultyIds" must be a list of user ids');
    res.json({ proposal: setReviewers(db, currentUser(req), proposalId(req), ids as number[]) });
  });

  // Can take minutes on a CPU. The evaluation is saved even if the browser disconnects first.
  router.post('/:id/evaluate', requireRole('student'), async (req, res) => {
    const evaluation = await evaluateProposal(db, ai, currentUser(req), proposalId(req));
    res.status(201).json({ evaluation });
  });

  router.delete('/:id/evaluate', requireRole('student'), (req, res) => {
    cancelEvaluation(db, currentUser(req), proposalId(req));
    res.status(204).end();
  });

  router.post('/:id/reviews', requireRole('faculty'), (req, res) => {
    const review = addReview(db, currentUser(req), proposalId(req), parseReview(req.body ?? {}));
    res.status(201).json({ review });
  });

  return router;
}
