import { bodyOf, type Body, type Segments } from "../body.js";
import { bindPose } from "../frames.js";
import { solve } from "../rig.js";
import type { Pose, V3 } from "../types.js";
import { landmarkPositions } from "./reference/landmarks.js";
import { ANSUR2 } from "./reference/populations/ansur2.js";
import type { MeasureId } from "./reference/populations/measures.js";
import { resolve, type Population } from "./reference/populations/population.js";
import type { Sex } from "./reference/schema.js";

// The skeleton fitted to landmark targets (DESIGN.md §5.3, §8.2). A body is
// asked for by sex and stature (and, if wanted, z-scores of other measures);
// the population gives every skeletal measure that goes with them, by its
// own correlations; and the body's segment lengths are solved so the
// skeleton's landmarks meet those measures in the anthropometric stance.
//
// The reference figure (bodyOf()) stays as it is: the exercises are authored
// on it. Fitted bodies are the anatomical ones, and every motion resolves
// onto them as onto any other body.

/** Standing as measured: upright, feet a little apart, arms hanging at the sides, palms in. */
export function anthropometricPose(body: Body): Pose {
  const pose = bindPose(body);
  const sc = body.scale;
  const a = (7 * Math.PI) / 180;
  const sy = pose.pelvis[1] + body.torso - 0.03 * sc;
  const reach = body.upperArm + body.forearm - 0.02 * sc;
  const hand = (s: number): V3 => [s * (body.shoulderHalf + reach * Math.sin(a)), sy - reach * Math.cos(a), 0.015 * sc];
  return { ...pose, hands: [hand(1), hand(-1)] };
}

/** How far the arms are held from the body in the fitting pose, degrees from hanging (AUTHORED: near the template's own stance). */
const FITTING_ARMS = 32;
/** The ankles' distance from the midline in the fitting pose, as a multiple of the hips' (AUTHORED). */
const FITTING_FEET = 1.9;

/**
 * The pose the fat and the skin are built in: standing with the arms and the
 * feet held apart, so no layer closes over the gap between arm and flank or
 * between the thighs. Posed bodies carry the finished layers from here.
 */
export function fittingPose(body: Body): Pose {
  const pose = bindPose(body);
  const sc = body.scale, a = (FITTING_ARMS * Math.PI) / 180;
  const sy = pose.pelvis[1] + body.torso - 0.03 * sc;
  const reach = (body.upperArm + body.forearm) * 0.985;
  const hand = (s: number): V3 => [s * (body.shoulderHalf + reach * Math.sin(a)), sy - reach * Math.cos(a), 0.06 * sc];
  const x = body.hipHalf * FITTING_FEET, leg = pose.pelvis[1] - pose.feet[0][1], out = x - Math.abs(pose.feet[0][0]);
  const drop = leg - Math.sqrt(leg * leg - out * out);
  const [px, py, pz] = pose.pelvis;
  const at = hand(1), other = hand(-1);
  return {
    ...pose,
    pelvis: [px, py - drop, pz],
    hands: [[at[0], at[1] - drop, at[2]], [other[0], other[1] - drop, other[2]]],
    feet: [[x, pose.feet[0][1], pose.feet[0][2]], [-x, pose.feet[1][1], pose.feet[1][2]]],
  };
}

type Landmarks = Record<string, V3>;
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * How each measure is taken on our skeleton, from landmark positions in the
 * anthropometric stance (heights above the floor at y = 0). Surface landmarks
 * where the instrument touches skin over bone; bony ones where it presses to the bone.
 */
export const MEASURED_AS: Partial<Record<MeasureId, (l: Landmarks) => number>> = {
  stature: (l) => l.vertexSkin[1],
  cervicaleheight: (l) => l.cervicale[1],
  suprasternaleheight: (l) => l.sternalNotch[1],
  acromialheight: (l) => l.acromionL[1],
  tenthribheight: (l) => l.tenthRibL[1],
  iliocristaleheight: (l) => l.iliacCrestL[1],
  trochanterionheight: (l) => l.greaterTrochanterL[1],
  lateralfemoralepicondyleheight: (l) => l.lateralFemoralEpicondyleL[1],
  kneeheightmidpatella: (l) => l.patellaL[1],
  tibialheight: (l) => l.tibialeMedialeL[1],
  lateralmalleolusheight: (l) => l.lateralMalleolusL[1],
  wristheight: (l) => l.ulnarStyloidL[1],
  biacromialbreadth: (l) => dist(l.acromionSkinL, l.acromionSkinR),
  bicristalbreadth: (l) => dist(l.iliacCrestL, l.iliacCrestR),
  bimalleolarbreadth: (l) => dist(l.lateralMalleolusSkinL, l.medialMalleolusSkinL),
  acromionradialelength: (l) => dist(l.acromionL, l.radialeL),
  radialestylionlength: (l) => dist(l.radialeL, l.radialStyloidL),
  footlength: (l) => dist(l.heelSkinL, l.toeTipL),
  headlength: (l) => dist(l.glabellaSkin, l.opisthocranionSkin),
  bizygomaticbreadth: (l) => dist(l.zygionSkinL, l.zygionSkinR),
};

/**
 * The measures the segment lengths are solved for, one or more per segment.
 * The others in MEASURED_AS are reported, not fitted: the skeleton's shape,
 * not its sizing, decides them (DESIGN.md §5.3), and their residuals are
 * findings for the skeleton's geometry.
 */
