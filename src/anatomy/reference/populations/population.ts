import type { Sex } from "../schema.js";
import type { SourceId } from "../sources.js";
import { MEASURES, type MeasureId } from "./measures.js";

// A population is a multivariate normal per sex over its measures (DESIGN.md
// §8.2). Correlated measures move together by conditioning: fix stature and
// the rest of the skeleton follows the population's own correlations instead
// of a global scale. No population is "the human population": each states who
// it sampled and what it isn't representative of.

export type PopulationId = "ansur2";

/** One sex's statistics: means and SDs in SI units (metres, kilograms), correlations as a full matrix. */
export interface SexStats {
  n: number;
  /** [min, median, max] age of the sample, years. */
  age: [number, number, number];
  mean: Float64Array;
  sd: Float64Array;
  /** Correlation matrix, row-major, k × k. */
  r: Float64Array;
}

/** The population given some measures: every measure's expected value and its remaining spread. */
export interface Conditional {
  /** All measures; known ones carry the given value. */
  mean: Record<MeasureId, number>;
  /** Conditional SD of each measure; 0 for the known ones. */
  sd: Record<MeasureId, number>;
  /** The free measures, in the order of `cov`. */
  free: MeasureId[];
  /** Conditional covariance of the free measures. */
  cov: number[][];
}

export interface Population {
  id: PopulationId;
  source: SourceId[];
  sexes: Sex[];
  /** The age range actually sampled, years. */
  ageRange: [number, number];
  measures: readonly MeasureId[];
  n: Record<Sex, number>;
  /** Mean and SD of one measure, unconditioned. */
  marginal(sex: Sex, m: MeasureId): { mean: number; sd: number };
  /** Gaussian conditioning: mean and covariance of the remaining measures given the known ones. */
  conditional(sex: Sex, known: Partial<Record<MeasureId, number>>): Conditional;
  /** Correlation between two measures within one sex. */
  correlation(sex: Sex, a: MeasureId, b: MeasureId): number;
  /** Who the sample is, and what it is not representative of. */
  caveats: string[];
}

/** Lengths in millimetres (and weight in kilograms) as published → SI. */
export function unpack(measures: readonly MeasureId[], d: { n: number; age: readonly number[]; mean: readonly number[]; sd: readonly number[]; r: readonly number[] }): SexStats {
  const k = measures.length;
  const si = (i: number) => (MEASURES[measures[i]].unit === "kg" ? 1 : 0.001);
  const r = new Float64Array(k * k);
  let t = 0;
  for (let i = 0; i < k; i++) {
    r[i * k + i] = 1;
    for (let j = 0; j < i; j++) r[i * k + j] = r[j * k + i] = d.r[t++];
  }
  if (t !== d.r.length) throw new Error(`correlation triangle has ${d.r.length} values, expected ${t}`);
  return { n: d.n, age: [d.age[0], d.age[1], d.age[2]], mean: Float64Array.from(d.mean, (v, i) => v * si(i)), sd: Float64Array.from(d.sd, (v, i) => v * si(i)), r };
}

/** In-place Cholesky of a symmetric positive-definite n × n matrix (lower triangle). A tiny ridge rescues matrices made semi-definite by rounding. */
function cholesky(A: Float64Array, n: number): Float64Array {
  for (let ridge = 0; ; ridge = ridge ? ridge * 10 : 1e-9) {
    const L = new Float64Array(n * n);
    let ok = true;
    for (let i = 0; i < n && ok; i++) {
      for (let j = 0; j <= i; j++) {
        let s = A[i * n + j] + (i === j ? ridge * A[i * n + i] : 0);
        for (let p = 0; p < j; p++) s -= L[i * n + p] * L[j * n + p];
        if (i === j) { if (s <= 0) { ok = false; break; } L[i * n + i] = Math.sqrt(s); }
        else L[i * n + j] = s / L[j * n + j];
      }
    }
    if (ok) return L;
    if (ridge > 1e-3) throw new Error("covariance is not positive definite");
  }
}

/** Solve L Lᵀ x = b for x, L from cholesky. */
function cholSolve(L: Float64Array, n: number, b: Float64Array): Float64Array {
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let p = 0; p < i; p++) s -= L[i * n + p] * y[p]; y[i] = s / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let p = i + 1; p < n; p++) s -= L[p * n + i] * y[p]; y[i] = s / L[i * n + i]; }
  return y;
}

/**
 * Gaussian conditioning on a sex's statistics. With K the known and U the free measures:
 * μ_U|K = μ_U + Σ_UK Σ_KK⁻¹ (x_K − μ_K),   Σ_U|K = Σ_UU − Σ_UK Σ_KK⁻¹ Σ_KU.
 */
export function condition(measures: readonly MeasureId[], s: SexStats, known: Partial<Record<MeasureId, number>>): Conditional {
  const k = measures.length;
  const cov = (i: number, j: number) => s.r[i * k + j] * s.sd[i] * s.sd[j];
  const K: number[] = [], U: number[] = [];
  measures.forEach((m, i) => (known[m] === undefined ? U : K).push(i));
  for (const m of Object.keys(known)) if (!measures.includes(m as MeasureId)) throw new Error(`unknown measure "${m}"`);
  const nk = K.length, nu = U.length;
  const mean = {} as Record<MeasureId, number>, sd = {} as Record<MeasureId, number>;
  const C: number[][] = U.map((i) => U.map((j) => cov(i, j)));
  const mu = U.map((i) => s.mean[i]);
  if (nk > 0) {
    const Skk = new Float64Array(nk * nk);
    K.forEach((i, a) => K.forEach((j, b) => (Skk[a * nk + b] = cov(i, j))));
    const L = cholesky(Skk, nk);
    const dx = Float64Array.from(K, (i) => known[measures[i]]! - s.mean[i]);
    const w = cholSolve(L, nk, dx);
    // Σ_KK⁻¹ Σ_KU, one column per free measure.
    const G = U.map((u) => cholSolve(L, nk, Float64Array.from(K, (i) => cov(i, u))));
    U.forEach((u, a) => {
      for (let b = 0; b < nk; b++) mu[a] += cov(u, K[b]) * w[b];
      for (let c = 0; c <= a; c++) {
        let t = 0;
        for (let b = 0; b < nk; b++) t += cov(u, K[b]) * G[c][b];
        C[a][c] -= t;
        C[c][a] = C[a][c];
      }
    });
  }
  K.forEach((i) => { mean[measures[i]] = known[measures[i]]!; sd[measures[i]] = 0; });
  U.forEach((i, a) => { mean[measures[i]] = mu[a]; sd[measures[i]] = Math.sqrt(Math.max(0, C[a][a])); });
  return { mean, sd, free: U.map((i) => measures[i]), cov: C };
}

/**
 * A coherent set of measures: start from the known ones, then for each z-score
 * (in the order given) set that measure to its conditional mean + z · conditional SD
 * and condition on it too. Everything not mentioned comes out at its conditional mean.
 */
export function resolve(pop: Population, sex: Sex, known: Partial<Record<MeasureId, number>>, z: Partial<Record<MeasureId, number>> = {}): Record<MeasureId, number> {
  const fixed = { ...known };
  for (const [m, zm] of Object.entries(z) as [MeasureId, number][]) {
    if (fixed[m] !== undefined) continue;
    const c = pop.conditional(sex, fixed);
    fixed[m] = c.mean[m] + zm * c.sd[m];
  }
  return pop.conditional(sex, fixed).mean;
}
