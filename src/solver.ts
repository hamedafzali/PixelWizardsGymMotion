import type { Pose, V3 } from "./types.js";
import type { Body } from "./body.js";
import { solve, type Skeleton } from "./rig.js";
import { siteOf, type SiteName } from "./sites.js";
import { centreOfMass, jointAngles, RANGES, type JointAngles } from "./audit.js";
import { dot, mix, sub } from "./vec.js";

// The whole-body solver. A situation says what the body must do as goals:
// sites against surfaces, sites at points, the weight over the feet, joints
// inside their comfortable range. The solver finds the pelvis, torso and feet
// (and the hands, when they are free) that meet them best, and keeps whatever
// no goal decides near a seed pose. The arms and legs then follow from the
// rig's own reach. Devices are built on it; so can any other situation.

export type Goal =
  /** A site against a surface: its gap along the normal is held at 0. */
  | { kind: "surface"; site: SiteName; at: V3; normal: V3; weight?: number }
  /** A site at a point. */
  | { kind: "point"; site: SiteName; at: V3; weight?: number }
  /** Standing: the centre of mass over the feet, seen from above, within `slack` metres (default 0.03) of the middle of them. */
  | { kind: "balance"; slack?: number; weight?: number }
  /** The hands where the pose puts them, within the arms' reach: the trunk leans to reach them. */
  | { kind: "reach"; weight?: number }
  /** Every joint at least `margin` degrees inside its range (default 5); past that it costs as `weight` per 20°. */
  | { kind: "limits"; margin?: number; weight?: number };

export interface Problem {
  body: Body;
  /** The body as nothing decides otherwise: the solver pulls lightly back to it. */
  seed: Pose;
  goals: Goal[];
  /** Where the search starts (default the seed). */
  from?: Pose;
  /** The hands are unknowns too, rather than staying where the seed has them. */
  freeHands?: boolean;
  /** The task is the same left and right: the body is kept square to it, so it cannot slide or twist to one side. */
  even?: boolean;
  /** Sets what the situation decides on each trial pose: handles the hands hold, the toes' turn. */
  place?: (pose: Pose) => Pose;
  /** Further residuals the situation measures on the solved body. */
  more?: (sk: Skeleton, pose: Pose) => number[];
}

/** The unknowns: pelvis, torso, both feet, and both hands when free. */
const pack = (p: Pose, hands: boolean): number[] => [...p.pelvis, ...p.torso, ...p.feet[0], ...p.feet[1], ...(hands ? [...p.hands[0], ...p.hands[1]] : [])];
const v3 = (x: number[], k: number): V3 => [x[k], x[k + 1], x[k + 2]];
const unpack = (seed: Pose, x: number[], hands: boolean): Pose => ({
  ...seed,
  pelvis: v3(x, 0),
  torso: v3(x, 3),
  feet: [v3(x, 6), v3(x, 9)],
  ...(hands && { hands: [v3(x, 12), v3(x, 15)] as [V3, V3] }),
});

/** How far a solved body (solved from `pose`) is from meeting each goal, in metres (20° of joint counting as one). */
export function goalResiduals(sk: Skeleton, goals: Goal[], pose?: Pose): number[] {
  const r: number[] = [];
  let angles: JointAngles | undefined;
  for (const g of goals) {
    const w = g.weight ?? 1;
    switch (g.kind) {
      case "surface":
        r.push(dot(sub(siteOf(sk, g.site).at, g.at), g.normal) * w);
        break;
      case "point":
        r.push(...sub(siteOf(sk, g.site).at, g.at).map((v) => v * w));
        break;
      case "balance": {
        const com = centreOfMass(sk);
        const mid = mix(mix(sk.ankle[0], sk.toe[0], 0.2), mix(sk.ankle[1], sk.toe[1], 0.2), 0.5);
        const off = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - (g.slack ?? 0.03)) * w;
        r.push(off(com[0] - mid[0]), off(com[2] - mid[2]));
        break;
      }
      case "reach": {
        const arm = 0.99 * (sk.body.upperArm + sk.body.forearm);
        // From where the shoulder sits before it slides after an out-of-reach hand: a fit keeps the arm within its length.
        for (const i of [0, 1]) r.push(Math.max(0, Math.hypot(...sub((pose?.hands ?? sk.hand)[i], sub(sk.shoulder[i], sk.stretch[i]))) - arm) * w);
        break;
      }
      case "limits": {
        angles ??= jointAngles(sk);
        const m = g.margin ?? 5;
        for (const k of Object.keys(RANGES) as (keyof JointAngles)[]) {
          const [floor, hi] = RANGES[k];
          // The knee's turn is measured from 0 and reads 0 when the leg is straight: no floor to keep clear of.
          const lo = k === "kneeTurn" ? -Infinity : floor;
          for (const a of angles[k]) {
            if (Number.isNaN(a)) continue;
            r.push((Math.max(0, a - (hi - m)) + Math.max(0, lo + m - a)) * (w / 20));
          }
        }
        break;
      }
    }
  }
  return r;
}

