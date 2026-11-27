// The fine-tuned Qwen comparison (SPEC "Fine-tuned Qwen comparison"): folds, training targets and the three-way comparison.
import { createHash } from 'node:crypto';
import { bestCutoff, fitCensoredLine, mae, wilson, auc } from './metrics.ts';
import { VERDICT_BANDS, type Verdict } from './types.ts';

/** Fixed in SPEC before any training; changing it changes the folds. */
export const FOLD_SALT = 'qlora-2026-10-30';
export const FOLDS = 5;
/** The fresh base run's results label (SPEC "Runs", step 1): `npm run evaluate -- <workbook> v0 qlora-base`. */
export const BASE_RUN = 'v0.qwen3.5-9b.qlora-base';

/**
 * Splits the papers into FOLDS folds, as fixed in SPEC: grouped by year and then passed before Disapproved, sorted by
 * the SHA-256 of `<id><FOLD_SALT>` within each group, and dealt round-robin across the groups without restarting, so
 * every fold gets a similar mix. The year is the id's first four characters.
 */
export function assignFolds(papers: { id: string; pass: boolean }[]): string[][] {
  const hash = (id: string) => createHash('sha256').update(`${id}${FOLD_SALT}`).digest('hex');
  const group = (p: { id: string; pass: boolean }) => `${p.id.slice(0, 4)}${p.pass ? 'a' : 'b'}`;
  const ordered = [...papers].sort((x, y) => group(x).localeCompare(group(y)) || hash(x.id).localeCompare(hash(y.id)));
  const folds: string[][] = Array.from({ length: FOLDS }, () => []);
  ordered.forEach((p, i) => folds[i % FOLDS].push(p.id));
  return folds;
}

/** The papers fold `fold` (0-based) is trained or fitted on: every other fold's. */
export function trainingIds(folds: string[][], fold: number): string[] {
  return folds.filter((_, i) => i !== fold).flat();
}

/**
 * A training target from Qwen's own V0 answer: `"verdict"` inserted just before `"score"`, and the score replaced by the
 * panel's average rounded to a whole number. `spans` are the character ranges the loss counts: the verdict and the
 * score, or for a Disapproved paper (`panel` null, no score on the form) the verdict only, with Qwen's score left as it
 * was. The score is the answer's last field, so the last `"score": <n>` is the key, not text inside a description.
 * Spans count code points, as Python indexes strings, so an emoji earlier in the answer doesn't shift them.
 */
export function buildTarget(response: string, panel: number | null): { target: string; spans: [number, number][] } {
  const match = [...response.matchAll(/,(\s*)"score"(\s*:\s*)(\d+)/g)].at(-1);
  if (!match) throw new Error('the answer has no score');
  const [whole, space, colon, raw] = match;
  const score = panel === null ? raw : String(Math.round(panel));
  const verdict = panel === null ? 'Disapproved' : VERDICT_BANDS.find((b) => Math.round(panel) >= b.minScore)!.verdict;
  const head = `${response.slice(0, match.index)},${space}"verdict"${colon}"`;
  const target = `${head}${verdict}",${space}"score"${colon}${score}${response.slice(match.index + whole.length)}`;
  const start = [...head].length;
  const verdictSpan: [number, number] = [start, start + verdict.length];
  const scoreStart = verdictSpan[1] + `",${space}"score"${colon}`.length;
  return { target, spans: panel === null ? [verdictSpan] : [verdictSpan, [scoreStart, scoreStart + score.length]] };
}

const PASS = 75;
const bandOf = (score: number): Verdict => VERDICT_BANDS.find((b) => score >= b.minScore)!.verdict;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** One paper in the comparison: the panel's average (null = Disapproved), its length, and both models' V0 scores (`tuned` null = not scored or unreadable). */
export type ComparedPaper = { id: string; panel: number | null; length: number; raw: number; tuned: number | null };

/** One approach's results over the papers it scored (SPEC "Metrics"). Tables are panel's answer by the approach's. */
export type ArmMetrics = {
  /** Mean absolute error on the scored papers. */
  mae: number;
  passFail: { correct: number; n: number; ci: [number, number]; table: { passPass: number; passFail: number; failPass: number; failFail: number } };
  bands: { agree: number; n: number; table: Record<Verdict, Record<Verdict, number>> };
  auc: number;
};

