// The 23 full-text rated papers of SPEC "Trained calibration", shared by the calibration and the fine-tuned comparison.
import { SECTIONS } from './modules/evaluation/types.ts';
import { readSheets } from './shared/workbook.ts';

/** The papers fixed in SPEC, by workbook. */
export const RATED_SETS = [
  {
    workbook: 'datasets/rated_papers_2025.xlsx',
    papers: ['2025-CS-01', '2025-CS-03', '2025-CS-05', '2025-CS-08', '2025-CS-16', '2025-CS-06', '2025-CS-07', '2025-CS-09', '2025-CS-10', '2025-CS-13', '2025-CS-14', '2025-CS-17', '2025-CS-18', '2025-CS-20', '2025-CS-21', '2025-CS-23'],
  },
  { workbook: 'datasets/final/rated_papers_2026', papers: ['2026-CS-01', '2026-CS-03', '2026-CS-05', '2026-IT-01', '2026-IT-02', '2026-IT-03', '2026-IT-04'] },
];

/** A rated paper: the panel's average (null = Disapproved, known only to be below 75) and its length in characters. */
export type RatedPaper = { id: string; workbook: string; panel: number | null; length: number };

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Reads the 23 papers' panel results and lengths (needs LibreOffice for the 2025 workbook). */
export function loadRatedPapers(): RatedPaper[] {
  return RATED_SETS.flatMap(({ workbook, papers: ids }) => {
    const { papers, ratings } = readSheets(workbook);
    return ids.map((id) => {
      const mine = ratings.filter((r) => r.paper_id === id);
      const scores = mine.filter((r) => r.final_score !== '').map((r) => Number(r.final_score));
      if (!scores.length && !mine.some((r) => r.verdict === 'Disapproved')) throw new Error(`${id} has neither a panel score nor a Disapproved verdict`);
      const row = papers.find((p) => p.paper_id === id)!;
      return { id, workbook, panel: scores.length ? mean(scores) : null, length: SECTIONS.reduce((n, { key }) => n + (row[key] ?? '').length, 0) };
    });
  });
}
