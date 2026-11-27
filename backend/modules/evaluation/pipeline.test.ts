import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../../db.ts';
import type { HttpError } from '../../shared/http.ts';
import { importResearch } from '../similarity/service.ts';
import type { LlmClient, LlmRequest } from '../../shared/ollama.ts';
import { EVALUATION_SCHEMA } from './parse.ts';
import { checkDuplicates, evaluateConceptPaper } from './service.ts';
import type { ConceptPaper } from './types.ts';

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

const PAPER: ConceptPaper = {
  title: 'Fingernail biomarker detection for systemic diseases',
  topic: 'Deep Learning, Image Processing',
  technical_description: 'Most studies focus solely on categorizing nail diseases. ' + words(60),
  problem: 'Systemic diseases appear in fingernails before other symptoms.',
  objectives: 'Develop a probabilistic deep learning model.',
  related_work: '',
  proposed_solution: 'This study will employ a quantitative research approach.',
  beneficiaries: '',
  significance: '',
  references: '',
};

const GOOD_EVALUATION = JSON.stringify({
  weaknesses: [{ severity: 'major', description: 'Narrow gap', quote: 'focus solely on categorizing nail diseases' }],
  strengths: [{ description: 'Clear method', quote: 'employ a quantitative research approach' }],
  improvement_plan: ['Widen the literature review.'],
  score: 80,
});

/** A fake LLM: answers scoring requests from `scoring` and Knowledge Base checks from `kb`, recording every call. */
function fakeLlm(scoring: string[], kb: string[] = []) {
  const calls: LlmRequest[] = [];
  const llm: LlmClient = async (request) => {
    calls.push(request);
    const queue = request.schema === EVALUATION_SCHEMA ? scoring : kb;
    const next = queue.shift();
    if (next === undefined) throw new Error('fake LLM ran out of answers');
    return next;
  };
  return { llm, calls };
}

function deps(llm: LlmClient) {
  return { db: openDatabase(':memory:'), llm, model: 'test-model' };
}

test('a valid answer becomes a full evaluation with the verdict for its score', async () => {
  const { llm } = fakeLlm([GOOD_EVALUATION]);

  const result = await evaluateConceptPaper(deps(llm), PAPER, 'BSCS');

  assert.equal(result.finalScore, 80);
  assert.equal(result.verdict, 'Approved with Revisions');
  assert.equal(result.weaknesses[0].evidenceFound, true);
  assert.deepEqual(result.improvementPlan, ['Widen the literature review.']);
  assert.equal(result.model, 'test-model');
});

test('an unreadable answer is retried once; a valid second answer succeeds', async () => {
  const { llm, calls } = fakeLlm(['not json', GOOD_EVALUATION]);
  const result = await evaluateConceptPaper(deps(llm), PAPER, 'BSCS');
  assert.equal(result.finalScore, 80);
  assert.equal(calls.length, 2);
});

test('two unreadable answers give an error and never a score', async () => {
  const { llm } = fakeLlm(['not json', JSON.stringify({ score: 999 })]);
  await assert.rejects(evaluateConceptPaper(deps(llm), PAPER, 'BSCS'), (e: HttpError) => e.status === 502);
});

test('a paper that fails the quality gate is rejected without calling the model', async () => {
  const { llm, calls } = fakeLlm([GOOD_EVALUATION]);
  const thin = { ...PAPER, technical_description: 'Too short.' };
  await assert.rejects(evaluateConceptPaper(deps(llm), thin, 'BSCS'), (e: HttpError) => e.status === 422 && /words/.test(e.message));
  assert.equal(calls.length, 0);
});

test('an unreachable model gives a 503 that says the AI service is down', async () => {
  const llm: LlmClient = async () => {
    throw new TypeError('fetch failed');
  };
  await assert.rejects(evaluateConceptPaper(deps(llm), PAPER, 'BSCS'), (e: HttpError) => e.status === 503);
});

test('similar past research titles become warnings, and the model is told about them', async () => {
  const { llm, calls } = fakeLlm([GOOD_EVALUATION], [JSON.stringify({ overlaps: [] })]);
  const d = deps(llm);
  importResearch(d.db, [{ code: 'TH1', title: 'Fingernail biomarker detection for systemic diseases', abstract: '', program: 'BSCS', year: 2023 }]);

  const result = await evaluateConceptPaper(d, PAPER, 'BSCS');

  const warning = result.warnings.find((w) => w.kind === 'similar-title');
  assert.ok(warning && warning.kind === 'similar-title' && warning.similarityPercent === 100);
  assert.match(calls.find((c) => c.schema === EVALUATION_SCHEMA)!.prompt, /"Fingernail biomarker detection for systemic diseases" \(BSCS, 2023\), 100% title similarity/);
});

