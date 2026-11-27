import type { TokenLogprob } from '../../shared/ollama.ts';

/**
 * The probability-weighted score (G-Eval, Liu et al. 2023; SPEC version V2): instead of the score the model wrote,
 * the score expected from its probabilities. Qwen writes numbers one digit per token, so one call gives the full
 * distribution only for the tens digit: the result is Σ p(d) × 10d over the tens digits, plus the units digit the
 * model wrote, rounded to a whole score. Ollama reports probabilities before the JSON schema is applied, so they are
 * rescaled over the digit tokens.
 * Returns null when the score can't be found in the tokens or isn't two digits (0–9 and 100 keep the written score).
 */
export function weightedScore(tokens: TokenLogprob[]): number | null {
  // `score` is the schema's last field, so its digits are the last ones after `"score":`.
  const text = tokens.map((t) => t.token).join('');
  const start = text.lastIndexOf('"score"');
  if (start < 0) return null;
  let offset = 0;
  const digits: TokenLogprob[] = [];
  for (const t of tokens) {
    if (offset >= start && /^\s*\d\s*$/.test(t.token)) digits.push(t);
    else if (digits.length > 0) break;
    offset += t.token.length;
  }
  if (digits.length !== 2) return null;

  // ponytail: a "1" in the tens place is treated as 10–19, never as the start of 100; at the scores Qwen gives
  // (25–82 on the rated papers) its probability is negligible. Revisit if scores near 100 appear.
  const [tens, units] = digits;
  const options = (tens.top_logprobs ?? [tens]).filter((o) => /^\s*\d\s*$/.test(o.token));
  const total = options.reduce((sum, o) => sum + Math.exp(o.logprob), 0);
  if (total === 0) return null;
  const expectedTens = options.reduce((sum, o) => sum + (Math.exp(o.logprob) / total) * 10 * Number(o.token.trim()), 0);
  return Math.round(expectedTens + Number(units.token.trim()));
}
