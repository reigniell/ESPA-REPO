import type { Program } from '../auth/types.ts';
import type { Outlook } from '../evaluation/calibration.ts';
import type { ConceptPaper, EvaluationResult, Verdict } from '../evaluation/types.ts';

/** A faculty member as a student picks them to review their proposal. */
export type Reviewer = { id: number; name: string };

/** A proposal as shown in lists: no section text. */
export type ProposalSummary = {
  id: number;
  studentId: number;
  studentName: string;
  program: Program;
  title: string;
  createdAt: string;
  updatedAt: string;
  /** The most recent ESPA evaluation's calibrated score, verdict and outlook (SPEC "Calibrated score"), or null if never evaluated. */
  latestScore: number | null;
  latestVerdict: Verdict | null;
  latestOutlook: Outlook | null;
  /** How many faculty reviews it has, and the most recent one, or null if no faculty member has reviewed it. */
  reviewCount: number;
  latestReview: { facultyName: string; finalScore: number; verdict: Verdict } | null;
  /** The faculty the student asked to review it, by name. */
  reviewers: Reviewer[];
};

/** A proposal with its full concept paper. */
export type Proposal = ProposalSummary & { sections: ConceptPaper };

/**
 * An ESPA evaluation as shown: `finalScore` and `verdict` are calibrated (SPEC "Calibrated score"), with `outlook`;
 * `rawScore` and `rawVerdict` are Qwen's own, as stored in the database.
 */
export type StoredEvaluation = EvaluationResult & {
  outlook: Outlook;
  /** The calibration's chance that the panel passes the paper, 0–100; shown only behind the raw-score toggle. */
  passChance: number;
  rawScore: number;
  rawVerdict: Verdict;
  id: number;
  proposalId: number;
  /** The concept paper exactly as it was when evaluated. */
  sections: ConceptPaper;
  createdAt: string;
};

/** A faculty member's own rating of a proposal, in the same shape as the panel's Rating Sheet. */
export type Review = {
  id: number;
  proposalId: number;
  facultyId: number;
  facultyName: string;
  finalScore: number;
  verdict: Verdict;
  comments: string;
  createdAt: string;
};
