// Runs the Chapter 4 trials pre-registered in SPEC ("Chapter 4 trials"): repeatability, quotes found, program
// awareness, and the feedback runs for checking ESPA against the panel's critiques.
// Usage: npm run trials   (needs LibreOffice to read the 2025 workbook, and Ollama running)
// Each run's full result is saved as it finishes to datasets/results/trials.<model>.json, so an interrupted batch picks
// up where it stopped. Past research is only datasets/final/past_research_2026.csv, in an in-memory database.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { PROGRAMS, type Program } from './modules/auth/types.ts';
import { evaluateConceptPaper } from './modules/evaluation/service.ts';
import { SECTIONS, type ConceptPaper, type EvaluationResult } from './modules/evaluation/types.ts';
import { importResearch, parseResearchCsv } from './modules/similarity/service.ts';
import { parseCsv } from './shared/csv.ts';
import { HttpError } from './shared/http.ts';
import { createOllamaClient } from './shared/ollama.ts';
import { readSheets, resultsFile } from './shared/workbook.ts';

const DATASETS = join(import.meta.dirname, '..', 'datasets');
/** SPEC: 2 Approved, 2 Approved with Revisions, 1 Disapproved, each 3× under its own program and 1× under each other. */
const TRIAL_PAPERS = ['2026-IT-02', '2026-IT-01', '2026-CS-01', '2026-IT-03', '2026-IT-04'];
const REPEATS = 3;
/** SPEC: papers with recorded panel critiques, in the fixed order whose next paper is the control. */
const CRITIQUE_ORDER = ['2026-CS-01', '2026-CS-03', '2025-CS-01', '2025-CS-17', '2025-CS-18', '2025-CS-20', '2025-CS-21'];

type Run = { id: string; paper: string; program: Program; repeat: number };
type Saved = { paper: string; program: Program; repeat: number; seconds: number; result: EvaluationResult } | { paper: string; program: Program; repeat: number; error: string };

const config = loadConfig();
const rows = [...readSheets(join(DATASETS, 'final', 'rated_papers_2026')).papers, ...readSheets(join(DATASETS, 'rated_papers_2025.xlsx')).papers];
const row = (id: string) => rows.find((r) => r.paper_id === id) ?? fail(`${id} is not in the rated papers`);
// Papers whose program the files don't state are BSCS, the program of nearly all rated papers (as in evaluate.ts).
const ownProgram = (id: string): Program => (PROGRAMS.includes(row(id).program as Program) ? (row(id).program as Program) : 'BSCS');
const toPaper = (id: string) => Object.fromEntries(SECTIONS.map(({ key }) => [key, row(id)[key] ?? ''])) as ConceptPaper;
function fail(message: string): never {
  throw new Error(message);
}

const runs: Run[] = [];
const add = (paper: string, program: Program, repeat: number) => runs.push({ id: `${paper}|${program}|${repeat}`, paper, program, repeat });
for (const paper of TRIAL_PAPERS) {
  for (let r = 1; r <= REPEATS; r++) add(paper, ownProgram(paper), r);
  for (const program of PROGRAMS) if (program !== ownProgram(paper)) add(paper, program, 1);
}
for (const paper of CRITIQUE_ORDER) if (!TRIAL_PAPERS.includes(paper)) add(paper, ownProgram(paper), 1);

const db = openDatabase(':memory:');
importResearch(db, parseResearchCsv(readFileSync(join(DATASETS, 'final', 'past_research_2026.csv'), 'utf8')));
const deps = { db, llm: createOllamaClient(config.ollamaUrl, config.ollamaModel), model: config.ollamaModel };
const resultsPath = resultsFile('trials', config.ollamaModel.replace(':', '-'));
const saved: Record<string, Saved> = existsSync(resultsPath) ? JSON.parse(readFileSync(resultsPath, 'utf8')) : {};

// 1. Run everything not already saved.
for (const [i, run] of runs.entries()) {
  if (saved[run.id]) continue;
  process.stdout.write(`[${i + 1}/${runs.length}] ${run.id} … `);
  const started = Date.now();
  try {
    const result = await evaluateConceptPaper(deps, toPaper(run.paper), run.program);
    const seconds = Math.round((Date.now() - started) / 1000);
    saved[run.id] = { paper: run.paper, program: run.program, repeat: run.repeat, seconds, result };
    console.log(`${result.finalScore} ${result.verdict} (${seconds} s)`);
  } catch (e) {
    // As in evaluate.ts: 503 (Ollama down) stops the batch; 502 (unreadable twice) isn't saved, so a rerun retries it.
    if (!(e instanceof HttpError) || e.status === 503) throw e;
    console.log(`not scored: ${e.message}`);
    if (e.status !== 422) continue;
    saved[run.id] = { paper: run.paper, program: run.program, repeat: run.repeat, error: e.message };
  }
  writeFileSync(resultsPath, JSON.stringify(saved, null, 1));
}

const result = (id: string) => {
  const s = saved[id];
  return s && 'result' in s ? s.result : null;
};
const missing = runs.filter((r) => !result(r.id));
if (missing.length) console.log(`\nNot scored yet: ${missing.map((r) => r.id).join(', ')}; rerun to retry.`);

// A seeded shuffle, so the coding and matching sheets come out the same on every rerun.
function shuffled<T>(items: T[], seed: string): T[] {
  let h = [...seed].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0, 2166136261);
  const random = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0), (h >>> 0) / 2 ** 32);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const csvField = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
