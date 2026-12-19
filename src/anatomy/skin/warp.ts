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
