import { fittingPose } from "../anatomy/fit.js";
import { bodyOf, REFERENCE_HEIGHT, type Segments } from "../body.js";
import type { BoneFrame } from "../frames.js";
import { solve } from "../rig.js";
import type { V3 } from "../types.js";
import { comb, dot, sub } from "../vec.js";
import type { BodyLayer, BodyLayerMesh, LayeredBody } from "./body.js";
import { clamp, ease, FRAME_COUNT, twistFrames } from "./frames.js";

// A built body made taller, broader, longer in the limbs, more muscled or
// heavier, all its layers alike, as `fitBody` does for the sculpted figure:
// every point follows its bones from the old rest pose to the new, stretched
// along and across them.

/** Height in metres; the rest against the body as built: 1 as it is, and for fat 0. */
export interface BodyShape {
  height: number;
  shoulders: number;
  hips: number;
  arms: number;
  legs: number;
  muscle: number;
  fat: number;
}

export interface ShapeFactor {
  label: string;
  min: number;
  max: number;
  step: number;
  /** The body as built. Its height is its own. */
  at?: number;
}

/** The factors and how far they go. AUTHORED ranges, kept to what still looks and moves well. */
export const SHAPE_FACTORS: Record<keyof BodyShape, ShapeFactor> = {
  height: { label: "Height", min: 1.5, max: 2, step: 0.01 },
  shoulders: { label: "Shoulders", min: 0.88, max: 1.14, step: 0.01, at: 1 },
  hips: { label: "Hips", min: 0.88, max: 1.14, step: 0.01, at: 1 },
  arms: { label: "Arm length", min: 0.92, max: 1.08, step: 0.01, at: 1 },
  legs: { label: "Leg length", min: 0.92, max: 1.08, step: 0.01, at: 1 },
  muscle: { label: "Muscle", min: 0.85, max: 1.25, step: 0.01, at: 1 },
  fat: { label: "Body fat", min: 0, max: 1.6, step: 0.02, at: 0 },
};
const FACTORS = Object.keys(SHAPE_FACTORS) as (keyof BodyShape)[];

/** A built body's own shape. */
export const shapeOf = (data: Pick<LayeredBody, "body">): BodyShape =>
  Object.fromEntries(FACTORS.map((k) => [k, SHAPE_FACTORS[k].at ?? data.body.height])) as unknown as BodyShape;

/** Which main frame carries each of the 29: the trunk's share one, twists go with their limb, toes with their foot. */
const MAIN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 0, 0, 0, 5, 6, 5, 6, 3, 4, 3, 4, 13, 14];
const TRUNK = 0;
const NECK = 1;
const HEAD = 2;
type Limb = "upperArm" | "forearm" | "thigh" | "shin";
const LIMB: Readonly<Record<number, Limb>> = { 3: "upperArm", 4: "upperArm", 5: "forearm", 6: "forearm", 9: "thigh", 10: "thigh", 11: "shin", 12: "shin" };

/** Where along a limb its muscle and fat lie thickest, and how far they spread (AUTHORED): [how much, middle, spread]. */
const FLESH: Record<Limb, { muscle: V3; fat: V3 }> = {
  upperArm: { muscle: [0.8, 0.5, 0.38], fat: [0.26, 0.35, 0.42] },
  forearm: { muscle: [0.6, 0.3, 0.35], fat: [0.14, 0.25, 0.4] },
  thigh: { muscle: [0.65, 0.4, 0.42], fat: [0.17, 0.1, 0.5] },
  shin: { muscle: [0.65, 0.3, 0.32], fat: [0.13, 0.3, 0.4] },
};
const FEMALE_THIGH_FAT = 0.24;

const bell = (x: number, middle: number, spread: number) => Math.exp(-(((x - middle) / spread) ** 2));
const inFrame = (f: BoneFrame, d: V3): V3 => [dot(d, f.x), dot(d, f.y), dot(d, f.z)];
const outOf = (f: BoneFrame, l: V3): V3 => comb([f.x, l[0]], [f.y, l[1]], [f.z, l[2]]);
const local = (f: BoneFrame, p: V3): V3 => inFrame(f, sub(p, f.o));
const world = (f: BoneFrame, l: V3): V3 => comb([f.o, 1], [f.x, l[0]], [f.y, l[1]], [f.z, l[2]]);

/**
 * A body in another shape. Anything left out stays as built, and values are kept to `SHAPE_FACTORS`' ranges.
 * Always shape the body as loaded, not one already shaped. The result fetches further layers of its own.
 */
