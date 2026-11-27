// Trained calibration (SPEC "Trained calibration"): fits a censored line (Tobit) from Qwen's raw V0 score to the
// panel's score on the 23 full-text rated papers, tests it leave-one-out against the pre-registered rules, and saves
// the line fitted on all 23 to datasets/results/calibration.tobit.json.
// Usage: npm run calibrate   (needs LibreOffice to read the 2025 workbook, and both V0 results files; no model calls)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootstrap, cutoffBaseline, fitCensoredLine } from './modules/evaluation/metrics.ts';
import { VERDICT_BANDS, type Verdict } from './modules/evaluation/types.ts';
import { loadRatedPapers, RATED_SETS, type RatedPaper } from './rated-papers.ts';
import { resultsFile } from './shared/workbook.ts';

const PASS = 75;

const band = (score: number): Verdict => VERDICT_BANDS.find((b) => score >= b.minScore)!.verdict;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Each paper: Qwen's raw score, the panel's average (null = Disapproved, known only to be below 75) and its length.
type Paper = RatedPaper & { raw: number };
const rawScores = Object.fromEntries(RATED_SETS.map(({ workbook }) => [workbook, JSON.parse(readFileSync(resultsFile(workbook, 'v0.qwen3.5-9b'), 'utf8'))]));
const items: Paper[] = loadRatedPapers().map((p) => {
  const raw = rawScores[p.workbook][p.id]?.score;
  if (typeof raw !== 'number') throw new Error(`${p.id} has no V0 score in ${resultsFile(p.workbook, 'v0.qwen3.5-9b')}`);
  return { ...p, raw };
});

const fit = (set: Paper[]) => fitCensoredLine(set.map((p) => p.raw), set.map((p) => p.panel), PASS);
const calibrate = ({ a, b }: { a: number; b: number }, raw: number) => Math.min(100, Math.max(0, Math.round(a * raw + b)));

// Leave-one-out: each paper calibrated by the line fitted on the other 22.
const loo = items.map((p) => ({ ...p, calibrated: calibrate(fit(items.filter((o) => o !== p)), p.raw) }));
const passes = loo.map((p) => p.panel !== null && p.panel >= PASS);

// Rule 1: pass/fail against paper length (leave-one-out cutoff) and the majority answer.
const correct = loo.filter((p, i) => p.calibrated >= PASS === passes[i]).length;
const lengthCorrect = cutoffBaseline(loo.map((p) => p.length), passes);
const majority = Math.max(passes.filter(Boolean).length, passes.filter((x) => !x).length);
const rule1 = correct > lengthCorrect && correct > majority;

// Rule 2: score gap on the scored papers against the leave-one-out panel mean.
const scored = loo.filter((p) => p.panel !== null) as (Paper & { panel: number; calibrated: number })[];
const maeCalibrated = mean(scored.map((p) => Math.abs(p.calibrated - p.panel)));
const maeBaseline = mean(scored.map((p) => Math.abs(mean(scored.filter((o) => o !== p).map((o) => o.panel)) - p.panel)));
const maeRaw = mean(scored.map((p) => Math.abs(p.raw - p.panel)));
const rule2 = maeCalibrated < maeBaseline;

const all = fit(items);
const slope = all.a > 0;
const pass = rule1 && rule2 && slope;
const ci = (key: 'a' | 'b' | 'sigma') => bootstrap(items, (s) => fit(s)[key], 500);
const agrees = loo.filter((p) => band(p.calibrated) === (p.panel === null ? 'Disapproved' : band(p.panel))).length;

const f = (x: number, d = 2) => x.toFixed(d);
console.log(`
Trained calibration (SPEC "Trained calibration"): ${items.length} papers, ${scored.length} scored, ${items.length - scored.length} Disapproved

Line fitted on all ${items.length}: panel ≈ ${f(all.a)} × Qwen + ${f(all.b, 1)}  (sd ${f(all.sigma, 1)})
  a      ${f(all.a)}  [95% CI ${ci('a').map((x) => f(x)).join(' to ')}]
  b      ${f(all.b, 1)}  [95% CI ${ci('b').map((x) => f(x, 1)).join(' to ')}]
  sigma  ${f(all.sigma, 1)}  [95% CI ${ci('sigma').map((x) => f(x, 1)).join(' to ')}]

Leave-one-out
  1. Pass/fail       calibrated ${correct} of ${items.length}; length only ${lengthCorrect}; majority answer ${majority}   → ${rule1 ? 'PASS' : 'FAIL'}
  2. Score gap (MAE) calibrated ${f(maeCalibrated)}; panel mean of the others ${f(maeBaseline)}   → ${rule2 ? 'PASS' : 'FAIL'}
     Slope above zero: ${slope ? 'yes' : 'no'}
  Reported only: three-band verdicts ${agrees} of ${items.length}; raw Qwen MAE on scored papers ${f(maeRaw)}

Result: ${pass ? 'PASS' : 'FAIL'}

Per paper (panel → Qwen raw → calibrated, leave-one-out):
${loo.map((p) => `  ${p.id}  ${p.panel === null ? 'Disapproved' : f(p.panel, 1).padStart(11)}  ${String(p.raw).padStart(3)}  →  ${p.calibrated}`).join('\n')}`);

writeFileSync(
  join(import.meta.dirname, '..', 'datasets', 'results', 'calibration.tobit.json'),
  JSON.stringify({ fittedOn: items.length, ...all, rules: { passFail: rule1, scoreGap: rule2, slope }, pass, leaveOneOut: Object.fromEntries(loo.map((p) => [p.id, { raw: p.raw, panel: p.panel, calibrated: p.calibrated }])) }, null, 1),
);

// The training data as a table for the manuscript: exactly what the line was fitted on, one row per paper, no outputs.
const header = 'paper_id,qwen_raw_score,panel_score,censored';
const rows = items.map((p) => [p.id, p.raw, p.panel === null ? '' : +p.panel.toFixed(2), p.panel === null ? 1 : 0].join(','));
writeFileSync(join(import.meta.dirname, '..', 'datasets', 'final', 'calibration_dataset.csv'), [header, ...rows].join('\n') + '\n');
