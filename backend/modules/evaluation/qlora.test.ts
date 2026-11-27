import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVALUATION_SCHEMA, parseEvaluation, VERDICT_FIELD_SCHEMA } from './parse.ts';
import { assignFolds, buildTarget, compareFolds, trainingIds, type ComparedPaper } from './qlora.ts';
import { SECTIONS, type ConceptPaper } from './types.ts';

// The 23 papers' make-up (SPEC "Fine-tuned Qwen comparison"): 2025 5 passed and 11 Disapproved, 2026 6 passed and 1 Disapproved.
const papers = [
  ...Array.from({ length: 5 }, (_, i) => ({ id: `2025-CS-P${i}`, pass: true })),
  ...Array.from({ length: 11 }, (_, i) => ({ id: `2025-CS-F${i}`, pass: false })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `2026-IT-P${i}`, pass: true })),
  { id: '2026-IT-F0', pass: false },
];

test('the folds hold every paper once, sized 5, 5, 5, 4, 4', () => {
  const folds = assignFolds(papers);
  assert.deepEqual(folds.map((f) => f.length), [5, 5, 5, 4, 4]);
  assert.deepEqual(folds.flat().sort(), papers.map((p) => p.id).sort());
});

test('each fold gets one of the 2025 passed papers', () => {
  for (const fold of assignFolds(papers)) assert.equal(fold.filter((id) => id.startsWith('2025-CS-P')).length, 1);
});

test('the folds depend only on the papers, not the order they are listed in', () => {
  assert.deepEqual(assignFolds([...papers].reverse()), assignFolds(papers));
});

test('the verdict-field schema is the V0 schema with the verdict just before the score', () => {
  assert.deepEqual(Object.keys(VERDICT_FIELD_SCHEMA.properties), ['weaknesses', 'strengths', 'improvement_plan', 'verdict', 'score']);
  assert.deepEqual(VERDICT_FIELD_SCHEMA.required, ['weaknesses', 'strengths', 'improvement_plan', 'verdict', 'score']);
  assert.deepEqual(VERDICT_FIELD_SCHEMA.properties.verdict.enum, ['Approved', 'Approved with Revisions', 'Disapproved']);
  for (const key of Object.keys(EVALUATION_SCHEMA.properties)) assert.deepEqual((VERDICT_FIELD_SCHEMA.properties as any)[key], (EVALUATION_SCHEMA.properties as any)[key]);
});

// A base answer as Ollama returns it; "score" also appears inside a description, which must be left alone.
const answer = '{"weaknesses": [{"severity": "major", "description": "The \\"score\\": 50 idea is vague", "quote": ""}], "strengths": [], "improvement_plan": ["Name the client"], "score": 68}';
const spanText = (t: { target: string; spans: [number, number][] }) => t.spans.map(([a, b]) => [...t.target].slice(a, b).join(''));

test('a scored paper\'s target has its band before the panel score, rounded, and trains on both', () => {
  const t = buildTarget(answer, 95.5);
  assert.deepEqual(spanText(t), ['Approved', '96']);
  assert.ok(t.target.endsWith('"improvement_plan": ["Name the client"], "verdict": "Approved", "score": 96}'));
  assert.ok(t.target.includes('The \\"score\\": 50 idea'));
});

test('a Disapproved paper trains on the verdict only and keeps Qwen\'s own score', () => {
  const t = buildTarget(answer, null);
  assert.deepEqual(spanText(t), ['Disapproved']);
  assert.ok(t.target.endsWith('"verdict": "Disapproved", "score": 68}'));
});

test('the target is still an answer the app can read, in the verdict-field order', () => {
  const t = buildTarget(answer, 84.4);
  assert.deepEqual(Object.keys(JSON.parse(t.target)), Object.keys(VERDICT_FIELD_SCHEMA.properties));
  const paper = Object.fromEntries(SECTIONS.map(({ key }) => [key, 'text'])) as ConceptPaper;
  assert.equal(parseEvaluation(t.target, paper).ok, true);
  assert.deepEqual(spanText(t), ['Approved with Revisions', '84']);
});

