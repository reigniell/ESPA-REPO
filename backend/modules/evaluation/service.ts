import type { Database } from '../../db.ts';
import { HttpError } from '../../shared/http.ts';
import type { Program } from '../auth/types.ts';
import { findRelatedResearch, findSimilarTitles } from '../similarity/service.ts';
import type { RelatedResearch, SimilarTitle } from '../similarity/types.ts';
import type { LlmClient, LlmRequest, TokenLogprob } from '../../shared/ollama.ts';
import { EVALUATION_SCHEMA, parseEvaluation } from './parse.ts';
import { buildResearchCheckPrompt, buildScoringPrompt, RESEARCH_CHECK_SCHEMA } from './prompt.ts';
import { checkQuality } from './quality.ts';
import { computeVerdict } from './rubric.ts';
import { weightedScore } from './weighted.ts';
import type { ConceptPaper, EvaluationResult, ModelEvaluation, RatedExample, Warning } from './types.ts';

/** How many related past studies the model compares the proposal against. */
export const RELATED_LIMIT = 3;
/** Each model call is tried this many times before giving up. */
const ATTEMPTS = 2;

/**
 * Variations used by the evaluation script (SPEC "Versions to compare"); the app passes none.
 * `examples`: rated papers for the prompt (V1). `weightScore`: probability-weighted score (V2).
 */
export type EvaluationOptions = { examples?: RatedExample[]; weightScore?: boolean };

/** What `evaluateConceptPaper` needs from the outside world. Aborting `signal` stops the evaluation. */
export type EvaluationDeps = { db: Database; llm: LlmClient; model: string; signal?: AbortSignal };

const CANCELLED = 'The evaluation was cancelled. Nothing was saved.';

/** Calls the model, turning "can't reach Ollama" into a clear 503 and a cancellation into a 409. */
async function ask(llm: LlmClient, request: LlmRequest): Promise<string> {
  try {
    return await llm(request);
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new HttpError(409, CANCELLED);
    console.error('LLM call failed:', e);
    throw new HttpError(503, 'The AI evaluator is not available right now. Check that Ollama is running, then try again.');
  }
}

/** Asks the model until `parse` accepts an answer, up to ATTEMPTS times. Returns null if every answer was unreadable. */
async function askUntilValid<T>(llm: LlmClient, request: LlmRequest, parse: (raw: string) => { ok: true; value: T } | { ok: false; reason: string }): Promise<T | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const result = parse(await ask(llm, request));
    if (result.ok) return result.value;
    console.warn(`Unreadable model answer (attempt ${attempt}/${ATTEMPTS}): ${result.reason}`);
  }
  return null;
}

/** Step 3: the model's judgement of which related past studies the proposal duplicates. */
async function checkPastResearch(llm: LlmClient, paper: ConceptPaper, candidates: RelatedResearch[]): Promise<Warning[]> {
  if (candidates.length === 0) return [];
  const byCode = new Map(candidates.map((c) => [c.code, c]));

  const overlaps = await askUntilValid(llm, { prompt: buildResearchCheckPrompt(paper, candidates), schema: RESEARCH_CHECK_SCHEMA }, (raw) => {
    try {
      const data = JSON.parse(raw);
      return Array.isArray(data.overlaps) ? { ok: true, value: data.overlaps as { code: string; severity: string; reason: string }[] } : { ok: false, reason: 'no overlaps list' };
    } catch {
      return { ok: false, reason: 'not JSON' };
    }
  });
  if (overlaps === null) {
    return [{ kind: 'research-check-unavailable', reason: 'The check against past CCS research could not be completed. The title check above still applies.' }];
  }

  // Keep only studies we actually sent: the model sometimes names codes that don't exist.
  return overlaps
    .filter((o) => byCode.has(o.code) && ['low', 'medium', 'high'].includes(o.severity))
    .map((o) => {
      const study = byCode.get(o.code)!;
      return { kind: 'research-overlap', code: o.code, title: study.title, year: study.year, severity: o.severity as 'low' | 'medium' | 'high', reason: o.reason };
    });
}

/** Steps 2–3: what the duplicate checks found, plus the shortlist the model was shown (for the duplicate test). */
export type DuplicateCheck = { similarTitles: SimilarTitle[]; shortlist: RelatedResearch[]; warnings: Warning[] };

/** Runs the title check and the idea check against past CCS research. Throws 503 if the model is unreachable. */
export async function checkDuplicates(deps: Pick<EvaluationDeps, 'db' | 'llm'>, paper: ConceptPaper): Promise<DuplicateCheck> {
  const similarTitles = findSimilarTitles(deps.db, paper.title);
  // The sections an abstract usually covers: what the study is and why.
  const about = [paper.title, paper.topic, paper.technical_description, paper.problem, paper.objectives].join(' ');
  const shortlist = findRelatedResearch(deps.db, about, RELATED_LIMIT);
  const researchWarnings = await checkPastResearch(deps.llm, paper, shortlist);
  return { similarTitles, shortlist, warnings: [...similarTitles.map((t): Warning => ({ kind: 'similar-title', ...t })), ...researchWarnings] };
}

/**
 * Runs the whole AI pipeline on a concept paper:
 * quality gate → title check → check against past research → holistic scoring → parse (one retry) → verdict.
 * Throws 422 if the paper is too thin, 502 if the model's answer is unreadable twice, 503 if the model is unreachable.
 */
export async function evaluateConceptPaper(deps: EvaluationDeps, paper: ConceptPaper, program: Program, { examples = [], weightScore = false }: EvaluationOptions = {}): Promise<EvaluationResult> {
  const quality = checkQuality(paper);
  if (!quality.ok) throw new HttpError(422, quality.reason);
  // Every model call carries the signal, so cancelling stops whichever call is running.
  const { signal, llm } = deps;
  const ai: EvaluationDeps = signal ? { ...deps, llm: (request) => llm({ ...request, signal }) } : deps;

  const { similarTitles, warnings } = await checkDuplicates(ai, paper);

  let tokens: TokenLogprob[] = [];
  const evaluation = await askUntilValid<ModelEvaluation>(
    ai.llm,
    // Overwritten on each attempt, so after success it holds the accepted answer's tokens.
    { prompt: buildScoringPrompt(paper, program, similarTitles, examples), schema: EVALUATION_SCHEMA, ...(weightScore && { onLogprobs: (t: TokenLogprob[]) => (tokens = t) }) },
    (raw) => {
      const parsed = parseEvaluation(raw, paper);
      return parsed.ok ? { ok: true, value: parsed.evaluation } : parsed;
    },
  );
  if (evaluation === null) {
    throw new HttpError(502, 'The AI evaluator gave an unreadable answer twice. No score was recorded. Please try again.');
  }

  const weighted = weightScore ? weightedScore(tokens) : null;
  const finalScore = weighted ?? evaluation.score;
  return {
    finalScore,
    ...(weightScore && { writtenScore: evaluation.score }),
    verdict: computeVerdict(finalScore),
    strengths: evaluation.strengths,
    weaknesses: evaluation.weaknesses,
    improvementPlan: evaluation.improvementPlan,
    warnings,
    model: deps.model,
  };
}
