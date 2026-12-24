import type { V3 } from "../../types.js";

// Step 2 of DESIGN.md §6.2: a thin-plate radial-basis warp (the 3D biharmonic
// kernel phi(r) = r, with an affine part) that carries a few control points by
// given displacements and everything else smoothly with them. Regularised:
// lambda > 0 relaxes the interpolation so the warp stays smooth where the
// displacements disagree.

export interface Warp {
  /** The displacement at a point. */
  at(p: V3): V3;
  /** The control points' displacements as the warp reproduces them (regularisation shows here). */
  fitted: V3[];
}

export function thinPlate(centres: readonly V3[], displacement: readonly V3[], lambda: number): Warp {
  const n = centres.length, m = n + 4;
  const A = Array.from({ length: m }, () => new Float64Array(m + 3));
  const phi = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = phi(centres[i], centres[j]) + (i === j ? lambda : 0);
    A[i][n] = 1; A[n][i] = 1;
    for (let c = 0; c < 3; c++) { A[i][n + 1 + c] = centres[i][c]; A[n + 1 + c][i] = centres[i][c]; }
    for (let c = 0; c < 3; c++) A[i][m + c] = displacement[i][c];
  }
  // Gaussian elimination, partial pivoting, three right-hand sides.
  for (let c = 0; c < m; c++) {
    let p = c;
    for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c] || 1e-18;
    for (let i = c + 1; i < m; i++) {
      const f = A[i][c] / d;
      if (f === 0) continue;
      for (let j = c; j < m + 3; j++) A[i][j] -= f * A[c][j];
    }
  }
  const sol = Array.from({ length: m }, () => [0, 0, 0]);
  for (let i = m - 1; i >= 0; i--)
    for (let c = 0; c < 3; c++) {
      let s = A[i][m + c];
      for (let j = i + 1; j < m; j++) s -= A[i][j] * sol[j][c];
      sol[i][c] = s / (A[i][i] || 1e-18);
    }
  const at = (p: V3): V3 => {
    const o: V3 = [sol[n][0] + p[0] * sol[n + 1][0] + p[1] * sol[n + 2][0] + p[2] * sol[n + 3][0], sol[n][1] + p[0] * sol[n + 1][1] + p[1] * sol[n + 2][1] + p[2] * sol[n + 3][1], sol[n][2] + p[0] * sol[n + 1][2] + p[1] * sol[n + 2][2] + p[2] * sol[n + 3][2]];
    for (let i = 0; i < n; i++) {
      const r = phi(p, centres[i]);
      o[0] += sol[i][0] * r; o[1] += sol[i][1] * r; o[2] += sol[i][2] * r;
    }
    return o;
  };
  return { at, fitted: centres.map(at) };
}

/** A ridge-regularised affine displacement about a centre: d(p) = t + D (p - centre). */
export interface AffineDisplacement {
  centre: V3;
  D: number[][];
  t: V3;
  n: number;
  /** Largest |D| entry-wise singular value proxy: the Frobenius norm of D. */
  strain: number;
}

/**
 * The displacement field of one body region from its landmarks: the mean displacement plus the linear part that
 * best explains the rest, shrunk toward zero by a ridge of `rho` times the mean squared spread of the points
 * (so a region with few or collinear landmarks gets a translation, and a well-spread one a gentle scale,
 * shear or turn). Fewer than 3 points give a translation only.
 */
export function ridgeAffine(points: readonly V3[], disp: readonly V3[], rho: number): AffineDisplacement {
  const n = points.length;
  const centre: V3 = [0, 0, 0], t: V3 = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { centre[c] += points[i][c] / n; t[c] += disp[i][c] / n; }
  const D = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  if (n < 3) return { centre, D, t, n, strain: 0 };
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let tr = 0;
  for (let i = 0; i < n; i++) {
    const c: V3 = [points[i][0] - centre[0], points[i][1] - centre[1], points[i][2] - centre[2]];
    const e: V3 = [disp[i][0] - t[0], disp[i][1] - t[1], disp[i][2] - t[2]];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { S[a][b] += c[a] * c[b]; M[a][b] += e[a] * c[b]; }
    tr += c[0] * c[0] + c[1] * c[1] + c[2] * c[2];
  }
  const mu = (rho * tr) / 3 + 1e-9;
  for (let a = 0; a < 3; a++) S[a][a] += mu;
  // D = M S^-1 (S symmetric positive definite): solve S x = row of M per row of D.
  const det = S[0][0] * (S[1][1] * S[2][2] - S[1][2] * S[2][1]) - S[0][1] * (S[1][0] * S[2][2] - S[1][2] * S[2][0]) + S[0][2] * (S[1][0] * S[2][1] - S[1][1] * S[2][0]);
  const inv = [
    [(S[1][1] * S[2][2] - S[1][2] * S[2][1]) / det, (S[0][2] * S[2][1] - S[0][1] * S[2][2]) / det, (S[0][1] * S[1][2] - S[0][2] * S[1][1]) / det],
    [(S[1][2] * S[2][0] - S[1][0] * S[2][2]) / det, (S[0][0] * S[2][2] - S[0][2] * S[2][0]) / det, (S[0][2] * S[1][0] - S[0][0] * S[1][2]) / det],
    [(S[1][0] * S[2][1] - S[1][1] * S[2][0]) / det, (S[0][1] * S[2][0] - S[0][0] * S[2][1]) / det, (S[0][0] * S[1][1] - S[0][1] * S[1][0]) / det],
  ];
  let f = 0;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { D[a][b] = M[a][0] * inv[0][b] + M[a][1] * inv[1][b] + M[a][2] * inv[2][b]; f += D[a][b] * D[a][b]; }
  return { centre, D, t, n, strain: Math.sqrt(f) };
}

export const applyAffine = (f: AffineDisplacement, p: V3): V3 => {
  const c: V3 = [p[0] - f.centre[0], p[1] - f.centre[1], p[2] - f.centre[2]];
  return [f.t[0] + f.D[0][0] * c[0] + f.D[0][1] * c[1] + f.D[0][2] * c[2], f.t[1] + f.D[1][0] * c[0] + f.D[1][1] * c[1] + f.D[1][2] * c[2], f.t[2] + f.D[2][0] * c[0] + f.D[2][1] * c[1] + f.D[2][2] * c[2]];
};
