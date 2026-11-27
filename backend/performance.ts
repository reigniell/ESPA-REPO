// Measures RQ5's inference efficiency on the machine it runs on: the time for one full evaluation and the RAM the
// model takes. Run it on the deployment laptop; on any other machine the numbers describe that machine.
// Usage: npm run performance [paper-id]   (default 2026-IT-01; Ollama running, nothing else using it)
// Saves datasets/results/performance.<hostname>.json with the hardware, so results from different machines don't mix.
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { evaluateConceptPaper } from './modules/evaluation/service.ts';
import { SECTIONS, type ConceptPaper } from './modules/evaluation/types.ts';
import { PROGRAMS, type Program } from './modules/auth/types.ts';
import { importResearch, parseResearchCsv } from './modules/similarity/service.ts';
import { CONTEXT_TOKENS, createOllamaClient } from './shared/ollama.ts';
import { readSheets, resultsFile } from './shared/workbook.ts';

const DATASETS = join(import.meta.dirname, '..', 'datasets');
const paperId = process.argv[2] ?? '2026-IT-01';
const config = loadConfig();
const row = readSheets(join(DATASETS, 'final', 'rated_papers_2026')).papers.find((r) => r.paper_id === paperId);
if (!row) throw new Error(`${paperId} is not in the 2026 rated papers`);
const paper = Object.fromEntries(SECTIONS.map(({ key }) => [key, row[key] ?? ''])) as ConceptPaper;
const program: Program = PROGRAMS.includes(row.program as Program) ? (row.program as Program) : 'BSCS';

const db = openDatabase(':memory:');
importResearch(db, parseResearchCsv(readFileSync(join(DATASETS, 'final', 'past_research_2026.csv'), 'utf8')));
const gb = (bytes: number) => Math.round((bytes / 2 ** 30) * 10) / 10;
const usedRam = () => os.totalmem() - os.freemem();

// What Ollama has loaded: total size and how much of it sits in GPU memory (0 means CPU only).
async function loaded() {
  const { models } = (await (await fetch(`${config.ollamaUrl}/api/ps`)).json()) as { models: { name: string; size: number; size_vram: number }[] };
  return models.find((m) => m.name === config.ollamaModel) ?? null;
}

// Unload the model, then load it, so RAM "before" is without it and the timing below is one evaluation only.
const generate = (body: object) => fetch(`${config.ollamaUrl}/api/generate`, { method: 'POST', body: JSON.stringify({ model: config.ollamaModel, stream: false, ...body }) });
await generate({ keep_alive: 0 });
await new Promise((r) => setTimeout(r, 3000));
const ramBefore = usedRam();
process.stdout.write(`Loading ${config.ollamaModel} … `);
let started = Date.now();
await generate({ prompt: 'Hi', options: { num_predict: 1, num_ctx: CONTEXT_TOKENS } }); // same context as the evaluation, or Ollama reloads
const loadSeconds = Math.round((Date.now() - started) / 1000);
console.log(`${loadSeconds} s`);

// One evaluation, sampling the machine's RAM every second for the peak.
let peak = usedRam();
const sampler = setInterval(() => (peak = Math.max(peak, usedRam())), 1000);
process.stdout.write(`Evaluating ${paperId} (${program}) … `);
started = Date.now();
const result = await evaluateConceptPaper({ db, llm: createOllamaClient(config.ollamaUrl, config.ollamaModel), model: config.ollamaModel }, paper, program);
const seconds = Math.round((Date.now() - started) / 1000);
clearInterval(sampler);
const model = await loaded();
console.log(`${result.finalScore} ${result.verdict} (${seconds} s)`);

const report = {
  date: new Date().toISOString(),
  machine: { hostname: os.hostname(), cpu: os.cpus()[0]?.model.trim(), threads: os.cpus().length, ramGb: gb(os.totalmem()), os: `${os.type()} ${os.release()}` },
  model: config.ollamaModel,
  modelSizeGb: model ? gb(model.size) : null,
  modelInGpuGb: model ? gb(model.size_vram) : null,
  paper: paperId,
  program,
  loadSeconds,
  evaluationSeconds: seconds,
  ramUsedBeforeLoadGb: gb(ramBefore),
  ramUsedPeakGb: gb(peak),
  score: result.finalScore,
};
writeFileSync(resultsFile('performance', os.hostname()), JSON.stringify(report, null, 1));
console.log(`\nMachine: ${report.machine.cpu}, ${report.machine.threads} threads, ${report.machine.ramGb} GB RAM`);
console.log(`Model: ${report.modelSizeGb} GB loaded, ${report.modelInGpuGb} GB of it on the GPU${report.modelInGpuGb ? '' : ' (CPU only)'}`);
console.log(`Time: ${loadSeconds} s to load the model, ${seconds} s for one evaluation`);
console.log(`RAM in use: ${report.ramUsedBeforeLoadGb} GB before, ${report.ramUsedPeakGb} GB at the peak (whole machine)`);
console.log(`Saved to datasets/results/performance.${os.hostname()}.json`);
