import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CALIBRATION, calibrate } from './calibration.ts';

test('Qwen\'s usual scores map to the worked examples in SPEC "Calibrated score"', () => {
  assert.deepEqual(calibrate(78), { score: 94, verdict: 'Approved', outlook: 'Likely to pass', passChance: 96 });
  assert.deepEqual(calibrate(72), { score: 85, verdict: 'Approved with Revisions', outlook: 'Likely to pass', passChance: 82 });
  // A 63.6% chance of passing: just under the 65% cutoff, so Uncertain to pass.
  assert.deepEqual(calibrate(68), { score: 79, verdict: 'Approved with Revisions', outlook: 'Uncertain to pass', passChance: 64 });
  assert.deepEqual(calibrate(62), { score: 70, verdict: 'Disapproved', outlook: 'Unlikely to pass', passChance: 31 });
  assert.deepEqual(calibrate(42), { score: 39, verdict: 'Disapproved', outlook: 'Unlikely to pass', passChance: 0 });
});

test('calibrated scores stay within 0–100', () => {
  assert.equal(calibrate(0).score, 0);
  assert.equal(calibrate(100).score, 100);
});

test('the constants are the line fitted in datasets/results/calibration.tobit.json', () => {
  const fitted = JSON.parse(readFileSync(join(import.meta.dirname, '../../../datasets/results/calibration.tobit.json'), 'utf8'));
  assert.deepEqual(CALIBRATION, { a: fitted.a, b: fitted.b, sigma: fitted.sigma });
});
