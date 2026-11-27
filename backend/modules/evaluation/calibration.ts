// The trained calibration shown in the app (SPEC "Calibrated score"): Qwen's raw score mapped to the panel's scale by
// the censored line fitted in SPEC "Trained calibration". Adopted after that test failed its score rule; only the 75
// cutoff was tested (pass/fail 17 of 23, exploratory), not the three-level outlook.
import { normalCdf } from './metrics.ts';
import { computeVerdict } from './rubric.ts';
import type { Verdict } from './types.ts';

/** panel ≈ a × Qwen + b, with spread sigma; fitted on all 23 papers (datasets/results/calibration.tobit.json). */
export const CALIBRATION = { a: 1.5293297844567455, b: -25.17702739697986, sigma: 10.946425485146895 };
/** The Rating Sheet's pass mark: 75 and up is Approved with Revisions or better. */
export const PASS_MARK = 75;

/** A plain-language reading of the model's chance that the panel passes the paper. */
export type Outlook = 'Likely to pass' | 'Uncertain to pass' | 'Unlikely to pass';

/** Qwen's raw score on the panel's scale, with the verdict and outlook shown to users, and the chance of passing (0–100). */
export function calibrate(rawScore: number): { score: number; verdict: Verdict; outlook: Outlook; passChance: number } {
  const value = CALIBRATION.a * rawScore + CALIBRATION.b;
  const score = Math.min(100, Math.max(0, Math.round(value)));
  const passChance = 1 - normalCdf((PASS_MARK - value) / CALIBRATION.sigma);
  const outlook = passChance >= 0.65 ? 'Likely to pass' : passChance >= 0.35 ? 'Uncertain to pass' : 'Unlikely to pass';
  return { score, verdict: computeVerdict(score), outlook, passChance: Math.round(passChance * 100) };
}
