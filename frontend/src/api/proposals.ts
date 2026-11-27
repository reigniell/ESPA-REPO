import type { ConceptPaper, Verdict } from '../../../backend/modules/evaluation/types.ts';
import type { Reviewer, Proposal, ProposalSummary, Review, StoredEvaluation } from '../../../backend/modules/proposals/types.ts';
import { api } from './client.ts';

/** The proposals the logged-in user may see: a student's own, those assigned to a faculty member, or everyone's for admins. */
export async function listProposals(): Promise<ProposalSummary[]> {
  return (await api<{ proposals: ProposalSummary[] }>('GET', '/proposals')).proposals;
}

/**
 * One proposal with its full concept paper, its ESPA evaluations and its faculty reviews (both newest first),
 * and how many seconds ESPA's running evaluation of it has taken so far (null if none is running).
 */
export async function getProposal(id: number): Promise<{ proposal: Proposal; evaluations: StoredEvaluation[]; reviews: Review[]; evaluatingSeconds: number | null }> {
  return api('GET', `/proposals/${id}`);
}

/** Runs ESPA's evaluation on the proposal's saved paper. Can take a few minutes. */
export async function evaluateProposal(id: number): Promise<StoredEvaluation> {
  return (await api<{ evaluation: StoredEvaluation }>('POST', `/proposals/${id}/evaluate`)).evaluation;
}

/** Stops the proposal's running evaluation; nothing is saved. */
export async function cancelEvaluation(id: number): Promise<void> {
  await api('DELETE', `/proposals/${id}/evaluate`);
}

/** Creates a proposal from a concept paper. */
export async function createProposal(sections: ConceptPaper): Promise<Proposal> {
  return (await api<{ proposal: Proposal }>('POST', '/proposals', { sections })).proposal;
}

/** Saves a proposal's concept paper. */
export async function updateProposal(id: number, sections: ConceptPaper): Promise<Proposal> {
  return (await api<{ proposal: Proposal }>('PUT', `/proposals/${id}`, { sections })).proposal;
}

/** Every faculty account a student can ask to review their proposal. */
export async function listFaculty(): Promise<Reviewer[]> {
  return (await api<{ faculty: Reviewer[] }>('GET', '/proposals/faculty')).faculty;
}

/** Replaces the reviewers assigned to a proposal. */
export async function setReviewers(id: number, facultyIds: number[]): Promise<Proposal> {
  return (await api<{ proposal: Proposal }>('PUT', `/proposals/${id}/reviewers`, { facultyIds })).proposal;
}

/** Records the logged-in faculty member's review of a proposal. */
export async function addReview(id: number, review: { finalScore: number; verdict: Verdict; comments: string }): Promise<Review> {
  return (await api<{ review: Review }>('POST', `/proposals/${id}/reviews`, review)).review;
}