export const FITTED: readonly MeasureId[] = ["stature", "suprasternaleheight", "acromialheight", "iliocristaleheight", "tibialheight", "lateralmalleolusheight", "biacromialbreadth", "bicristalbreadth", "acromionradialelength", "radialestylionlength", "footlength"];

/** The segment lengths solved for. */
const SOLVED: readonly (keyof Segments)[] = ["hipHalf", "shoulderHalf", "torso", "neck", "head", "upperArm", "forearm", "thigh", "shin", "ankle", "foot"];

/** How far a segment may stray from the reference proportions before the fit resists, as a log-ratio SD. */
const PRIOR_SD = 0.15;

/** Every measure in MEASURED_AS, taken on a body in the anthropometric stance. */
export function measuresOf(body: Body, sex?: Sex): Partial<Record<MeasureId, number>> {
  const l = landmarkPositions(solve(anthropometricPose(body), body), body, { sex });
  return Object.fromEntries(Object.entries(MEASURED_AS).map(([m, f]) => [m, f!(l)]));
}

export interface FitSpec {
  sex: Sex;
  /** Standing height, metres. */
  stature: number;
  /** Departures from the typical for this sex and stature, in conditional SDs, applied in order (see resolve). */
  z?: Partial<Record<MeasureId, number>>;
  population?: Population;
}

export interface SkeletonFit {
  body: Body;
  /** The population's measures for this body: every one, from conditioning on stature and the z-scores. */
  target: Record<MeasureId, number>;
  /** What the fitted skeleton measures. */
  measured: Partial<Record<MeasureId, number>>;
  /** (measured − target) / conditional SD for each measure taken, fitted or not. */
  z: Partial<Record<MeasureId, number>>;
  /** Root mean square of the fitted measures' residuals, metres. */
  rms: number;
}

/**
 * A body whose skeleton meets the population's measures for this sex and
 * stature: Gauss–Newton with damping on the logs of the segment lengths,
 * residuals in units of each measure's conditional SD, and a weak pull
 * towards the reference proportions for what the measures leave free.
 */
export function fitSkeleton(spec: FitSpec): SkeletonFit {
  const pop = spec.population ?? ANSUR2;
  const { sex, stature } = spec;
  const target = resolve(pop, sex, { stature }, spec.z);
  const spread = pop.conditional(sex, { stature, ...(spec.z ? Object.fromEntries(Object.keys(spec.z).map((m) => [m, target[m as MeasureId]])) : {}) }).sd;
  // Stature is known exactly; fit it to a millimetre.
  const sd = (m: MeasureId) => (m === "stature" ? 0.001 : Math.max(spread[m], 0.002));
  const ref = bodyOf({ height: stature });
  const x0 = SOLVED.map((k) => Math.log(ref[k]));
  const bodyAt = (x: number[]) => bodyOf({ height: stature, segments: Object.fromEntries(SOLVED.map((k, i) => [k, Math.exp(x[i])])) });
  const residuals = (x: number[]): number[] => {
    const m = measuresOf(bodyAt(x), sex);
    return [...FITTED.map((k) => (m[k]! - target[k]) / sd(k)), ...x.map((v, i) => (v - x0[i]) / PRIOR_SD)];
  };
  let x = [...x0];
  let r = residuals(x);
  let cost = r.reduce((a, v) => a + v * v, 0);
  let damping = 1e-3;
  for (let it = 0; it < 30 && cost > 1e-12; it++) {
    const h = 1e-4;
    const J = x.map((_, j) => {
      const xp = [...x];
      xp[j] += h;
      return residuals(xp).map((v, i) => (v - r[i]) / h);
    });
    // Normal equations (JᵀJ + λ diag) δ = −Jᵀr, J stored by column.
    const A = J.map((a) => J.map((b) => a.reduce((s, v, i) => s + v * b[i], 0)));
    const g = J.map((a) => a.reduce((s, v, i) => s + v * r[i], 0));
    let improved = false;
    for (let tries = 0; tries < 8 && !improved; tries++) {
      const M = A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + damping) : v)));
      const step = solveLinear(M, g.map((v) => -v));
      const xn = x.map((v, i) => v + step[i]);
      const rn = residuals(xn);
      const cn = rn.reduce((a, v) => a + v * v, 0);
      if (cn < cost) {
        improved = true;
        const done = cost - cn < 1e-9 * cost;
        x = xn; r = rn; cost = cn;
        damping = Math.max(damping / 3, 1e-7);
        if (done) it = Infinity;
      } else damping *= 10;
    }
    if (!improved) break;
  }
  const body = bodyAt(x);
  const measured = measuresOf(body, sex);
  const z = Object.fromEntries(Object.entries(measured).map(([m, v]) => [m, (v! - target[m as MeasureId]) / Math.max(spread[m as MeasureId], 1e-6)])) as Partial<Record<MeasureId, number>>;
  z.stature = (measured.stature! - stature) / 0.001;
  const rms = Math.sqrt(FITTED.reduce((a, m) => a + (measured[m]! - target[m]) ** 2, 0) / FITTED.length);
  return { body, target, measured, z, rms };
}

/** Gaussian elimination with partial pivoting for a small dense system. */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    for (let i = c + 1; i < n; i++) {
      const f = M[i][c] / M[c][c];
      for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}
