import type { Database } from '../../db.ts';
import { HttpError } from '../../shared/http.ts';
import type { User } from '../auth/types.ts';
import { calibrate } from '../evaluation/calibration.ts';
import { evaluateConceptPaper, type EvaluationDeps } from '../evaluation/service.ts';
import { notify } from '../notifications/service.ts';
import { MAX_TITLE_LENGTH, SECTIONS, VERDICT_BANDS, type ConceptPaper, type SectionKey, type Verdict } from '../evaluation/types.ts';
import type { Reviewer, Proposal, ProposalSummary, Review, StoredEvaluation } from './types.ts';

/** Longest text accepted for one section (a long RRL is ~15,000 characters). */
export const MAX_SECTION_LENGTH = 30_000;
const UNTITLED = 'Untitled proposal';
const SECTION_KEYS = new Set<string>(SECTIONS.map((s) => s.key));

type ProposalRow = {
  id: number; student_id: number; student_name: string; program: Proposal['program'];
  title: string; sections: string; created_at: string; updated_at: string;
  latest_score: number | null; reviewers: string;
  review_count: number; latest_review: string | null;
};

type EvaluationRow = {
  id: number; proposal_id: number; sections: string; final_score: number; verdict: StoredEvaluation['verdict'];
  feedback: string; warnings: string; model: string; created_at: string;
};

type ReviewRow = {
  id: number; proposal_id: number; faculty_id: number; faculty_name: string;
  final_score: number; verdict: Verdict; comments: string; created_at: string;
};

const SELECT_REVIEW = 'SELECT reviews.*, users.name AS faculty_name FROM reviews JOIN users ON users.id = reviews.faculty_id';

const LATEST_EVALUATION = 'SELECT {column} FROM evaluations WHERE proposal_id = proposals.id ORDER BY id DESC LIMIT 1';

const SELECT_PROPOSAL = `
  SELECT proposals.*, users.name AS student_name,
    (${LATEST_EVALUATION.replace('{column}', 'final_score')}) AS latest_score,
    (SELECT json_group_array(json_object('id', u.id, 'name', u.name)) FROM
      (SELECT faculty.id, faculty.name FROM assigned_reviewers JOIN users AS faculty ON faculty.id = assigned_reviewers.faculty_id
       WHERE assigned_reviewers.proposal_id = proposals.id ORDER BY faculty.name) AS u) AS reviewers,
    (SELECT COUNT(*) FROM reviews WHERE reviews.proposal_id = proposals.id) AS review_count,
    (SELECT json_object('facultyName', faculty.name, 'finalScore', reviews.final_score, 'verdict', reviews.verdict)
     FROM reviews JOIN users AS faculty ON faculty.id = reviews.faculty_id
     WHERE reviews.proposal_id = proposals.id ORDER BY reviews.id DESC LIMIT 1) AS latest_review
  FROM proposals JOIN users ON users.id = proposals.student_id`;

function toSummary(row: ProposalRow): ProposalSummary {
  return {
    id: row.id, studentId: row.student_id, studentName: row.student_name, program: row.program,
    title: row.title, createdAt: row.created_at, updatedAt: row.updated_at,
    ...latestShown(row.latest_score), reviewers: JSON.parse(row.reviewers),
    reviewCount: row.review_count, latestReview: row.latest_review ? JSON.parse(row.latest_review) : null,
  };
}

/** A summary's latest score, verdict and outlook, calibrated from the stored raw score. */
function latestShown(rawScore: number | null): Pick<ProposalSummary, 'latestScore' | 'latestVerdict' | 'latestOutlook'> {
  if (rawScore === null) return { latestScore: null, latestVerdict: null, latestOutlook: null };
  const { score, verdict, outlook } = calibrate(rawScore);
  return { latestScore: score, latestVerdict: verdict, latestOutlook: outlook };
}

