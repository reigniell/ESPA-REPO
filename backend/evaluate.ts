// Runs ESPA on the rated papers and reports how closely it agrees with the panel (SPEC "Alignment with the panel").
// Usage: npm run evaluate -- datasets/rated_papers_2025.xlsx [v0|v1|v2|v0+cal|v3|v0+tobit] [label] [--papers=ID,ID] [--report] [--verdict-field]   (needs LibreOffice to read the workbook, and Ollama running)
// Versions are fixed in SPEC "Versions to compare": v0 = the untuned pipeline (default), v1 = v0 + the 2 most similar
// rated papers in the prompt (never the paper itself), v2 = v1 + probability-weighted score. v0+cal and v3
// recalibrate v0's and v2's saved scores with a line fitted leave-one-out (no model runs; run v0/v2 first). v0+tobit is
// the trained calibration shown in the app (SPEC "Calibrated score evaluated like the raw score"), reported the same way.
// The workbook can also be the two tabs as CSV, named without the suffix (datasets/final/rated_papers_2026). Each paper's result is saved
// as it finishes to datasets/results/<workbook>.<version>.<model>[.<label>].json, so an interrupted run picks up where it
// stopped. Delete that file to score everything again, e.g. after changing the prompt. Each paper's scoring prompt and
// full answer go beside it in <same name>.responses.json (the fine-tuned comparison trains on them).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { PROGRAMS, type Program } from './modules/auth/types.ts';
import { bootstrap, cutoffBaseline, fitLine, icc, mae, panelistMae, pearson, qwk } from './modules/evaluation/metrics.ts';
import { calibrate } from './modules/evaluation/calibration.ts';
import { EVALUATION_SCHEMA, VERDICT_FIELD_SCHEMA } from './modules/evaluation/parse.ts';
import { evaluateConceptPaper } from './modules/evaluation/service.ts';
import { SECTIONS, VERDICT_BANDS, type ConceptPaper, type RatedExample, type Verdict } from './modules/evaluation/types.ts';
import { overlap } from './modules/similarity/service.ts';
import { HttpError } from './shared/http.ts';
import { createOllamaClient, type LlmClient } from './shared/ollama.ts';
import { readSheets, resultsFile } from './shared/workbook.ts';

// quotes: [found in the paper, given], over strengths and weaknesses with a quote (older results files don't have it).
type Result = { score: number; writtenScore?: number; verdict: Verdict; seconds: number; model: string; quotes?: [number, number] } | { error: string };

const VERSIONS = ['v0', 'v1', 'v2', 'v0+cal', 'v3', 'v0+tobit'];
/** Calibrated versions and the version whose saved scores they recalibrate. */
const CALIBRATES: Record<string, string> = { 'v0+cal': 'v0', v3: 'v2', 'v0+tobit': 'v0' };
/** Rated papers shown per prompt in v1, and how much of each is kept so the prompt fits the context window. */
const EXAMPLES = 2;
const EXAMPLE_CHARS = { problem: 900, objectives: 700, comments: 400 };

// An optional label keeps runs with a changed prompt apart, e.g. `v0 reworded` (see prompts/README.md).
// --papers=ID,ID scores only those papers, for a quick exploratory check; the report then covers only them.
const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--papers='))?.slice('--papers='.length).split(',');
// --report only reports the saved results: no model calls, unsaved papers count as not scored.
const reportOnly = args.includes('--report');
// --verdict-field asks for the fine-tuned model's answer shape (SPEC "Fine-tuned Qwen comparison"): a verdict before the score.
const verdictField = args.includes('--verdict-field');
const [workbook, version = 'v0', label] = args.filter((a) => !a.startsWith('--'));
// A CSV pair is named without its suffix (see readSheets), so check the file it reads first.
// The verdict-field answer has a different shape, so it must not land in a plain run's results file.
if (verdictField && !label) {
  console.error('--verdict-field needs a label (e.g. `v0 qlora --verdict-field`), so its results stay apart from a plain run.');
  process.exit(1);
}
if (!workbook || !existsSync(/\.xlsx$/i.test(workbook) ? workbook : `${workbook}_concept_papers.csv`) || !VERSIONS.includes(version)) {
  console.error(`Usage: npm run evaluate -- <rated_papers_2025.xlsx | datasets/final/rated_papers_2026> [${VERSIONS.join('|')}] [label]`);
  process.exit(1);
}

