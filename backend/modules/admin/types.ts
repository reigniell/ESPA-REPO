import type { Role } from '../auth/types.ts';
import type { Verdict } from '../evaluation/types.ts';

/** The admin overview's totals. */
export type Overview = {
  users: Record<Role, number>;
  proposals: number;
  evaluations: number;
  reviews: number;
  /** Each proposal counted once, by its most recent ESPA evaluation. */
  latestVerdicts: Record<Verdict | 'Not evaluated', number>;
  /** Past CCS studies for the duplicate checks, and how many of them have an abstract. */
  pastResearch: number;
  withAbstract: number;
};

/** The result of importing a dataset file. */
export type ImportResult = { added: number; skipped: number };
