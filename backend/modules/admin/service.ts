import type { Database } from '../../db.ts';
import { countUsersByRole } from '../auth/service.ts';
import { proposalStats } from '../proposals/service.ts';
import { countResearch } from '../similarity/service.ts';
import type { Overview } from './types.ts';

/** The admin overview: totals gathered from the modules that own each table. */
export function getOverview(db: Database): Overview {
  return { users: countUsersByRole(db), ...proposalStats(db), ...countResearch(db) };
}