const config = loadConfig();
const { papers, ratings } = readSheets(workbook);
const scoredBy = CALIBRATES[version] ?? version;
// One file per version, model and label (e.g. results/rated_papers_2025.v0.qwen3.5-9b.reworded.json), so they can be compared.
const resultsPath = resultsFile(workbook, `${scoredBy}.${config.ollamaModel.replace(':', '-')}${label ? `.${label}` : ''}`);
const results: Record<string, Result> = existsSync(resultsPath) ? JSON.parse(readFileSync(resultsPath, 'utf8')) : {};
const responsesPath = resultsPath.replace(/\.json$/, '.responses.json');
const responses: Record<string, { prompt: string; response: string }> = existsSync(responsesPath) ? JSON.parse(readFileSync(responsesPath, 'utf8')) : {};
// Wraps the client to keep the scoring call's prompt and accepted answer (the last one asked), and to swap in the
// verdict-field schema. The duplicate check's calls pass through unchanged.
const ollama = createOllamaClient(config.ollamaUrl, config.ollamaModel);
let scoringCall: { prompt: string; response: string } | undefined;
const llm: LlmClient = async (request) => {
  const scoring = request.schema === EVALUATION_SCHEMA;
  const response = await ollama(scoring && verdictField ? { ...request, schema: VERDICT_FIELD_SCHEMA } : request);
  if (scoring) scoringCall = { prompt: request.prompt, response };
  return response;
};
const deps = { db: openDatabase(config.dbPath), llm, model: config.ollamaModel };