/** The unknowns of an even task: the pelvis' height and depth, the torso's lean, and the left side's foot and hand. */
const packEven = (p: Pose, hands: boolean): number[] => [p.pelvis[1], p.pelvis[2], p.torso[0], ...p.feet[0], ...(hands ? p.hands[0] : [])];
const both = (v: V3): [V3, V3] => [v, [-v[0], v[1], v[2]]];
const unpackEven = (seed: Pose, x: number[], hands: boolean): Pose => ({
  ...seed,
  pelvis: [0, x[0], x[1]],
  torso: [x[2], 0, 0],
  feet: both(v3(x, 3)),
  ...(hands && { hands: both(v3(x, 6)) }),
});

/** The body that best meets a problem's goals. */
export function solveBody(p: Problem): Pose {
  const hands = !!p.freeHands;
  const [into, out] = p.even ? [packEven, unpackEven] : [pack, unpack];
  const s0 = into(p.seed, hands);
  const pose = (x: number[]) => (p.place ? p.place(out(p.seed, x, hands)) : out(p.seed, x, hands));
  // Light enough to bend only what nothing else decides; angles count 20° as a metre, and an even task's limbs count for both sides.
  const pull = (k: number) => (p.even ? (k === 2 ? 0.02 / 20 : k > 2 ? 0.02 * Math.SQRT2 : 0.02) : k >= 3 && k < 6 ? 0.02 / 20 : 0.02);
  const f = (x: number[]) => {
    const q = pose(x);
    const sk = solve(q, p.body);
    const r = goalResiduals(sk, p.goals, q);
    if (p.more) r.push(...p.more(sk, q));
    x.forEach((v, k) => r.push((v - s0[k]) * pull(k)));
    return r;
  };
  const sq = (x: number[]) => f(x).reduce((a, v) => a + v * v, 0);
  const x = leastSquares(f, into(p.from ?? p.seed, hands));
  // Started from a nearby pose, the search can settle somewhere worse than the seed itself: then start again from the seed.
  return pose(p.from && sq(x) > sq(s0) ? [x, leastSquares(f, s0)].reduce((a, b) => (sq(b) < sq(a) ? b : a)) : x);
}

/** Levenberg–Marquardt with a numerical Jacobian: few unknowns, so it is cheap. */
export function leastSquares(f: (x: number[]) => number[], x0: number[]): number[] {
  const sq = (r: number[]) => r.reduce((a, v) => a + v * v, 0);
  let x = x0;
  let r = f(x);
  let cost = sq(r);
  let mu = 1e-3;
  const n = x.length;
  for (let it = 0; it < 80 && cost > 1e-16; it++) {
    const J = x.map((_, j) => {
      const h = 1e-6;
      const xh = x.slice();
      xh[j] += h;
      return f(xh).map((v, i) => (v - r[i]) / h);
    });
    const A = J.map((a) => J.map((b) => dot1(a, b)));
    const g = J.map((a) => dot1(a, r));
    let step = 0;
    for (let tries = 0; tries < 10; tries++) {
      const M = A.map((row, i) => row.map((v, j) => v + (i === j ? mu * (v + 1e-9) : 0)));
      const dx = gauss(M, g.map((v) => -v));
      const xn = x.map((v, i) => v + dx[i]);
      const rn = f(xn);
      const c = sq(rn);
      if (c < cost) {
        step = Math.hypot(...dx);
        [x, r, cost] = [xn, rn, c];
        mu = Math.max(mu / 3, 1e-9);
        break;
      }
      mu *= 4;
    }
    if (step < 1e-10 * n) break;
  }
  return x;
}

const dot1 = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);

/** Solves M x = b by Gaussian elimination with partial pivoting. */
function gauss(M: number[][], b: number[]): number[] {
  const n = b.length;
  const a = M.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i;
    [a[c], a[p]] = [a[p], a[c]];
    if (Math.abs(a[c][c]) < 1e-300) continue;
    for (let i = c + 1; i < n; i++) {
      const k = a[i][c] / a[c][c];
      for (let j = c; j <= n; j++) a[i][j] -= k * a[c][j];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = a[i][n];
    for (let j = i + 1; j < n; j++) s -= a[i][j] * x[j];
    x[i] = Math.abs(a[i][i]) < 1e-300 ? 0 : s / a[i][i];
  }
  return x;
}
