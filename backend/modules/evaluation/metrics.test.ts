import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auc, bestCutoff, bootstrap, cutoffBaseline, fitCensoredLine, fitLine, random, icc, mae, panelistMae, pearson, qwk, wilson } from './metrics.ts';

test('agreement statistics match hand-worked values', () => {
  assert.equal(mae([80, 90], [85, 80]), 7.5);
  assert.equal(pearson([1, 2, 3], [2, 4, 6]), 1);
  assert.ok(Number.isNaN(pearson([1, 2, 3], [5, 5, 5])));
  assert.equal(qwk([1, 2, 3], [1, 2, 3]), 1);
  assert.ok(Math.abs(qwk([1, 2, 3], [3, 2, 1]) + 1) < 1e-9);
  // Means 1.5/3.5/5.5: MSB = 8, MSW = 0.5, k0 = 2, so (8 − 0.5) / (8 + 0.5).
  assert.ok(Math.abs(icc([[1, 2], [3, 4], [5, 6], [7]]) - 7.5 / 8.5) < 1e-9);
  assert.equal(panelistMae([[90, 95, 97], [80]]), (5 + 7 + 2) / 3);
  const [lo, hi] = bootstrap([1, 2, 3, 4, 5], (s) => s.reduce((a, b) => a + b, 0) / s.length);
  assert.ok(lo < 3 && hi > 3 && lo >= 1 && hi <= 5);
});

test('the calibration line fits exactly on a line and goes flat when x has no spread', () => {
  assert.deepEqual(fitLine([70, 80], [90, 95]), { a: 0.5, b: 55 });
  assert.deepEqual(fitLine([78, 78, 78], [90, 95, 97]), { a: 0, b: 94 });
});

test('the cutoff baseline predicts each item from a cutoff fitted on the others', () => {
  // Long papers pass, short ones fail: every item is right.
  assert.equal(cutoffBaseline([10, 12, 30, 32], [false, false, true, true]), 4);
  // The pass sits between two fails, so no cutoff fitted on the other two predicts any of them.
  assert.equal(cutoffBaseline([10, 20, 30], [false, true, false]), 0);
});

test('the censored line equals the ordinary line when nothing is censored', () => {
  const xs = [1, 2, 3, 4, 5];
  const ys = [2.1, 3.9, 6.2, 7.8, 10.1];
  const ordinary = fitLine(xs, ys);
  const censored = fitCensoredLine(xs, ys, -Infinity);
  assert.ok(Math.abs(censored.a - ordinary.a) < 1e-3 && Math.abs(censored.b - ordinary.b) < 1e-2);
});

test('the censored line recovers a known line when points under the limit only say "below 75"', () => {
  // 400 points on y = 0.8x + 30 with noise sd 4; about half fall under 75 and keep only that fact.
  const rand = random(7);
  const xs = Array.from({ length: 400 }, () => 40 + rand() * 30);
  const ys = xs.map((x) => 0.8 * x + 30 + 4 * Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()));
  const fit = fitCensoredLine(xs, ys.map((y) => (y < 75 ? null : y)), 75);
  assert.ok(Math.abs(fit.a - 0.8) < 0.1 && Math.abs(fit.b - 30) < 6 && Math.abs(fit.sigma - 4) < 0.6, JSON.stringify(fit));
  // Dropping the censored points instead (the earlier calibration's mistake) flattens the line.
  const kept = xs.filter((_, i) => ys[i] >= 75);
  assert.ok(fitLine(kept, ys.filter((y) => y >= 75)).a < fit.a - 0.2);
});

test('the Wilson interval matches the 54% to 87% reported for 17 of 23', () => {
  const [lo, hi] = wilson(17, 23);
  assert.equal(Math.round(lo * 100), 54);
  assert.equal(Math.round(hi * 100), 87);
});

test('ranking AUC is the share of pass/fail pairs ranked right, ties counting half', () => {
  assert.equal(auc([90, 80, 70], [true, false, false]), 1);
  assert.equal(auc([70, 70, 60], [true, false, false]), 0.75);
});

test('the best cutoff is the one that gets the most of the given items right', () => {
  assert.equal(bestCutoff([10, 12, 30, 32], [false, false, true, true]), 21);
});
