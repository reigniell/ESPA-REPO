import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { parseCsv } from './csv.ts';

/** The rated-papers workbook's paper and rating tabs as CSV rows, via LibreOffice (Node can't read .xlsx without a new dependency). */
export function readSheets(path: string): { papers: Record<string, string>[]; ratings: Record<string, string>[] } {
  // Without .xlsx, the path names the two tabs already as CSV: datasets/final/rated_papers_2026 reads
  // rated_papers_2026_concept_papers.csv and rated_papers_2026_panel_ratings.csv.
  if (!/\.xlsx$/i.test(path)) {
    const csv = (name: string) => parseCsv(readFileSync(`${path}_${name}.csv`, 'utf8'));
    return { papers: csv('concept_papers'), ratings: csv('panel_ratings') };
  }
  const dir = mkdtempSync(join(tmpdir(), 'espa-rated-'));
  try {
    // Filter options: comma-separated, UTF-8, every sheet to its own <name>-<sheet>.csv (the final -1).
    execFileSync('soffice', ['--headless', '--convert-to', 'csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,false,false,false,-1', '--outdir', dir, path], { stdio: 'ignore' });
    const stem = basename(path).replace(/\.xlsx$/i, '');
    const sheet = (name: string) => parseCsv(readFileSync(join(dir, `${stem}-${name}.csv`), 'utf8'));
    return { papers: sheet('concept_papers'), ratings: sheet('panel_ratings') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Where a run's results are saved, wherever the workbook is: datasets/results/<workbook>.<run>.json, e.g. rated_papers_2025.v0.qwen3.5-9b.json. */
export function resultsFile(workbook: string, run: string): string {
  const dir = join(import.meta.dirname, '..', '..', 'datasets', 'results');
  mkdirSync(dir, { recursive: true });
  return join(dir, `${basename(workbook).replace(/\.xlsx$/i, '')}.${run}.json`);
}