function armMetrics(items: { panel: number | null; score: number | null }[]): ArmMetrics {
  const scored = items.filter((x): x is { panel: number | null; score: number } => x.score !== null);
  const withPanel = scored.filter((x): x is { panel: number; score: number } => x.panel !== null);
  const passes = scored.map((x) => x.panel !== null && x.panel >= PASS);
  const count = (panel: boolean, predicted: boolean) => scored.filter((x, i) => passes[i] === panel && x.score >= PASS === predicted).length;
  const table = { passPass: count(true, true), passFail: count(true, false), failPass: count(false, true), failFail: count(false, false) };
  const verdicts = VERDICT_BANDS.map((b) => b.verdict);
  const bands = Object.fromEntries(verdicts.map((v) => [v, Object.fromEntries(verdicts.map((w) => [w, 0]))])) as Record<Verdict, Record<Verdict, number>>;
  for (const x of scored) bands[x.panel === null ? 'Disapproved' : bandOf(x.panel)][bandOf(x.score)]++;
  const correct = table.passPass + table.failFail;
  return {
    mae: mae(withPanel.map((x) => x.score), withPanel.map((x) => x.panel)),
    passFail: { correct, n: scored.length, ci: wilson(correct, scored.length), table },
    bands: { agree: verdicts.reduce((t, v) => t + bands[v][v], 0), n: scored.length, table: bands },
    auc: auc(scored.map((x) => x.score), passes),
  };
}

/**
 * The three-way comparison (SPEC "Fine-tuned Qwen comparison"). Each fold is predicted from the other four only: the
 * Tobit line (calibrated), the mean of the scored papers (score baseline), the majority answer (a tie counts as "fail")
 * and the best length cutoff. Raw and fine-tuned scores need no fit. `smallerModel`: the 4B fallback, which can't win.
 */
export function compareFolds(papers: ComparedPaper[], folds: string[][], { smallerModel = false } = {}) {
  const byId = new Map(papers.map((p) => [p.id, p]));
  const passed = (p: ComparedPaper) => p.panel !== null && p.panel >= PASS;
  const perPaper = folds.flatMap((fold, f) => {
    const train = trainingIds(folds, f).map((id) => byId.get(id)!);
    const line = fitCensoredLine(train.map((p) => p.raw), train.map((p) => p.panel), PASS);
    const baselineScore = mean(train.flatMap((p) => (p.panel === null ? [] : [p.panel])));
    const trainPasses = train.map(passed);
    const majorityPass = trainPasses.filter(Boolean).length > train.length / 2;
    const cutoff = bestCutoff(train.map((p) => p.length), trainPasses);
    return fold.map((id) => {
      const p = byId.get(id)!;
      const calibrated = Math.min(100, Math.max(0, Math.round(line.a * p.raw + line.b)));
      return { id, fold: f + 1, panel: p.panel, raw: p.raw, calibrated, tuned: p.tuned, baselineScore, majorityPass, lengthPass: p.length >= cutoff };
    });
  });
  const arm = (key: 'raw' | 'calibrated' | 'tuned') => armMetrics(perPaper.map((p) => ({ panel: p.panel, score: p[key] })));
  const metrics = { raw: arm('raw'), calibrated: arm('calibrated'), tuned: arm('tuned') };
  const withPanel = perPaper.filter((p) => p.panel !== null);
  const isPass = (p: { panel: number | null }) => p.panel !== null && p.panel >= PASS;
  const baselines = {
    mae: mae(withPanel.map((p) => p.baselineScore), withPanel.map((p) => p.panel!)),
    majority: perPaper.filter((p) => p.majorityPass === isPass(p)).length,
    length: perPaper.filter((p) => p.lengthPass === isPass(p)).length,
  };
  const complete = perPaper.every((p) => p.tuned !== null);
  const maeRule = metrics.tuned.mae < baselines.mae && metrics.tuned.mae < metrics.calibrated.mae;
  const passFailRule = metrics.tuned.passFail.correct >= metrics.calibrated.passFail.correct;
  return { perPaper, metrics, baselines, win: { maeRule, passFailRule, complete, smallerModel, win: complete && !smallerModel && maeRule && passFailRule } };
}