const scoresByPaper = new Map<string, number[]>();
const disapprovedOnly = new Set<string>();
for (const r of ratings) {
  if (r.final_score !== '') scoresByPaper.set(r.paper_id, [...(scoresByPaper.get(r.paper_id) ?? []), Number(r.final_score)]);
  else if (r.verdict === 'Disapproved') disapprovedOnly.add(r.paper_id);
}
// The panel's average can have decimals (95.5), which computeVerdict rejects; the bands still apply.
const band = (score: number): Verdict => VERDICT_BANDS.find((b) => score >= b.minScore)!.verdict;
const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()} …` : text);
// The sections an abstract usually covers, as in the app's idea check.
const about = (r: Record<string, string>) => [r.title, r.topic, r.technical_description, r.problem, r.objectives].join(' ');
// Old-workbook comments include placeholders ("x", "/x", "Same as R") that tell the model nothing.
const meaningful = (c: string) => c.replace(/[^a-z]/gi, '').length >= 4 && !/^same as/i.test(c);

/** v1: the EXAMPLES rated papers most similar to paper `id`, by word overlap. Never the paper itself. */
function examplesFor(id: string): RatedExample[] {
  const self = about(papers.find((p) => p.paper_id === id)!);
  return papers
    .filter((p) => p.paper_id !== id && (scoresByPaper.has(p.paper_id) || disapprovedOnly.has(p.paper_id)))
    .map((p) => ({ p, similarity: overlap(self, about(p)) }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, EXAMPLES)
    .map(({ p }) => {
      const scores = scoresByPaper.get(p.paper_id);
      const comments = [...new Set(ratings.filter((r) => r.paper_id === p.paper_id).map((r) => r.recommendations).filter(meaningful))];
      return {
        title: p.title,
        problem: cut(p.problem, EXAMPLE_CHARS.problem),
        objectives: cut(p.objectives, EXAMPLE_CHARS.objectives),
        outcome: scores
          ? `average score ${average(scores).toFixed(1)} from ${scores.length} panelist${scores.length > 1 ? 's' : ''} (${band(average(scores))})`
          : 'Disapproved (the Rating Sheet records no score for Disapproved papers; it means below 75)',
        comments: cut(comments.join('; '), EXAMPLE_CHARS.comments),
      };
    });
}

// 1. Score every paper not already scored.
const toScore = only ? papers.filter((p) => only.includes(p.paper_id)) : papers;
if (only && toScore.length !== only.length) throw new Error(`Not in the workbook: ${only.filter((id) => !papers.some((p) => p.paper_id === id)).join(', ')}`);
for (const [i, row] of toScore.entries()) {
  const id = row.paper_id;
  if (results[id] || reportOnly) continue;
  if (CALIBRATES[version]) throw new Error(`${id} has no ${scoredBy} result yet; run version ${scoredBy} first.`);
  // Papers whose program the files don't state are scored as BSCS, the program of nearly all rated papers.
  const program: Program = PROGRAMS.includes(row.program as Program) ? (row.program as Program) : 'BSCS';
  const paper = Object.fromEntries(SECTIONS.map(({ key }) => [key, row[key] ?? ''])) as ConceptPaper;
  process.stdout.write(`[${i + 1}/${toScore.length}] ${id} … `);
  const started = Date.now();
  scoringCall = undefined;
  try {
    const r = await evaluateConceptPaper(deps, paper, program, { examples: scoredBy === 'v0' ? [] : examplesFor(id), weightScore: scoredBy === 'v2' });
    const quoted = [...r.strengths, ...r.weaknesses].filter((f) => f.evidence.trim());
    results[id] = { score: r.finalScore, writtenScore: r.writtenScore, verdict: r.verdict, seconds: Math.round((Date.now() - started) / 1000), model: deps.model, quotes: [quoted.filter((f) => f.evidenceFound).length, quoted.length] };
    responses[id] = scoringCall!;
    writeFileSync(responsesPath, JSON.stringify(responses, null, 1));
    console.log(`${r.finalScore}${r.writtenScore !== undefined ? ` (written ${r.writtenScore})` : ''} ${r.verdict} (${results[id].seconds} s)`);
  } catch (e) {
    // 503 = Ollama is down: stop, a rerun continues from here. 502 (unreadable twice) isn't saved, so a rerun retries it.
    if (!(e instanceof HttpError) || e.status === 503) throw e;
    console.log(`not scored: ${e.message}`);
    if (e.status !== 422) continue;
    results[id] = { error: e.message };
  }
  writeFileSync(resultsPath, JSON.stringify(results, null, 1));
}

// 2. Compare with the panel.
const espa = (id: string) => {
  const r = results[id];
  return r && 'score' in r ? r : null;
};

// Scored papers: the panel's score is the panelists' average, its verdict the band that average falls in.
let scored = [...scoresByPaper].filter(([id]) => espa(id)).map(([id, s]) => ({ id, panel: average(s), espa: espa(id)!.score }));
let verdictOnly = [...disapprovedOnly].filter((id) => !scoresByPaper.has(id) && espa(id)).map((id) => ({ id, espa: espa(id)!.score }));

// Calibrated versions (SPEC rule 1, leave-one-out): each scored paper is predicted by the line fitted on the other
// scored papers; Disapproved papers, which have no score to fit on, by the line fitted on all scored papers.
let calibration = '';
if (version === 'v0+tobit') {
  // The 23 papers the line was fitted on get their leave-one-out score (npm run calibrate); any other paper, such as the
  // 2025 papers with only the old workbook's sections, was never fitted on and gets the app's line.
  const { leaveOneOut } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'datasets', 'results', 'calibration.tobit.json'), 'utf8')) as {
    leaveOneOut: Record<string, { raw: number; calibrated: number }>;
  };
  const tobit = (id: string, raw: number) => {
    const loo = leaveOneOut[id];
    if (loo && loo.raw !== raw) throw new Error(`${id}: raw score ${raw} differs from the calibration's ${loo.raw}; rerun npm run calibrate`);
    return loo ? loo.calibrated : calibrate(raw).score;
  };
  scored = scored.map((x) => ({ ...x, espa: tobit(x.id, x.espa) }));
  verdictOnly = verdictOnly.map((x) => ({ ...x, espa: tobit(x.id, x.espa) }));
  const fitted = [...scored, ...verdictOnly].filter((x) => leaveOneOut[x.id]).length;
  calibration = `\nTrained calibration: ${fitted} papers leave-one-out (fitted on), the others by the app's line`;
} else if (CALIBRATES[version]) {
  const apply = ({ a, b }: { a: number; b: number }, x: number) => Math.min(100, Math.max(0, a * x + b));
  const all = fitLine(scored.map((x) => x.espa), scored.map((x) => x.panel));
  scored = scored.map((x) => {
    const rest = scored.filter((o) => o.id !== x.id);
    return { ...x, espa: apply(fitLine(rest.map((o) => o.espa), rest.map((o) => o.panel)), x.espa) };
  });
  verdictOnly = verdictOnly.map((x) => ({ ...x, espa: apply(all, x.espa) }));
  calibration = `\nCalibration (fitted on all ${scored.length} scored papers): panel ≈ ${all.a.toFixed(2)} × ESPA + ${all.b.toFixed(1)}`;
}
const notScored = papers.map((p) => p.paper_id).filter((id) => !espa(id));