/** The database keeps Qwen's raw score and verdict; users see them calibrated (SPEC "Calibrated score"). */
function toEvaluation(row: EvaluationRow): StoredEvaluation {
  const feedback = JSON.parse(row.feedback);
  const shown = calibrate(row.final_score);
  return {
    id: row.id, proposalId: row.proposal_id, sections: JSON.parse(row.sections),
    finalScore: shown.score, verdict: shown.verdict, outlook: shown.outlook, passChance: shown.passChance, rawScore: row.final_score, rawVerdict: row.verdict,
    strengths: feedback.strengths, weaknesses: feedback.weaknesses, improvementPlan: feedback.improvementPlan,
    warnings: JSON.parse(row.warnings), model: row.model, createdAt: row.created_at,
  };
}

/**
 * Checks a request's `sections` object and fills in missing sections with "".
 * Rejects unknown section names, non-text values and over-long text.
 */
export function parseSections(input: unknown): ConceptPaper {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new HttpError(400, '"sections" must be an object of section texts');
  }
  const paper = Object.fromEntries(SECTIONS.map((s) => [s.key, ''])) as ConceptPaper;
  for (const [key, value] of Object.entries(input)) {
    if (!SECTION_KEYS.has(key)) throw new HttpError(400, `Unknown section "${key}"`);
    if (typeof value !== 'string') throw new HttpError(400, `Section "${key}" must be text`);
    if (value.length > MAX_SECTION_LENGTH) {
      throw new HttpError(400, `Section "${key}" is longer than ${MAX_SECTION_LENGTH} characters`);
    }
    if (key === 'title' && value.length > MAX_TITLE_LENGTH) {
      throw new HttpError(400, `"Project Title" is longer than ${MAX_TITLE_LENGTH} characters`);
    }
    paper[key as SectionKey] = value;
  }
  return paper;
}

function titleOf(paper: ConceptPaper): string {
  return paper.title.trim() || UNTITLED;
}

/** Creates a proposal for a student; its program is the student's program. */
export function createProposal(db: Database, student: User, paper: ConceptPaper): Proposal {
  const { id } = db
    .prepare('INSERT INTO proposals (student_id, program, title, sections) VALUES (?, ?, ?, ?) RETURNING id')
    .get(student.id, student.program, titleOf(paper), JSON.stringify(paper)) as { id: number };
  return getProposal(db, student, id);
}

/** Whether a faculty member is one of the reviewers the student assigned to the proposal. */
function isAssigned(db: Database, facultyId: number, proposalId: number): boolean {
  return db.prepare('SELECT 1 FROM assigned_reviewers WHERE proposal_id = ? AND faculty_id = ?').get(proposalId, facultyId) !== undefined;
}

/**
 * Returns a proposal if `user` may see it: its owner, a faculty member it's assigned to, or an admin.
 * Anyone else gets 404, so they can't tell which ids exist.
 */
export function getProposal(db: Database, user: User, id: number): Proposal {
  const row = db.prepare(`${SELECT_PROPOSAL} WHERE proposals.id = ?`).get(id) as ProposalRow | undefined;
  if (!row || (user.role === 'student' && row.student_id !== user.id) || (user.role === 'faculty' && !isAssigned(db, user.id, id))) {
    throw new HttpError(404, 'Proposal not found');
  }
  return { ...toSummary(row), sections: JSON.parse(row.sections) };
}

