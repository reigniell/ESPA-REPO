import { VERDICT_BANDS, type Verdict } from './types.ts';

/** Maps a final score (a whole number from 0 to 100) to its verdict. */
export function computeVerdict(score: number): Verdict {
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    throw new RangeError(`Score must be a whole number from 0 to 100, got ${score}`);
  }
  return VERDICT_BANDS.find((band) => score >= band.minScore)!.verdict;
}
