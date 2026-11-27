// Comparison pilot (SPEC "Comparison pilot"): can Qwen tell which of two rated papers the panel rated higher?
// Usage: npm run compare-pilot -- datasets/rated_papers_2025.xlsx   (needs LibreOffice and Ollama running)
// Each answer is saved as it finishes to datasets/results/<workbook>.pilot.<model>.json, so an interrupted run picks up where
// it stopped.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadConfig } from './config.ts';
import { buildComparisonPrompt, COMPARISON_SCHEMA } from './modules/evaluation/prompt.ts';
import { SECTIONS, type ConceptPaper } from './modules/evaluation/types.ts';
import { createOllamaClient } from './shared/ollama.ts';
import { readSheets, resultsFile } from './shared/workbook.ts';

/**
 * Fixed before running (SPEC "Comparison pilot"); the higher-rated paper first. Disapproved papers are full-text
 * folder papers only, most of which V0 scored 78 like the approved ones; the old workbook's are short enough that
 * length alone would give them away. Scored pairs differ by 5+ points, beyond the panelists' ~3-point spread.
 */
const PAIRS: [string, string][] = [
  ['2025-CS-08', '2025-CS-10'], // 97.5 vs Disapproved
  ['2025-CS-01', '2025-CS-13'], // 95.5 vs Disapproved
  ['2025-CS-05', '2025-CS-23'], // 95.0 vs Disapproved
  ['2025-CS-03', '2025-CS-07'], // 92.0 vs Disapproved
  ['2025-CS-16', '2025-CS-09'], // 90.0 vs Disapproved
  ['2025-49', '2025-CS-14'], // 85.0 vs Disapproved
  ['2025-CS-08', '2025-49'], // 97.5 vs 85.0
  ['2025-CS-08', '2025-CS-16'], // 97.5 vs 90.0
  ['2025-CS-01', '2025-CS-16'], // 95.5 vs 90.0
  ['2025-CS-03', '2025-49'], // 92.0 vs 85.0
];
/** The longest pair is ~12,000 tokens of paper text, over the 12,288 used for one paper. */
const CONTEXT_TOKENS = 16384;

type Answer = { stronger: 'A' | 'B'; reasons: string; seconds: number };

const [workbook] = process.argv.slice(2);
if (!workbook || !existsSync(workbook)) {
  console.error('Usage: npm run compare-pilot -- <rated_papers_2025.xlsx>');
  process.exit(1);
}
const config = loadConfig();
const llm = createOllamaClient(config.ollamaUrl, config.ollamaModel, CONTEXT_TOKENS);
const { papers } = readSheets(workbook);
const paper = (id: string) => {
  const row = papers.find((p) => p.paper_id === id);
  if (!row) throw new Error(`${id} is not in the workbook`);
  return Object.fromEntries(SECTIONS.map(({ key }) => [key, row[key] ?? ''])) as ConceptPaper;
};
const resultsPath = resultsFile(workbook, `pilot.${config.ollamaModel.replace(':', '-')}`);
const results: Record<string, Answer> = existsSync(resultsPath) ? JSON.parse(readFileSync(resultsPath, 'utf8')) : {};

// 1. Ask every pair in both orders; the key names paper A first.
const calls = PAIRS.flatMap(([hi, lo]) => [[hi, lo], [lo, hi]]);
for (const [i, [a, b]] of calls.entries()) {
  const key = `${a} vs ${b}`;
  if (results[key]) continue;
  process.stdout.write(`[${i + 1}/${calls.length}] ${key} … `);
  const started = Date.now();
  const { stronger, reasons } = JSON.parse(await llm({ prompt: buildComparisonPrompt(paper(a), paper(b)), schema: COMPARISON_SCHEMA }));
  results[key] = { stronger, reasons, seconds: Math.round((Date.now() - started) / 1000) };
  console.log(`${stronger === 'A' ? a : b} (${results[key].seconds} s)`);
  writeFileSync(resultsPath, JSON.stringify(results, null, 1));
}

// 2. Report against the thresholds fixed in SPEC.
const winner = (a: string, b: string) => (results[`${a} vs ${b}`].stronger === 'A' ? a : b);
const rows = PAIRS.map(([hi, lo], i) => ({ hi, lo, kind: i < 6 ? 'vs Disapproved' : 'both scored', first: winner(hi, lo), second: winner(lo, hi) }));
const right = (rs: typeof rows) => rs.reduce((n, r) => n + Number(r.first === r.hi) + Number(r.second === r.hi), 0);
const flips = rows.filter((r) => r.first !== r.second).length;
const firstPicked = Object.values(results).filter((r) => r.stronger === 'A').length;
const passes = flips <= 3 && right(rows) >= 15;
const byKind = (kind: string) => rows.filter((r) => r.kind === kind);

console.log(`
Comparison pilot — ${workbook}, model ${config.ollamaModel}
  Higher-rated paper chosen   ${right(rows)} of ${calls.length} answers (vs Disapproved: ${right(byKind('vs Disapproved'))} of 12; both scored: ${right(byKind('both scored'))} of 8)
  Answer changed with order   ${flips} of ${PAIRS.length} pairs
  Paper shown first chosen    ${firstPicked} of ${calls.length} answers
  Time per answer             ${Math.round(Object.values(results).reduce((t, r) => t + r.seconds, 0) / calls.length)} s average

  ${passes ? 'PASS' : 'FAIL'}: needs the higher-rated paper in 15+ of 20 answers and at most 3 of 10 pairs changing with order.

Per pair (higher-rated first; winner when shown first / shown second):
${rows.map((r) => `  ${r.hi} vs ${r.lo} (${r.kind}): ${r.first === r.hi ? 'right' : 'wrong'} / ${r.second === r.hi ? 'right' : 'wrong'}`).join('\n')}`);
