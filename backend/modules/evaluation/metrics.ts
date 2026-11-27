// Agreement statistics between ESPA and the panel, for the evaluation script (SPEC "Alignment with the panel").

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Mean absolute difference in points. */
export function mae(a: number[], b: number[]): number {
  return mean(a.map((x, i) => Math.abs(x - b[i])));
}

/** Pearson correlation; NaN when either side has no spread (e.g. every paper got the same score). */
export function pearson(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < a.length; i++) {
    cov += (a[i] - ma) * (b[i] - mb);
    va += (a[i] - ma) ** 2;
    vb += (b[i] - mb) ** 2;
  }
  return cov / Math.sqrt(va * vb);
}

/**
 * Quadratic weighted kappa on whole-point scores: 1 = identical, 0 = no better than chance, with near misses
 * penalised less than far ones. The categories are every whole score from the lowest to the highest seen.
 */
export function qwk(a: number[], b: number[]): number {
  const A = a.map(Math.round);
  const B = b.map(Math.round);
  const lo = Math.min(...A, ...B);
  const K = Math.max(...A, ...B) - lo + 1;
  if (K === 1) return NaN;
  const observed = Array.from({ length: K }, () => new Array<number>(K).fill(0));
  const histA = new Array<number>(K).fill(0);
  const histB = new Array<number>(K).fill(0);
  A.forEach((x, i) => {
    observed[x - lo][B[i] - lo]++;
    histA[x - lo]++;
    histB[B[i] - lo]++;
  });
  let num = 0, den = 0;
  for (let i = 0; i < K; i++) {
    for (let j = 0; j < K; j++) {
      const w = (i - j) ** 2 / (K - 1) ** 2;
      num += w * observed[i][j];
      den += w * (histA[i] * histB[j]) / A.length;
    }
  }
  return 1 - num / den;
}

/**
 * One-way intraclass correlation ICC(1,1) (Shrout & Fleiss 1979) for papers rated by different numbers of panelists: how much of the
 * spread in scores comes from the papers rather than from who rated them. Only papers with 2+ scores count.
 */
export function icc(groups: number[][]): number {
  const g = groups.filter((s) => s.length >= 2);
  const n = g.length;
  const N = g.reduce((t, s) => t + s.length, 0);
  if (n < 2) return NaN;
  const grand = mean(g.flat());
  const msb = g.reduce((t, s) => t + s.length * (mean(s) - grand) ** 2, 0) / (n - 1);
  const msw = g.reduce((t, s) => t + s.reduce((u, x) => u + (x - mean(s)) ** 2, 0), 0) / (N - n);
  const k0 = (N - g.reduce((t, s) => t + s.length ** 2, 0) / N) / (n - 1);
  return (msb - msw) / (msb + (k0 - 1) * msw);
}

/** Average gap between two panelists scoring the same paper, over every pair on every paper. */
export function panelistMae(groups: number[][]): number {
  const gaps: number[] = [];
  for (const s of groups) for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) gaps.push(Math.abs(s[i] - s[j]));
  return gaps.length ? mean(gaps) : NaN;
}

/** A seeded random generator (mulberry32), so a report's confidence intervals are reproducible. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 95% percentile bootstrap interval for `stat` over `items`: resample the papers with replacement and take the
 * 2.5th and 97.5th percentiles. Resamples where the statistic is undefined (NaN) are skipped.
 */
export function bootstrap<T>(items: T[], stat: (sample: T[]) => number, rounds = 2000, seed = 1): [number, number] {
  const rand = random(seed);
  const values: number[] = [];
  for (let r = 0; r < rounds; r++) {
    const v = stat(items.map(() => items[Math.floor(rand() * items.length)]));
    if (Number.isFinite(v)) values.push(v);
  }
  if (values.length === 0) return [NaN, NaN];
  values.sort((x, y) => x - y);
  return [values[Math.floor(values.length * 0.025)], values[Math.min(values.length - 1, Math.floor(values.length * 0.975))]];
}

/**
 * Least-squares line y ≈ a·x + b, the calibration of SPEC "Versions to compare". When every x is the same the slope
 * can't be estimated, so the line is flat at the mean of y (a = 0): nothing in x separates the papers.
 */
export function fitLine(xs: number[], ys: number[]): { a: number; b: number } {
  const mx = mean(xs);
  const my = mean(ys);
  const sxx = xs.reduce((t, x) => t + (x - mx) ** 2, 0);
  const a = sxx === 0 ? 0 : xs.reduce((t, x, i) => t + (x - mx) * (ys[i] - my), 0) / sxx;
  return { a, b: my - a * mx };
}

