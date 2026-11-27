import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeVerdict } from './rubric.ts';
import { checkQuality } from './quality.ts';
import { parseEvaluation } from './parse.ts';
import { SECTIONS, type ConceptPaper } from './types.ts';

function paper(overrides: Partial<ConceptPaper> = {}): ConceptPaper {
  return { ...Object.fromEntries(SECTIONS.map((s) => [s.key, ''])) as ConceptPaper, ...overrides };
}

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

// --- Verdict bands (Rating Sheet; Disapproved is below 75 by decision) ---

test('86 to 100 is Approved', () => {
  assert.equal(computeVerdict(100), 'Approved');
  assert.equal(computeVerdict(86), 'Approved');
});

test('75 to 85 is Approved with Revisions', () => {
  assert.equal(computeVerdict(85), 'Approved with Revisions');
  assert.equal(computeVerdict(75), 'Approved with Revisions');
});

test('below 75 is Disapproved', () => {
  assert.equal(computeVerdict(74), 'Disapproved');
  assert.equal(computeVerdict(0), 'Disapproved');
});

test('scores outside 0-100 or with decimals are rejected', () => {
  for (const score of [-1, 101, 85.5, NaN]) assert.throws(() => computeVerdict(score), RangeError);
});

// --- Quality gate ---

test('a paper with at least 80 words in at least 2 sections passes', () => {
  assert.deepEqual(checkQuality(paper({ title: 'A title', technical_description: words(78) })), { ok: true });
});

test('79 words is rejected with a reason that mentions the word count', () => {
  const result = checkQuality(paper({ title: 'A title', technical_description: words(77) }));
  assert.equal(result.ok, false);
  assert.match(!result.ok ? result.reason : '', /79 words/);
});

test('only one written section is rejected even if it is long', () => {
  const result = checkQuality(paper({ technical_description: words(500) }));
  assert.equal(result.ok, false);
  assert.match(!result.ok ? result.reason : '', /section/);
});

test('whitespace-only sections count as empty', () => {
  assert.equal(checkQuality(paper({ title: '   ', technical_description: words(100) })).ok, false);
});

// --- Parsing the model's JSON ---

const PAPER = paper({
  title: 'Deep learning on fingernail biomarkers',
  technical_description: 'Most of these studies focus solely on categorizing nail diseases.',
  proposed_solution: 'This study will employ a quantitative research approach.',
});

const VALID = {
  weaknesses: [{ severity: 'major', description: 'Gap is narrow', quote: 'focus solely on categorizing nail diseases' }],
  strengths: [{ description: 'Clear method', quote: 'This study will employ a quantitative research approach.' }],
  improvement_plan: ['Widen the literature review.'],
  score: 80,
};

test('a valid response becomes a typed evaluation', () => {
  const result = parseEvaluation(JSON.stringify(VALID), PAPER);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.evaluation.score, 80);
  assert.equal(result.evaluation.weaknesses[0].severity, 'major');
  assert.deepEqual(result.evaluation.improvementPlan, ['Widen the literature review.']);
});

test('evidence found in the paper is marked as found, ignoring case, spacing and surrounding quote marks', () => {
  const response = { ...VALID, strengths: [{ description: 'x', quote: '"this study will   EMPLOY a quantitative research approach"' }] };
  const result = parseEvaluation(JSON.stringify(response), PAPER);
  assert.ok(result.ok && result.evaluation.strengths[0].evidenceFound);
  assert.ok(result.ok && result.evaluation.weaknesses[0].evidenceFound);
});

test('evidence that is not in the paper is kept but marked as not found', () => {
  const response = { ...VALID, strengths: [{ description: 'x', quote: 'The system achieves 99% accuracy.' }] };
  const result = parseEvaluation(JSON.stringify(response), PAPER);
  assert.ok(result.ok);
  assert.equal(result.ok && result.evaluation.strengths[0].evidenceFound, false);
});

test('JSON wrapped in a code fence or prose is still read', () => {
  const wrapped = 'Here is my evaluation:\n```json\n' + JSON.stringify(VALID) + '\n```\nThanks!';
  assert.equal(parseEvaluation(wrapped, PAPER).ok, true);
});

test('text that is not JSON is rejected with a reason', () => {
  const result = parseEvaluation('I think this paper is good.', PAPER);
  assert.equal(result.ok, false);
  assert.ok(!result.ok && result.reason.length > 0);
});

test('a missing, decimal or out-of-range score is rejected', () => {
  for (const score of [undefined, 82.5, 101, -3, '80']) {
    assert.equal(parseEvaluation(JSON.stringify({ ...VALID, score }), PAPER).ok, false, `score ${score}`);
  }
});

test('missing lists, empty points, unknown severities and an empty improvement plan are rejected', () => {
  const broken = [
    { ...VALID, strengths: undefined },
    { ...VALID, weaknesses: [{ severity: 'minor', description: '', quote: 'x' }] },
    { ...VALID, weaknesses: [{ severity: 'catastrophic', description: 'x', quote: 'x' }] },
    { ...VALID, improvement_plan: [] },
  ];
  for (const response of broken) assert.equal(parseEvaluation(JSON.stringify(response), PAPER).ok, false);
});

test('a description that is only a severity word is rejected (the model once put the severity there and the description in the quote)', () => {
  const swapped = { ...VALID, weaknesses: [{ severity: 'major', description: 'major', quote: 'The project description lacks detail on the models.' }] };
  const result = parseEvaluation(JSON.stringify(swapped), PAPER);
  assert.equal(result.ok, false);
  assert.match(!result.ok ? result.reason : '', /description/);
});
