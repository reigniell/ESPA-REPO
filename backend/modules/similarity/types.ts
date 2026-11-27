import type { Program } from '../auth/types.ts';

/** A past CCS study (a thesis or other department research), the record both duplicate checks compare against. */
export type PastResearch = {
  /** The library catalog number or another unique code. Duplicate tests refer to records by it. */
  code: string;
  title: string;
  /** Empty when only the title is known; the duplicate-idea check then sees the title alone. */
  abstract: string;
  program: Program;
  year: number | null;
};

/** A past study whose title resembles the proposal's. */
export type SimilarTitle = Pick<PastResearch, 'code' | 'title' | 'program' | 'year'> & {
  /** Jaccard similarity of the titles as a whole percentage (0-100). */
  similarityPercent: number;
};

/** A past study sent to the LLM for the duplicate-idea check, because its title and abstract share words with the proposal. */
export type RelatedResearch = PastResearch & { similarityPercent: number };