/** The cutoff c for "pass when x ≥ c" that gets the most items right: halfway between neighbouring values, or "everything passes" / "nothing passes". */
export function bestCutoff(xs: number[], passes: boolean[]): number {
  const correct = (c: number) => xs.filter((x, i) => x >= c === passes[i]).length;
  const sorted = [...new Set(xs)].sort((a, b) => a - b);
  const cutoffs = [-Infinity, ...sorted.slice(1).map((v, j) => (v + sorted[j]) / 2), Infinity];
  return cutoffs.reduce((b, c) => (correct(c) > correct(b) ? c : b));
}

/**
 * A one-number baseline for pass/fail: predict "pass" when x ≥ a cutoff. Each item is predicted with the cutoff that
 * works best on the other items (leave-one-out), so it never sees its own answer. Returns how many it gets right.
 */
export function cutoffBaseline(xs: number[], passes: boolean[]): number {
  return xs.filter((x, i) => x >= bestCutoff(xs.filter((_, j) => j !== i), passes.filter((_, j) => j !== i)) === passes[i]).length;
}

/** Wilson score 95% interval for a proportion k of n (Wilson 1927), as in `scripts/ch4_figures.py`. */
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  const p = k / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [centre - half, centre + half];
}

/** Ranking AUC (Hanley & McNeil 1982): the share of (pass, fail) pairs where the pass scores higher, ties counting half. */
export function auc(scores: number[], passes: boolean[]): number {
  const pos = scores.filter((_, i) => passes[i]);
  const neg = scores.filter((_, i) => !passes[i]);
  const wins = pos.reduce((t, p) => t + neg.reduce((u, n) => u + (p > n ? 1 : p === n ? 0.5 : 0), 0), 0);
  return wins / (pos.length * neg.length);
}

/** Standard normal cumulative distribution (Abramowitz & Stegun 7.1.26; error below 1.5e-7). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + (0.3275911 * Math.abs(z)) / Math.SQRT2);
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/** Minimises f with the Nelder–Mead simplex method (Nelder & Mead 1965), starting at `start` with one step per parameter. */
function minimise(f: (p: number[]) => number, start: number[], steps: number[], iterations = 5000): number[] {
  let simplex = [start, ...start.map((_, i) => start.map((v, j) => (i === j ? v + steps[i] : v)))].map((p) => ({ p, v: f(p) }));
  const at = (from: number[], to: number[], t: number) => from.map((x, i) => x + t * (to[i] - x));
  for (let k = 0; k < iterations; k++) {
    simplex.sort((x, y) => x.v - y.v);
    const best = simplex[0];
    const worst = simplex[simplex.length - 1];
    if (worst.v - best.v < 1e-10) break;
    const centre = start.map((_, i) => mean(simplex.slice(0, -1).map((s) => s.p[i])));
    const reflected = at(centre, worst.p, -1);
    const r = f(reflected);
    if (r < best.v) {
      const expanded = at(centre, worst.p, -2);
      const e = f(expanded);
      simplex[simplex.length - 1] = e < r ? { p: expanded, v: e } : { p: reflected, v: r };
    } else if (r < simplex[simplex.length - 2].v) {
      simplex[simplex.length - 1] = { p: reflected, v: r };
    } else {
      const contracted = at(centre, worst.p, 0.5);
      const c = f(contracted);
      if (c < worst.v) simplex[simplex.length - 1] = { p: contracted, v: c };
      else simplex = simplex.map((s) => (s === best ? s : { p: at(best.p, s.p, 0.5), v: f(at(best.p, s.p, 0.5)) }));
    }
  }
  return simplex.sort((x, y) => x.v - y.v)[0].p;
}

/**
 * Censored linear regression (Tobit; Tobin 1958): y = a·x + b + noise with standard deviation sigma, fitted by maximum
 * likelihood. `ys[i] === null` means y is known only to be below `limit` (a Disapproved paper: the panel's score was
 * under 75), and that point contributes the probability of the line falling below the limit.
 */
export function fitCensoredLine(xs: number[], ys: (number | null)[], limit: number): { a: number; b: number; sigma: number } {
  const negLogLikelihood = ([a, b, logSigma]: number[]) => {
    const sigma = Math.exp(logSigma);
    return xs.reduce((total, x, i) => {
      const y = ys[i];
      const z = ((y ?? limit) - (a * x + b)) / sigma;
      return total + (y === null ? -Math.log(Math.max(normalCdf(z), 1e-300)) : logSigma + (z * z) / 2);
    }, 0);
  };
  // Start from the ordinary line, with censored points placed at the limit.
  const start = fitLine(xs, ys.map((y) => y ?? limit));
  const [a, b, logSigma] = minimise(negLogLikelihood, [start.a, start.b, Math.log(5)], [0.1, 5, 0.5]);
  return { a, b, sigma: Math.exp(logSigma) };
}