test('a fold trains on every other fold and never on itself', () => {
  assert.deepEqual(trainingIds([['a', 'b'], ['c'], ['d', 'e']], 1), ['a', 'b', 'd', 'e']);
});

test('spans count code points, so an emoji earlier in the answer does not shift them', () => {
  assert.deepEqual(spanText(buildTarget(answer.replace('Name the client', 'Name the client 🙂'), 95.5)), ['Approved', '96']);
});

// 10 papers in 5 folds of 2. Raw and fine-tuned scores are set by hand; the fits are checked by what they may not see.
const set: ComparedPaper[] = [
  { id: 'a', panel: 90, length: 900, raw: 78, tuned: 88 },
  { id: 'b', panel: null, length: 300, raw: 62, tuned: 70 },
  { id: 'c', panel: 85, length: 800, raw: 72, tuned: 80 },
  { id: 'd', panel: null, length: 400, raw: 68, tuned: 76 },
  { id: 'e', panel: 95, length: 950, raw: 78, tuned: 90 },
  { id: 'f', panel: null, length: 350, raw: 62, tuned: 60 },
  { id: 'g', panel: 80, length: 700, raw: 68, tuned: 82 },
  { id: 'h', panel: null, length: 500, raw: 72, tuned: 74 },
  { id: 'i', panel: 88, length: 850, raw: 72, tuned: 86 },
  { id: 'j', panel: null, length: 450, raw: 68, tuned: 70 },
];
const setFolds = [['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h'], ['i', 'j']];

test('the raw and fine-tuned metrics match values worked out by hand', () => {
  const { metrics } = compareFolds(set, setFolds);
  // Scored papers a, c, e, g, i: raw gaps 12, 13, 17, 12, 16; fine-tuned gaps 2, 5, 5, 2, 2.
  assert.equal(metrics.raw.mae, 14);
  assert.equal(metrics.tuned.mae, 3.2);
  // Pass = 75 or more. Raw passes a and e only: 2 of 5 passed right, 5 of 5 Disapproved right.
  assert.deepEqual(metrics.raw.passFail.table, { passPass: 2, passFail: 3, failPass: 0, failFail: 5 });
  assert.equal(metrics.raw.passFail.correct, 7);
  // Fine-tuned passes all five passed papers and d (76): 9 of 10.
  assert.deepEqual(metrics.tuned.passFail.table, { passPass: 5, passFail: 0, failPass: 1, failFail: 4 });
  // Bands: a 88 Approved (panel 90 Approved), c 80 AwR (85 AwR), e 90 Approved (95), g 82 AwR (80), i 86 Approved (88), and 4 of 5 Disapproved.
  assert.equal(metrics.tuned.bands.agree, 9);
  assert.equal(metrics.tuned.bands.table.Disapproved['Approved with Revisions'], 1);
});

test('a test paper never enters its own fold\'s fits', () => {
  const before = compareFolds(set, setFolds).perPaper.find((p) => p.id === 'c')!;
  const after = compareFolds(set.map((p) => (p.id === 'c' ? { ...p, panel: null } : p)), setFolds).perPaper.find((p) => p.id === 'c')!;
  for (const key of ['calibrated', 'baselineScore', 'majorityPass', 'lengthPass'] as const) assert.equal(after[key], before[key]);
});

test('the win rule needs every fine-tuned score and the full-size model', () => {
  assert.equal(compareFolds(set, setFolds).win.complete, true);
  const missing = compareFolds(set.map((p) => (p.id === 'b' ? { ...p, tuned: null } : p)), setFolds);
  assert.equal(missing.win.complete, false);
  assert.equal(missing.win.win, false);
  assert.equal(compareFolds(set, setFolds, { smallerModel: true }).win.win, false);
});
