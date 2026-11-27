// Fine-tuned Qwen comparison (SPEC "Fine-tuned Qwen comparison"): raw, calibrated and fine-tuned Qwen on the same 5
// folds, against the baselines, with the pre-registered win rule. Saves datasets/results/qlora.compare.json.
// Usage: npm run qlora-compare [-- --smaller-model]   (no model calls; needs LibreOffice for the 2025 workbook)
// Reads the fresh base run (`npm run evaluate -- <workbook> v0 qlora-base`) and each fold's fine-tuned run
// (`OLLAMA_MODEL=espa-qlora-f<N> npm run evaluate -- <workbook> v0 qlora --verdict-field --papers=<fold N>`).
// --smaller-model: the folds were trained on the 4B fallback, which can't win.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_RUN, compareFolds, type ArmMetrics, type ComparedPaper } from './modules/evaluation/qlora.ts';
import { VERDICT_BANDS, type Verdict } from './modules/evaluation/types.ts';
import { loadRatedPapers, RATED_SETS } from './rated-papers.ts';
import { resultsFile } from './shared/workbook.ts';

type Saved = Record<string, { score?: number; error?: string; quotes?: [number, number] }>;
type Answers = Record<string, { prompt: string; response: string }>;

const RESULTS = join(import.meta.dirname, '..', 'datasets', 'results');
const smallerModel = process.argv.includes('--smaller-model');
const { folds } = JSON.parse(readFileSync(join(RESULTS, 'qlora.folds.json'), 'utf8')) as { folds: string[][] };
const read = <T,>(path: string): T => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}) as T;
/** Every workbook's file for one run, merged by paper id. */
const merged = <T extends object,>(run: string, suffix = ''): T =>
  Object.assign({}, ...RATED_SETS.map(({ workbook }) => read<T>(resultsFile(workbook, run).replace(/\.json$/, `${suffix}.json`))));

const base = merged<Saved>(BASE_RUN);
const saved = merged<Saved>('v0.qwen3.5-9b');
// Fold N's model counts only on fold N's papers, so a model never answers for a paper it was trained on.
const tunedRuns = folds.map((_, f) => `v0.espa-qlora-f${f + 1}.qlora`);
const tuned = folds.map((_, f) => merged<Saved>(tunedRuns[f]));
const tunedAnswers = folds.map((_, f) => merged<Answers>(tunedRuns[f], '.responses'));
const foldOf = (id: string) => folds.findIndex((f) => f.includes(id));

const papers: ComparedPaper[] = loadRatedPapers().map((p) => {
  const raw = base[p.id]?.score;
  if (typeof raw !== 'number') throw new Error(`${p.id} has no score from the base run (${BASE_RUN})`);
  const t = tuned[foldOf(p.id)][p.id]?.score;
  return { id: p.id, panel: p.panel, length: p.length, raw, tuned: typeof t === 'number' ? t : null };
});
const result = compareFolds(papers, folds, { smallerModel });
const { metrics, baselines, win } = result;

// Reported, not judged: the fine-tuned model's verdict field, quotes found, and the base run against the saved scores.
const bandOf = (score: number): Verdict => VERDICT_BANDS.find((b) => score >= b.minScore)!.verdict;
const verdictField = papers.flatMap((p) => {
  const answer = tunedAnswers[foldOf(p.id)][p.id];
  if (!answer || p.tuned === null) return [];
  const verdict = JSON.parse(answer.response.slice(answer.response.indexOf('{'), answer.response.lastIndexOf('}') + 1)).verdict as Verdict;
  return [{ id: p.id, verdict, matchesOwnScore: verdict === bandOf(p.tuned), matchesPanel: verdict === (p.panel === null ? 'Disapproved' : bandOf(p.panel)) }];
});
// Like the scores, each paper's quotes come only from the run that scored it: the base run, or its own fold's model.
const quoteShare = (runFor: (id: string) => Saved) => {
  const counts = papers.flatMap((p) => {
    const q = runFor(p.id)[p.id]?.quotes;
    return q ? [q] : [];
  });
  const [found, given] = counts.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]);
  return { found, given };
};
const quotes = { raw: quoteShare(() => base), tuned: quoteShare((id) => tuned[foldOf(id)]) };
const sameAsSaved = papers.filter((p) => saved[p.id]?.score === p.raw).length;
const failed = papers.filter((p) => p.tuned === null).map((p) => p.id);

const f = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : 'n/a');
const pct = ([lo, hi]: [number, number]) => `${Math.round(lo * 100)}% to ${Math.round(hi * 100)}%`;
const line = (name: string, m: ArmMetrics) => {
  // No fold model scored anything: the fine-tune could not be trained (SPEC "Result").
  if (m.passFail.n === 0) return `  ${name.padEnd(11)} not scored (no fold model)`;
  const t = m.passFail.table;
  return `  ${name.padEnd(11)} MAE ${f(m.mae).padStart(6)}   pass/fail ${m.passFail.correct} of ${m.passFail.n} (Wilson ${pct(m.passFail.ci)}; passed→pass ${t.passPass}, passed→fail ${t.passFail}, Disapproved→pass ${t.failPass}, Disapproved→fail ${t.failFail})   bands ${m.bands.agree} of ${m.bands.n}   AUC ${f(m.auc)}`;
};
const yes = (x: boolean) => (x ? 'yes' : 'no');

console.log(`
Fine-tuned Qwen comparison (SPEC "Fine-tuned Qwen comparison"): ${papers.length} papers in ${folds.length} folds, each predicted from the other four
${line('Raw', metrics.raw)}
${line('Calibrated', metrics.calibrated)}
${line('Fine-tuned', metrics.tuned)}
  Baselines   MAE ${f(baselines.mae).padStart(6)} (mean of the training folds' scored papers)   pass/fail: majority answer ${baselines.majority}, paper length ${baselines.length} of ${papers.length}

Win rule (all must hold)
  1. Fine-tuned MAE below the baseline's and the calibrated one's: ${yes(win.maeRule)}
  2. Fine-tuned pass/fail at least the calibrated one's: ${yes(win.passFailRule)}
  Every paper scored by its fold's model: ${yes(win.complete)}${failed.length ? ` (missing or unreadable: ${failed.join(', ')})` : ''}
  Full-size model (9B): ${yes(!smallerModel)}
Result: ${win.win ? 'WIN: the fine-tuned model may go into the app (SPEC "If it wins")' : 'NO WIN: the app is unchanged'}

Reported only
  Fine-tuned verdict field: matches its own score's band ${verdictField.filter((v) => v.matchesOwnScore).length} of ${verdictField.length}; matches the panel ${verdictField.filter((v) => v.matchesPanel).length} of ${verdictField.length}
  Quotes found in the paper: raw ${quotes.raw.found} of ${quotes.raw.given}; fine-tuned ${quotes.tuned.found} of ${quotes.tuned.given}
  Base run's raw score equals the calibration run's saved score: ${sameAsSaved} of ${papers.length}

Per paper (fold: panel → raw, calibrated, fine-tuned):
${result.perPaper.map((p) => `  ${p.fold}  ${p.id}  ${p.panel === null ? 'Disapproved' : f(p.panel, 1).padStart(11)}  →  ${String(p.raw).padStart(3)}  ${String(p.calibrated).padStart(3)}  ${p.tuned === null ? '  –' : String(p.tuned).padStart(3)}`).join('\n')}

With 23 papers no difference is statistically significant; report these as descriptive results with their intervals.`);

writeFileSync(join(RESULTS, 'qlora.compare.json'), JSON.stringify({ ...result, verdictField, quotes, sameAsSaved }, null, 1));
