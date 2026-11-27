import type { SimilarTitle } from '../similarity/types.ts';

/**
 * The boxes of the LSPU CCS concept paper form, in form order. `label` is the box's heading on the form, shown
 * to students and given to the model; `key` is the rated-papers dataset's column name (decided 2026-10-20).
 */
export const SECTIONS = [
  { key: 'title', label: 'Project Title' },
  { key: 'topic', label: 'Topic' },
  { key: 'technical_description', label: 'Technical Description' },
  { key: 'problem', label: 'Statement of the Problem' },
  { key: 'objectives', label: 'General and Specific Objectives' },
  { key: 'related_work', label: 'How did others solve the problem?' },
  { key: 'proposed_solution', label: 'How do you intend to solve the problem?' },
  { key: 'beneficiaries', label: 'Target users / Beneficiaries' },
  { key: 'significance', label: 'Significance of study' },
  { key: 'references', label: 'References' },
] as const;

/** Longest Project Title, in characters; the editor's title box stops here too. The longest real title is 203. */
export const MAX_TITLE_LENGTH = 255;

/** One section's key, e.g. "related_work". */
export type SectionKey = (typeof SECTIONS)[number]['key'];

/** A concept paper's text, one entry per section (empty string when not written yet). */
export type ConceptPaper = Record<SectionKey, string>;

/** The panel's decision on a Title Proposal. */
export type Verdict = 'Approved' | 'Approved with Revisions' | 'Disapproved';

/** The verdict bands from the Rating Sheet, highest first. The sheet says "below 70"; ESPA uses below 75 (decided 2026-10-19). */
export const VERDICT_BANDS: readonly { verdict: Verdict; minScore: number; meaning: string }[] = [
  {
    verdict: 'Approved',
    minScore: 86,
    meaning: 'Minor revisions are necessary, but they do not have to be presented to and checked by all panelists.',
  },
  {
    verdict: 'Approved with Revisions',
    minScore: 75,
    meaning: 'Major revisions shall be incorporated in the final copy of the revised Project Proposal summary and must be checked by the panelists.',
  },
  {
    verdict: 'Disapproved',
    minScore: 0,
    meaning: 'The proponents failed to propose a researchable or scholarly Thesis/Capstone Project.',
  },
];

/** How serious a weakness is. */
export type Severity = 'minor' | 'major' | 'critical';

/** A strength or weakness, backed by a quote from the paper. */
export type Finding = {
  point: string;
  /** The model's quote from the paper. */
  evidence: string;
  /** Whether the quote actually appears in the paper; unverified quotes must not be shown as real. */
  evidenceFound: boolean;
};

/** A weakness, with how much it should cost the paper. */
export type Weakness = Finding & { severity: Severity };

/** What the model returns for one concept paper, after checking. */
export type ModelEvaluation = {
  score: number;
  strengths: Finding[];
  weaknesses: Weakness[];
  improvementPlan: string[];
};

/** Something the student and panel should know about besides the score. */
export type Warning =
  | ({ kind: 'similar-title' } & SimilarTitle)
  | { kind: 'research-overlap'; code: string; title: string; year: number | null; severity: 'low' | 'medium' | 'high'; reason: string }
  | { kind: 'research-check-unavailable'; reason: string };

/**
 * A rated paper shown to the model as an example of how the panel scores (few-shot; SPEC version V1).
 * Condensed to the parts that fit the context window.
 */
export type RatedExample = {
  title: string;
  problem: string;
  objectives: string;
  /** e.g. "average score 95.5 from 6 panelists (Approved)" or "Disapproved (the Rating Sheet records no score)". */
  outcome: string;
  /** The panel's written comments, or "" if none. */
  comments: string;
};

/** ESPA's full evaluation of a concept paper. */
export type EvaluationResult = {
  finalScore: number;
  /** The score the model wrote, when `finalScore` is probability-weighted (evaluation script's V2 only). */
  writtenScore?: number;
  verdict: Verdict;
  strengths: Finding[];
  weaknesses: Weakness[];
  improvementPlan: string[];
  warnings: Warning[];
  /** The model that produced it, e.g. "qwen3.5:9b". */
  model: string;
};