const fmt = (x: number, digits = 2) => (Number.isFinite(x) ? x.toFixed(digits) : 'n/a');
const withCi = (value: number, ci: [number, number], digits = 2) => `${fmt(value, digits)}  [95% CI ${fmt(ci[0], digits)} to ${fmt(ci[1], digits)}]`;
const P = (s: typeof scored) => s.map((x) => x.panel);
const E = (s: typeof scored) => s.map((x) => x.espa);
const panelMean = P(scored).reduce((a, b) => a + b, 0) / scored.length;
const verdictItems = [
  ...scored.map((x) => ({ id: x.id, agrees: band(x.espa) === band(x.panel) })),
  ...verdictOnly.map((x) => ({ id: x.id, agrees: band(x.espa) === 'Disapproved' })),
];
// Papers with a folder (year-program-folder, e.g. 2025-CS-01) have the original file's full text; 2025-NN papers
// only the sections typed into the old workbook.
const fromFolder = (id: string) => /^\d{4}-[A-Z]+-\d+$/.test(id);
const bySource = (folder: boolean) => verdictItems.filter((v) => fromFolder(v.id) === folder).map((v) => v.agrees);
const share = (xs: boolean[]) => xs.filter(Boolean).length / xs.length;
// Pass/fail (75 and up passes) against a baseline that only measures how long the paper is. If ESPA can't beat it,
// it may be judging length and completeness rather than quality.
const passFail = [...scored.map((x) => ({ id: x.id, pass: x.panel >= 75, espa: x.espa })), ...verdictOnly.map((x) => ({ id: x.id, pass: false, espa: x.espa }))];
const length = (id: string) => SECTIONS.reduce((n, { key }) => n + (papers.find((p) => p.paper_id === id)?.[key] ?? '').length, 0);
const passFailLine = (items: typeof passFail) =>
  `ESPA ${items.filter((x) => x.espa >= 75 === x.pass).length} of ${items.length}; length only ${cutoffBaseline(items.map((x) => length(x.id)), items.map((x) => x.pass))} of ${items.length}`;
const groups = [...scoresByPaper.values()];
const seconds = Object.values(results).flatMap((r) => ('seconds' in r ? [r.seconds] : []));
const models = [...new Set(Object.values(results).flatMap((r) => ('model' in r ? [r.model] : [])))];

console.log(`
ESPA vs. the panel — ${basename(workbook)}, version ${version}, model ${models.join(', ')}${calibration}
Papers: ${scored.length} with panel scores, ${verdictOnly.length} Disapproved without a score, ${notScored.length} not scored by ESPA${notScored.length ? ` (${notScored.join(', ')})` : ''}

Scored papers (n = ${scored.length})
  MAE                ${withCi(mae(E(scored), P(scored)), bootstrap(scored, (s) => mae(E(s), P(s))))} points
  Pearson r          ${withCi(pearson(E(scored), P(scored)), bootstrap(scored, (s) => pearson(E(s), P(s))))}
  QWK                ${withCi(qwk(E(scored), P(scored)), bootstrap(scored, (s) => qwk(E(s), P(s))))}
  Baseline MAE       ${fmt(mae(P(scored).map(() => panelMean), P(scored)))} points (always predicting the panel's mean, ${fmt(panelMean, 1)}); ESPA must beat this

Verdicts (n = ${verdictItems.length})
  Agreement          ${withCi(share(verdictItems.map((v) => v.agrees)) * 100, bootstrap(verdictItems.map((v) => v.agrees), share).map((x) => x * 100) as [number, number], 0)} %
  By text source     original files (2025-CS-NN): ${bySource(true).filter(Boolean).length} of ${bySource(true).length}; old workbook sections only (2025-NN): ${bySource(false).filter(Boolean).length} of ${bySource(false).length}
  Disapproved papers scored below 75 by ESPA: ${verdictOnly.filter((x) => x.espa < 75).length} of ${verdictOnly.length}
  Pass/fail          ${passFailLine(passFail)}
  Pass/fail, original files only   ${passFailLine(passFail.filter((x) => fromFolder(x.id)))}
                     (length only: pass when the paper is longer than a cutoff fitted on the other papers; ESPA must beat this)

Panelist to panelist (the realistic best; papers with 2+ scores: ${groups.filter((g) => g.length >= 2).length})
  MAE                ${fmt(panelistMae(groups))} points
  ICC(1,1)           ${fmt(icc(groups))} (one-way random, absolute agreement, single rater)

Time per paper: ${seconds.length ? `${fmt(seconds.reduce((a, b) => a + b, 0) / seconds.length, 0)} s average, ${Math.max(...seconds)} s slowest` : 'n/a'}

Per paper (panel average → ESPA):
${scored.map((x) => `  ${x.id}  ${fmt(x.panel, 1)} → ${fmt(x.espa, 1)}`).join('\n')}
${verdictOnly.map((x) => `  ${x.id}  Disapproved → ${fmt(x.espa, 1)}`).join('\n')}

Version ${version} (SPEC "Versions to compare"). With this few papers the intervals are wide; see SPEC "Minimum size".`);
