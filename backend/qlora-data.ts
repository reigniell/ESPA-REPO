// Fine-tuned Qwen comparison (SPEC "Fine-tuned Qwen comparison"): the folds, and each fold's training file.
// Usage: npm run qlora-data -- --folds        writes datasets/results/qlora.folds.json (once, before any training)
//        npm run qlora-data -- --out=<dir>    writes <dir>/qlora-train-f<N>.jsonl from the fresh base run's answers
// Both need LibreOffice for the 2025 workbook. The base run is `npm run evaluate -- <workbook> v0 qlora-base` on each
// workbook. Training files hold paper text: write them outside the repo (Colab, Drive), never commit them.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assignFolds, BASE_RUN, buildTarget, FOLD_SALT, trainingIds } from './modules/evaluation/qlora.ts';
import { loadRatedPapers, RATED_SETS } from './rated-papers.ts';
import { resultsFile } from './shared/workbook.ts';

const RESULTS = join(import.meta.dirname, '..', 'datasets', 'results');
const FOLDS_FILE = join(RESULTS, 'qlora.folds.json');

const args = process.argv.slice(2);
const out = args.find((a) => a.startsWith('--out='))?.slice('--out='.length);
const papers = loadRatedPapers();

if (args.includes('--folds')) {
  const folds = assignFolds(papers.map((p) => ({ id: p.id, pass: p.panel !== null && p.panel >= 75 })));
  writeFileSync(FOLDS_FILE, JSON.stringify({ salt: FOLD_SALT, folds }, null, 1));
  folds.forEach((f, i) => console.log(`Fold ${i + 1}: ${f.join(', ')}`));
} else if (out) {
  const { folds } = JSON.parse(readFileSync(FOLDS_FILE, 'utf8')) as { folds: string[][] };
  const answers: Record<string, { prompt: string; response: string }> = Object.assign(
    {},
    ...RATED_SETS.map(({ workbook }) => JSON.parse(readFileSync(resultsFile(workbook, BASE_RUN).replace(/\.json$/, '.responses.json'), 'utf8'))),
  );
  mkdirSync(out, { recursive: true });
  folds.forEach((_, fold) => {
    const lines = trainingIds(folds, fold).map((id) => {
      const answer = answers[id];
      if (!answer) throw new Error(`${id} has no answer from the base run (${BASE_RUN})`);
      return JSON.stringify({ id, prompt: answer.prompt, ...buildTarget(answer.response, papers.find((p) => p.id === id)!.panel) });
    });
    writeFileSync(join(out, `qlora-train-f${fold + 1}.jsonl`), `${lines.join('\n')}\n`);
    console.log(`Fold ${fold + 1}: ${lines.length} training papers`);
  });
} else {
  console.error('Usage: npm run qlora-data -- --folds | --out=<dir>');
  process.exit(1);
}
