// Runs the duplicate test pre-registered in SPEC ("Chapter 4 trials"): the exact and own-thesis cases, which need no
// human input. Each case goes to the title check and the idea check (`checkDuplicates`), not the scoring call.
// Usage: npm run duplicate-test   (needs LibreOffice to read the 2025 workbook, and Ollama running)
// Each case's result is saved as it finishes to datasets/results/duplicate-test.<model>.json, so a rerun resumes.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { checkDuplicates, type DuplicateCheck } from './modules/evaluation/service.ts';
import { SECTIONS, type ConceptPaper } from './modules/evaluation/types.ts';
import { DUPLICATE_THRESHOLD, importResearch, parseResearchCsv } from './modules/similarity/service.ts';
import { createOllamaClient } from './shared/ollama.ts';
import { readSheets, resultsFile } from './shared/workbook.ts';

const DATASETS = join(import.meta.dirname, '..', 'datasets');
/** SPEC: 2025 concept papers and the 2026 thesis each became, found by title. */
const OWN_THESIS: [paper: string, code: string][] = [['2025-CS-01', '2026-CS4B-05'], ['2025-CS-03', '2026-CS4B-07'], ['2025-49', '2026-IT4E-EW05']];
const EXACT_COUNT = 10;

type Case = { id: string; type: 'exact' | 'own_thesis'; expected: string; paper: ConceptPaper };

const config = loadConfig();
const research = parseResearchCsv(readFileSync(join(DATASETS, 'final', 'past_research_2026.csv'), 'utf8'));
const rated = readSheets(join(DATASETS, 'rated_papers_2025.xlsx')).papers;
const blank = Object.fromEntries(SECTIONS.map(({ key }) => [key, ''])) as ConceptPaper;

// SPEC: the exact cases are the first 10 codes sorted by SHA-256 of `<code>ch4-2026-10-27`; title and abstract copied as is.
const sha = (code: string) => createHash('sha256').update(`${code}ch4-2026-10-27`).digest('hex');
const exact = [...research].sort((a, b) => sha(a.code).localeCompare(sha(b.code))).slice(0, EXACT_COUNT);
const cases: Case[] = [
  ...exact.map((r): Case => ({ id: `exact|${r.code}`, type: 'exact', expected: r.code, paper: { ...blank, title: r.title, technical_description: r.abstract } })),
  ...OWN_THESIS.map(([id, code]): Case => {
    const row = rated.find((r) => r.paper_id === id) ?? fail(`${id} is not in the rated papers`);
    return { id: `own_thesis|${id}`, type: 'own_thesis', expected: code, paper: Object.fromEntries(SECTIONS.map(({ key }) => [key, row[key] ?? ''])) as ConceptPaper };
  }),
];
function fail(message: string): never {
  throw new Error(message);
}

const db = openDatabase(':memory:');
importResearch(db, research);
const deps = { db, llm: createOllamaClient(config.ollamaUrl, config.ollamaModel) };
const resultsPath = resultsFile('duplicate-test', config.ollamaModel.replace(':', '-'));
const saved: Record<string, DuplicateCheck & { seconds: number }> = existsSync(resultsPath) ? JSON.parse(readFileSync(resultsPath, 'utf8')) : {};

// 1. Run every case not already saved (a 503 from Ollama stops the batch).
for (const [i, c] of cases.entries()) {
  if (saved[c.id]) continue;
  process.stdout.write(`[${i + 1}/${cases.length}] ${c.id} … `);
  const started = Date.now();
  saved[c.id] = { ...(await checkDuplicates(deps, c.paper)), seconds: Math.round((Date.now() - started) / 1000) };
  console.log(`${saved[c.id].warnings.length} warning(s) (${saved[c.id].seconds} s)`);
  writeFileSync(resultsPath, JSON.stringify(saved, null, 1));
}

// 2. Per case: what each check said about the expected thesis, and the SPEC pass rule.
console.log('\ncase                            title %  shortlisted  severity  other warnings  pass');
const passes: Record<Case['type'], number> = { exact: 0, own_thesis: 0 };
for (const c of cases) {
  const r = saved[c.id];
  const title = r.similarTitles.find((t) => t.code === c.expected)?.similarityPercent ?? 0;
  const rank = r.shortlist.findIndex((s) => s.code === c.expected);
  const overlap = r.warnings.find((w) => w.kind === 'research-overlap' && w.code === c.expected);
  const severity = overlap && 'severity' in overlap ? overlap.severity : r.warnings.some((w) => w.kind === 'research-check-unavailable') ? 'unavailable' : 'none';
  const others = [...new Set(r.warnings.flatMap((w) => ('code' in w && w.code !== c.expected ? [w.code] : [])))];
  const titleHit = title >= DUPLICATE_THRESHOLD * 100;
  const pass = c.type === 'exact' ? titleHit && severity === 'high' : titleHit || severity === 'medium' || severity === 'high';
  if (pass) passes[c.type]++;
  console.log(`${c.id.padEnd(32)}${String(title).padStart(7)}  ${(rank < 0 ? 'no' : `yes (#${rank + 1})`).padEnd(11)}  ${severity.padEnd(8)}  ${(others.join(', ') || '—').padEnd(14)}  ${pass ? 'yes' : 'no'}`);
}
const count = (type: Case['type']) => cases.filter((c) => c.type === type).length;
console.log(`\nPassed: exact ${passes.exact} of ${count('exact')}, own thesis ${passes.own_thesis} of ${count('own_thesis')}`);