export function reshape(data: LayeredBody, want: Partial<BodyShape>): LayeredBody {
  const built = shapeOf(data);
  const s = { ...built };
  for (const k of FACTORS) if (want[k] !== undefined) s[k] = clamp(want[k]!, SHAPE_FACTORS[k].min, SHAPE_FACTORS[k].max);
  if (FACTORS.every((k) => Math.abs(s[k] - built[k]) < 1e-6)) return data;

  const B = data.body;
  const k = s.height / B.height;
  const female = data.name === "female";
  const ratio: Partial<Record<keyof Segments, number>> = { hipHalf: s.hips, shoulderHalf: s.shoulders, upperArm: s.arms, forearm: s.arms, thigh: s.legs, shin: s.legs };
  const segments: Partial<Segments> = {};
  for (const n of ["hipHalf", "shoulderHalf", "torso", "neck", "head", "upperArm", "forearm", "thigh", "shin", "ankle", "foot"] as const) segments[n] = B[n] * k * (ratio[n] ?? 1);
  const body = bodyOf({ height: B.scale * k * REFERENCE_HEIGHT, segments });
  const before = twistFrames(solve(fittingPose(B), B));
  const after = solve(fittingPose(body), body);
  const afterFrames = twistFrames(after);

  /** How much a point `l` of a main frame grows across the bone: [side, front and back]. AUTHORED, by eye. */
  const grow = (m: number, l: V3, layer: BodyLayer): [number, number] => {
    if (layer === "bones") return [1, 1];
    const muscle = s.muscle - 1;
    const fat = layer === "muscles" ? 0 : s.fat;
    if (m === TRUNK) {
      const t = l[1] / B.torso;
      const front = ease((l[2] / B.scale + 0.03) / 0.09);
      const chest = bell(t, 0.78, 0.24);
      const belly = bell(t, 0.22, female ? 0.26 : 0.3);
      const seat = bell(t, -0.12, 0.26);
      return [
        1 + muscle * 0.45 * chest + fat * ((female ? 0.13 : 0.2) * belly + (female ? 0.17 : 0.09) * seat + 0.08 * chest),
        1 + muscle * 0.6 * chest + fat * (front * (female ? 0.3 : 0.48) * belly + (1 - front) * ((female ? 0.2 : 0.13) * seat + 0.1 * belly) + 0.13 * chest),
      ];
    }
    if (m === NECK) return [1 + 0.35 * muscle + 0.16 * fat, 1 + 0.35 * muscle + 0.16 * fat];
    const limb = LIMB[m];
    if (!limb) return [1, 1];
    const t = l[1] / B[limb];
    const f = FLESH[limb];
    const q = 1 + muscle * f.muscle[0] * bell(t, f.muscle[1], f.muscle[2]) + fat * (limb === "thigh" && female ? FEMALE_THIGH_FAT : f.fat[0]) * bell(t, f.fat[1], f.fat[2]);
    return [q, q];
  };
  const move = (m: number, p: V3, from: BoneFrame[], to: BoneFrame[], layer: BodyLayer): V3 => {
    const l = local(from[m], p);
    const [side, deep] = grow(m, l, layer);
    let across = k;
    let along = k;
    if (m === TRUNK) across = k * (s.hips + (s.shoulders - s.hips) * clamp(l[1] / B.torso, 0, 1));
    else along = k * (ratio[LIMB[m]] ?? 1);
    return world(to[m], [l[0] * across * side, l[1] * along, l[2] * k * deep]);
  };

  const reshaped = (layer: BodyLayer, l: BodyLayerMesh): BodyLayerMesh => {
    // Hands that close round a handle have frames of their own, kept as they lie in the skeleton's.
    const hands = [7, 8].map((h): BoneFrame => {
      const f = l.bind[h];
      const o = local(before[h], f.o).map((v) => v * k) as V3;
      const turn = (v: V3) => outOf(afterFrames[h], inFrame(before[h], v));
      return { o: world(afterFrames[h], o), x: turn(f.x), y: turn(f.y), z: turn(f.z) };
    });
    const bind = twistFrames(after, hands);
    const share = new Float64Array(FRAME_COUNT);
    const shift = (P: Float32Array) => {
      const out = new Float32Array(P.length);
      for (let v = 0; v < P.length / 3; v++) {
        const p: V3 = [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
        share.fill(0);
        for (let j = 0; j < 4; j++) share[MAIN[l.skinIndex[4 * v + j]]] += l.skinWeight[4 * v + j];
        for (let m = 0; m < 15; m++) {
          if (!share[m]) continue;
          const q = move(m, p, l.bind, bind, layer);
          for (let c = 0; c < 3; c++) out[3 * v + c] += share[m] * q[c];
        }
      }
      return out;
    };
    return { ...l, position: shift(l.position), open: l.open && shift(l.open), bind };
  };

  const layers: LayeredBody["layers"] = {};
  const take = () => {
    for (const [name, l] of Object.entries(data.layers) as [BodyLayer, BodyLayerMesh][]) layers[name] ??= reshaped(name, l);
  };
  take();
  const head = data.place;
  return {
    ...data,
    body,
    layers,
    place: { s: head.s * k, o: world(afterFrames[HEAD], local(before[HEAD], head.o).map((v) => v * k) as V3) },
    load: async (more) => {
      await data.load(more);
      take();
    },
  };
}
