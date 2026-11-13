import type { V3 } from "../../types.js";

// Biomechanical validation (DESIGN.md §11.5): does the anatomy behave right in
// motion? These are the measures; the comparisons (OpenSim's moment arms, the
// volume limits) are made by the tests and gate scripts that call them.

/** The length of a path through points (origin, via points, insertion), m. */
export function pathLength(points: readonly V3[]): number {
  let l = 0;
  for (let i = 1; i < points.length; i++) l += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
  return l;
}

/**
 * Moment arm by tendon excursion (An et al. 1984): r = −dL/dθ, the muscle-tendon
 * length L as a function of the joint angle θ (radians), by central difference.
 * Positive when lengthening the angle shortens the muscle: the muscle drives θ up.
 */
export function momentArm(length: (theta: number) => number, theta: number, h = 1e-3): number {
  return -(length(theta + h) - length(theta - h)) / (2 * h);
}

/** Relative change of a volume: (v − v0) / v0. Muscles must stay within ±3 % over each joint's range, fat depots ±5 %. */
export const volumeChange = (v0: number, v: number): number => (v - v0) / v0;

/** Strain of a tendon from its rest length: (l − l0) / l0. */
export const strain = (l0: number, l: number): number => (l - l0) / l0;

/** The worst of a set of samples, and which. */
export function worst<T>(samples: Iterable<[T, number]>): { at: T | null; value: number } {
  let at: T | null = null, value = 0;
  for (const [k, v] of samples) if (Math.abs(v) > Math.abs(value)) (at = k), (value = v);
  return { at, value };
}