/** Replaces a proposal's concept paper. Only its owner may do this. */
export function updateProposal(db: Database, student: User, id: number, paper: ConceptPaper): Proposal {
  getProposal(db, student, id);
  db.prepare("UPDATE proposals SET title = ?, sections = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(titleOf(paper), JSON.stringify(paper), id);
  return getProposal(db, student, id);
}

/** Lists proposals, most recently updated first: a student's own, those assigned to a faculty member, or everyone's for admins. */
export function listProposals(db: Database, user: User): ProposalSummary[] {
  const order = 'ORDER BY proposals.updated_at DESC, proposals.id DESC';
  const rows = user.role === 'student'
    ? db.prepare(`${SELECT_PROPOSAL} WHERE proposals.student_id = ? ${order}`).all(user.id)
    : user.role === 'faculty'
      ? db.prepare(`${SELECT_PROPOSAL} WHERE proposals.id IN (SELECT proposal_id FROM assigned_reviewers WHERE faculty_id = ?) ${order}`).all(user.id)
      : db.prepare(`${SELECT_PROPOSAL} ${order}`).all();
  return (rows as ProposalRow[]).map(toSummary);
}

/** Every faculty account, by name: the people a student can ask to review their proposal. */
export function listFaculty(db: Database): Reviewer[] {
  return db.prepare("SELECT id, name FROM users WHERE role = 'faculty' ORDER BY name").all() as Reviewer[];
}

/**
 * Replaces the reviewers assigned to a proposal. Only its owner may do this, and every id must be a faculty account.
 * Faculty who weren't assigned before are notified; those removed lose their notifications about it.
 */
export function setReviewers(db: Database, student: User, id: number, facultyIds: number[]): Proposal {
  const proposal = getProposal(db, student, id);
  const faculty = new Set(listFaculty(db).map((f) => f.id));
  const unknown = facultyIds.find((f) => !faculty.has(f));
  if (unknown !== undefined) throw new HttpError(400, `User ${unknown} is not a faculty member`);
  const insert = db.prepare('INSERT OR IGNORE INTO assigned_reviewers (proposal_id, faculty_id) VALUES (?, ?)');
  const before = new Set(proposal.reviewers.map((r) => r.id));
  const after = new Set(facultyIds);
  const forget = db.prepare('DELETE FROM notifications WHERE proposal_id = ? AND user_id = ?');
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM assigned_reviewers WHERE proposal_id = ?').run(id);
    for (const facultyId of before) if (!after.has(facultyId)) forget.run(id, facultyId);
    for (const facultyId of after) {
      insert.run(id, facultyId);
      if (!before.has(facultyId)) notify(db, facultyId, id, `${student.name} asked you to review "${proposal.title}"`);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return getProposal(db, student, id);
}

/** A proposal's ESPA evaluations, newest first. Checks that `user` may see the proposal. */
export function listEvaluations(db: Database, user: User, proposalId: number): StoredEvaluation[] {
  getProposal(db, user, proposalId);
  const rows = db.prepare('SELECT * FROM evaluations WHERE proposal_id = ? ORDER BY id DESC').all(proposalId) as EvaluationRow[];
  return rows.map(toEvaluation);
}

/**
 * The proposals being evaluated right now, per database, so a page opened mid-evaluation can show it and a second
 * request is refused. In memory only: an evaluation cut off by a server restart is simply not saved.
 */
const running = new WeakMap<Database, Map<number, { startedAt: number; controller: AbortController }>>();

function runningIn(db: Database) {
  if (!running.has(db)) running.set(db, new Map());
  return running.get(db)!;
}

/**
 * How many seconds the proposal's running evaluation has taken so far, or null if none is running. Seconds rather
 * than a start time, so a browser whose clock differs from the server's still shows the right elapsed time.
 */
export function evaluatingSeconds(db: Database, proposalId: number): number | null {
  const entry = runningIn(db).get(proposalId);
  return entry ? Math.floor((Date.now() - entry.startedAt) / 1000) : null;
}

/** Stops the proposal's running evaluation (owner only). Nothing is saved; the model stops generating. */
export function cancelEvaluation(db: Database, student: User, proposalId: number): void {
  getProposal(db, student, proposalId);
  const entry = runningIn(db).get(proposalId);
  if (!entry) throw new HttpError(409, 'This paper is not being evaluated.');
  entry.controller.abort();
}

/**
 * Runs ESPA's evaluation on the proposal's current paper and stores the result.
 * Only the owner may request it, one evaluation at a time per proposal. The result is stored even if the student has
 * left the page; `cancelEvaluation` stops it (409, nothing stored).
 */
export async function evaluateProposal(db: Database, deps: Omit<EvaluationDeps, 'db'>, student: User, proposalId: number): Promise<StoredEvaluation> {
  const proposal = getProposal(db, student, proposalId);
  const ids = runningIn(db);
  if (ids.has(proposalId)) throw new HttpError(409, 'This paper is already being evaluated. The result will appear when it finishes.');
  const controller = new AbortController();
  ids.set(proposalId, { startedAt: Date.now(), controller });
  try {
    const result = await evaluateConceptPaper({ ...deps, db, signal: controller.signal }, proposal.sections, proposal.program);
    const row = db
      .prepare('INSERT INTO evaluations (proposal_id, sections, final_score, verdict, feedback, warnings, model) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *')
      .get(
        proposalId,
        JSON.stringify(proposal.sections),
        result.finalScore,
        result.verdict,
        JSON.stringify({ strengths: result.strengths, weaknesses: result.weaknesses, improvementPlan: result.improvementPlan }),
        JSON.stringify(result.warnings),
        result.model,
      ) as EvaluationRow;
    return toEvaluation(row);
  } finally {
    ids.delete(proposalId);
  }
}

function toReview(row: ReviewRow): Review {
  return {
    id: row.id, proposalId: row.proposal_id, facultyId: row.faculty_id, facultyName: row.faculty_name,
    finalScore: row.final_score, verdict: row.verdict, comments: row.comments, createdAt: row.created_at,
  };
}

/** Records a faculty member's score, verdict and comments for a proposal, and notifies the student. */
export function addReview(
  db: Database,
  faculty: User,
  proposalId: number,
  review: { finalScore: number; verdict: Verdict; comments: string },
): Review {
  const proposal = getProposal(db, faculty, proposalId);
  const { id } = db
    .prepare('INSERT INTO reviews (proposal_id, faculty_id, final_score, verdict, comments) VALUES (?, ?, ?, ?, ?) RETURNING id')
    .get(proposalId, faculty.id, review.finalScore, review.verdict, review.comments) as { id: number };
  notify(db, proposal.studentId, proposalId, `${faculty.name} reviewed "${proposal.title}": ${review.finalScore}, ${review.verdict}`);
  return toReview(db.prepare(`${SELECT_REVIEW} WHERE reviews.id = ?`).get(id) as ReviewRow);
}

/** A proposal's faculty reviews, newest first. Checks that `user` may see the proposal. */
export function listReviews(db: Database, user: User, proposalId: number): Review[] {
  getProposal(db, user, proposalId);
  const rows = db.prepare(`${SELECT_REVIEW} WHERE reviews.proposal_id = ? ORDER BY reviews.id DESC`).all(proposalId) as ReviewRow[];
  return rows.map(toReview);
}

/** Totals for the admin overview. `latestVerdicts` counts each proposal once, by its most recent ESPA evaluation's calibrated verdict. */
export function proposalStats(db: Database): {
  proposals: number; evaluations: number; reviews: number; latestVerdicts: Record<Verdict | 'Not evaluated', number>;
} {
  const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
  const latestVerdicts = Object.fromEntries([...VERDICT_BANDS.map((b) => [b.verdict, 0]), ['Not evaluated', 0]]) as Record<Verdict | 'Not evaluated', number>;
  const rows = db.prepare(`SELECT (${LATEST_EVALUATION.replace('{column}', 'final_score')}) AS score FROM proposals`).all() as { score: number | null }[];
  for (const { score } of rows) latestVerdicts[score === null ? 'Not evaluated' : calibrate(score).verdict] += 1;
  return { proposals: count('proposals'), evaluations: count('evaluations'), reviews: count('reviews'), latestVerdicts };
}