test('without related past research the model is called only once', async () => {
  const { llm, calls } = fakeLlm([GOOD_EVALUATION]);
  await evaluateConceptPaper(deps(llm), PAPER, 'BSCS');
  assert.equal(calls.length, 1);
});

test('overlaps with past research judged by the model become warnings with a severity, and the model sees the abstract', async () => {
  const { llm, calls } = fakeLlm([GOOD_EVALUATION], [JSON.stringify({ overlaps: [{ code: 'CCS-050', severity: 'high', reason: 'Same nail-image classifier.' }] })]);
  const d = deps(llm);
  importResearch(d.db, [{ code: 'CCS-050', title: 'Fingernail disease detection with CNN', abstract: 'Nail diseases go unnoticed; a CNN classifies nail photos.', program: 'BSCS', year: 2020 }]);

  const result = await evaluateConceptPaper(d, PAPER, 'BSCS');

  assert.equal(calls.length, 2);
  const overlap = result.warnings.find((w) => w.kind === 'research-overlap');
  assert.deepEqual(overlap, { kind: 'research-overlap', code: 'CCS-050', title: 'Fingernail disease detection with CNN', year: 2020, severity: 'high', reason: 'Same nail-image classifier.' });
  assert.match(calls.find((c) => c.schema !== EVALUATION_SCHEMA)!.prompt, /a CNN classifies nail photos/);
});

test('overlaps naming a study that was not sent are ignored', async () => {
  const { llm } = fakeLlm([GOOD_EVALUATION], [JSON.stringify({ overlaps: [{ code: 'CCS-999', severity: 'high', reason: 'Invented.' }] })]);
  const d = deps(llm);
  importResearch(d.db, [{ code: 'CCS-050', title: 'Fingernail disease detection with CNN', abstract: 'Nail diseases go unnoticed; a CNN classifies nail photos.', program: 'BSCS', year: 2020 }]);

  const result = await evaluateConceptPaper(d, PAPER, 'BSCS');
  assert.equal(result.warnings.filter((w) => w.kind === 'research-overlap').length, 0);
});

test('a past-research check that fails twice adds an "unavailable" warning but still scores the paper', async () => {
  const { llm } = fakeLlm([GOOD_EVALUATION], ['garbage', 'garbage']);
  const d = deps(llm);
  importResearch(d.db, [{ code: 'CCS-050', title: 'Fingernail disease detection with CNN', abstract: 'Nail diseases go unnoticed; a CNN classifies nail photos.', program: 'BSCS', year: 2020 }]);

  const result = await evaluateConceptPaper(d, PAPER, 'BSCS');

  assert.equal(result.finalScore, 80);
  assert.ok(result.warnings.some((w) => w.kind === 'research-check-unavailable'));
});

test('rated examples go into the scoring prompt only when given', async () => {
  const example = { title: 'Bamboo age detection', problem: 'Bamboo is harvested too early.', objectives: 'Classify bamboo age.', outcome: 'average score 95.0 from 2 panelists (Approved)', comments: 'Improved the title' };
  const withExamples = fakeLlm([GOOD_EVALUATION]);
  await evaluateConceptPaper(deps(withExamples.llm), PAPER, 'BSCS', { examples: [example] });
  const prompt = withExamples.calls.at(-1)!.prompt;
  assert.match(prompt, /## Rated paper 1\nPanel result: average score 95\.0 from 2 panelists \(Approved\)\nPanel comments: Improved the title/);
  assert.ok(prompt.indexOf('Rated paper 1') < prompt.indexOf('# Concept paper'));

  const without = fakeLlm([GOOD_EVALUATION]);
  await evaluateConceptPaper(deps(without.llm), PAPER, 'BSCS');
  assert.doesNotMatch(without.calls.at(-1)!.prompt, /already rated/);
});

test('checkDuplicates reports the title match, the shortlist and the model\'s overlap, without scoring', async () => {
  const { llm, calls } = fakeLlm([], [JSON.stringify({ overlaps: [{ code: 'T-1', severity: 'high', reason: 'Same project' }] })]);
  const d = deps(llm);
  importResearch(d.db, [{ code: 'T-1', title: PAPER.title, abstract: 'Fingernail images reveal systemic diseases early.', program: 'BSCS', year: 2026 }]);

  const found = await checkDuplicates(d, PAPER);

  assert.equal(found.similarTitles[0].code, 'T-1');
  assert.deepEqual(found.shortlist.map((s) => s.code), ['T-1']);
  assert.deepEqual(found.warnings.map((w) => w.kind), ['similar-title', 'research-overlap']);
  assert.equal(calls.length, 1, 'only the idea check calls the model');
});