const writeCsv = (file: string, header: string[], data: (string | number)[][]) =>
  writeFileSync(join(DATASETS, 'results', file), [header, ...data].map((r) => r.map(csvField).join(',')).join('\n') + '\n');

// 2. Repeatability (Table T8).
console.log('\nRepeatability (same paper, own program, 3 runs)');
for (const paper of TRIAL_PAPERS) {
  const rs = [1, 2, 3].map((r) => result(`${paper}|${ownProgram(paper)}|${r}`));
  const scores = rs.map((r) => r?.finalScore ?? '—');
  const same = (xs: unknown[]) => (rs.every(Boolean) ? (new Set(xs).size === 1 ? 'yes' : 'no') : '—');
  console.log(`  ${paper}  ${scores.join(' / ')}  same score: ${same(scores)}  same verdict: ${same(rs.map((r) => r?.verdict))}`);
}

// 3. Quotes found: non-empty quotes only (an empty quote means the weakness is about something missing).
console.log('\nQuotes found in the paper (non-empty quotes, strengths and weaknesses)');
const quoteShare = (ids: string[]) => {
  const findings = ids.flatMap((id) => [...(result(id)?.strengths ?? []), ...(result(id)?.weaknesses ?? [])]).filter((f) => f.evidence.trim());
  return `${findings.filter((f) => f.evidenceFound).length} of ${findings.length}`;
};
for (const paper of [...new Set(runs.map((r) => r.paper))]) console.log(`  ${paper}  ${quoteShare(runs.filter((r) => r.paper === paper).map((r) => r.id))}`);
console.log(`  all runs  ${quoteShare(runs.map((r) => r.id))}`);

// 4. Program awareness: score and verdict per program, plus a blind coding sheet (no paper or program shown).
console.log('\nScore and verdict by program (own program: first run)');
for (const paper of TRIAL_PAPERS) {
  const cells = PROGRAMS.map((p) => {
    const r = result(`${paper}|${p}|1`);
    return `${p}${p === ownProgram(paper) ? '*' : ''} ${r ? `${r.finalScore} ${r.verdict}` : '—'}`;
  });
  console.log(`  ${paper}  ${cells.join('   ')}`);
}
const awarenessRuns = TRIAL_PAPERS.flatMap((paper) => PROGRAMS.map((p) => `${paper}|${p}|1`)).filter((id) => result(id));
const weaknessRows = shuffled(awarenessRuns.flatMap((id) => result(id)!.weaknesses.map((w) => ({ id, text: w.point }))), 'coding-2026-10-27');
writeCsv('trials.coding.csv', ['row', 'weakness', 'code (BSCS / BSIT / MIT / general)'], weaknessRows.map((w, i) => [i + 1, w.text, '']));
writeCsv('trials.coding-key.csv', ['row', 'run'], weaknessRows.map((w, i) => [i + 1, w.id]));
console.log(`  Blind coding sheet: datasets/results/trials.coding.csv (${weaknessRows.length} weaknesses; the key is in trials.coding-key.csv, don't open it before coding)`);

// 5. Feedback against the panel's critiques: matching sheet, once the human's critique list exists (SPEC, Task 15).
const critiquesPath = join(DATASETS, 'final', 'panel_critiques.csv');
if (!existsSync(critiquesPath)) {
  console.log('\nFeedback matching sheet: skipped until datasets/final/panel_critiques.csv exists.');
} else {
  const critiques = parseCsv(readFileSync(critiquesPath, 'utf8'));
  const listed = CRITIQUE_ORDER.filter((p) => critiques.some((c) => c.paper_id === p) && result(`${p}|${ownProgram(p)}|1`));
  const feedback = (paper: string) => {
    const r = result(`${paper}|${ownProgram(paper)}|1`)!;
    return [...r.weaknesses.map((w) => `- ${w.point}`), ...r.improvementPlan.map((s) => `- ${s}`)].join('\n');
  };
  const pairs = listed.flatMap((paper, i) => {
    const control = listed[(i + 1) % listed.length];
    return critiques.filter((c) => c.paper_id === paper).flatMap((c) => [
      { critique: c.critique, feedbackOf: paper, key: `${paper}|${c.critique_id}|own` },
      { critique: c.critique, feedbackOf: control, key: `${paper}|${c.critique_id}|control:${control}` },
    ]);
  });
  const sheet = shuffled(pairs, 'matching-2026-10-27');
  writeCsv('feedback_matching.csv', ['row', 'panel critique', 'feedback list', 'raised? (yes / no)'], sheet.map((p, i) => [i + 1, p.critique, feedback(p.feedbackOf), '']));
  writeCsv('feedback_matching-key.csv', ['row', 'key'], sheet.map((p, i) => [i + 1, p.key]));
  console.log(`\nFeedback matching sheet: datasets/results/feedback_matching.csv (${sheet.length} rows from ${listed.length} papers; key in feedback_matching-key.csv)`);
}

const seconds = Object.values(saved).flatMap((s) => ('seconds' in s ? [s.seconds] : [])).sort((a, b) => a - b);
if (seconds.length) console.log(`\nTime per run: median ${seconds[Math.floor(seconds.length / 2)]} s, ${seconds[0]}–${seconds.at(-1)} s (${seconds.length} runs)`);
