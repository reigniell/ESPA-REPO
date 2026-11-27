import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weightedScore } from './weighted.ts';

const tok = (token: string, top: [string, number][] = [[token, 1]]) => ({
  token,
  logprob: Math.log(top[0][1]),
  top_logprobs: top.map(([t, p]) => ({ token: t, logprob: Math.log(p) })),
});

test('the tens digit is weighted by its probabilities, rescaled over digits; the units digit is kept', () => {
  // Written 78; tens digit 7 at 0.5, 8 at 0.3, and 0.2 on a non-digit token that the JSON schema would forbid.
  const tokens = [tok('{"'), tok('summary'), tok('":"'), tok('Score 99 here'), tok('","'), tok('score'), tok('":'),
    tok('7', [['7', 0.5], ['8', 0.3], [' ', 0.2]]), tok('8'), tok('}')];
  // p(7) = 0.625, p(8) = 0.375 → 70 × 0.625 + 80 × 0.375 + 8 = 81.75 → 82.
  assert.equal(weightedScore(tokens), 82);
});

test('scores that are not two digits, or missing, are left to the written score', () => {
  assert.equal(weightedScore([tok('"score'), tok('":'), tok('1'), tok('0'), tok('0'), tok('}')]), null);
  assert.equal(weightedScore([tok('"score'), tok('":'), tok('5'), tok('}')]), null);
  assert.equal(weightedScore([tok('{"'), tok('note'), tok('":"x"}')]), null);
});
