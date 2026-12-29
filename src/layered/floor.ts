import { boneFrames, type BoneFrame } from "../frames.js";
import type { Skeleton } from "../rig.js";
import type { Grips } from "../three/figure.js";
import type { V3 } from "../types.js";
import { add, dot, len, mul, sub } from "../vec.js";
import type { BodyLayerMesh } from "./body.js";
import { groundOf, HEELS_DROP, holdOf, LYING, ON_ELBOWS, ON_TOES, PALMS_DOWN, SEAT } from "./exercises.js";
import { clamp, ease, feet, handMaker, SIDES, type HandMaker } from "./frames.js";

// The body put down on what it is on: a lying back, the feet and bare hands rest
// on the floor or the mat, whatever this body's shape. The poses are written for
// a slimmer figure, so the layered one would lie, stand and lean a little way
// into the floor.

/** How much of a change in a correction is taken up each frame: quicker out of the floor than back (TUNED at 60 a second). */
const RISE = 0.6;
const PACE = 0.3;
/** The most a part is moved (metres; AUTHORED). */
const MOST = 0.07;
/** Near enough (metres). */
const CLOSE = 5e-4;

const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];
const both = (f: (i: 0 | 1) => V3): [V3, V3] => [f(0), f(1)];
const cap = (x: number) => clamp(x, -MOST, MOST);
/** Part of the way down for a part a little over the floor, all the way when it is all but on it. */
const settle = (d: number) => (d < 0 ? d * ease((0.05 + d) / 0.03) : d);

// ── The skin's outermost points ────────────────────────────────────────────

/** The frames that move each part. */
const PARTS = { trunk: [0, 15, 16, 17, 18], foot0: [13, 27], foot1: [14, 28], hand0: [7], hand1: [8], fore0: [3, 5], fore1: [4, 6] };
type PartName = keyof typeof PARTS;
/** A point as each of its frames holds it: frame, share, place in that frame. */
type HeldPoint = [frame: number, share: number, at: V3][];
type Points = Record<PartName, HeldPoint[]>;

/** 48 directions spread evenly over a sphere. */
const DIRECTIONS: readonly V3[] = Array.from({ length: 48 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 48;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996;
  return [r * Math.cos(a), y, r * Math.sin(a)];
});

const known = new WeakMap<BodyLayerMesh, Points>();

/** The skin's outermost points on each part. A hand is measured open, as it is on the floor. */
function outermost(skin: BodyLayerMesh): Points {
  let points = known.get(skin);
  if (!points) {
    points = Object.fromEntries(Object.keys(PARTS).map((name) => [name, outermostOf(skin, name as PartName)])) as Points;
    known.set(skin, points);
  }
  return points;
}

function outermostOf(skin: BodyLayerMesh, name: PartName): HeldPoint[] {
  const frames: readonly number[] = PARTS[name];
  const P = (name.startsWith("hand") && skin.open) || skin.position;
  const n = P.length / 3;
  const chosen = new Set<number>();
  for (const b of frames) {
    const top = DIRECTIONS.map(() => -1e9);
    const at = DIRECTIONS.map(() => -1);
    for (let v = 0; v < n; v++) {
      let w = 0;
      for (let j = 0; j < 4; j++) if (skin.skinIndex[4 * v + j] === b) w += skin.skinWeight[4 * v + j];
      if (w < 0.5) continue;
      const x = P[3 * v];
      const y = P[3 * v + 1];
      const z = P[3 * v + 2];
      for (let k = 0; k < 48; k++) {
        const D = DIRECTIONS[k];
        const d = x * D[0] + y * D[1] + z * D[2];
        if (d > top[k]) {
          top[k] = d;
          at[k] = v;
        }
      }
    }
    for (const v of at) if (v >= 0) chosen.add(v);
  }
  return [...chosen].map((v) => {
    const p: V3 = [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
    const held: HeldPoint = [];
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const b = skin.skinIndex[4 * v + j];
      const w = skin.skinWeight[4 * v + j];
      if (!w || !frames.includes(b)) continue;
      const f = skin.bind[b];
      const d = sub(p, f.o);
      sum += w;
      held.push([b, w, [dot(d, f.x), dot(d, f.y), dot(d, f.z)]]);
    }
    for (const q of held) q[1] /= sum;
    return held;
  });
}

function lowest(points: HeldPoint[], F: Record<number, BoneFrame>): number {
  let low = 1e9;
  for (const p of points) {
    let y = 0;
    for (const [b, w, l] of p) {
      const f = F[b];
      y += w * (f.o[1] + f.x[1] * l[0] + f.y[1] * l[1] + f.z[1] * l[2]);
    }
    if (y < low) low = y;
  }
  return low;
}

// ── Moving a skeleton's parts ──────────────────────────────────────────────

/** A limb's middle joint and far end again, after its ends have moved: same bones, bent the same way. The far end comes in when it is out of reach. */
function bend(root: V3, joint: V3, end: V3, root1: V3, end1: V3): [joint: V3, end: V3] {
  const p = len(sub(joint, root));
  const q = len(sub(end, joint));
  const most = (p + q) * 0.9995;
  let d = sub(end1, root1);
  let l = len(d);
  if (l > most) {
    end1 = add(root1, mul(d, most / l));
    d = sub(end1, root1);
    l = most;
  }
  const u = mul(d, 1 / l);
  const old = sub(end, root);
  const t = mul(old, 1 / (len(old) || 1));
  let side = sub(joint, add(root, mul(t, dot(sub(joint, root), t))));
  side = sub(side, mul(u, dot(side, u)));
  const x = (p * p - q * q + l * l) / (2 * l);
  return [add(add(root1, mul(u, x)), mul(side, Math.sqrt(Math.max(0, p * p - x * x)) / (len(side) || 1))), end1];
}

/** The upper body moved up by `d` over planted toes, the hips part of the way; the hands go by `hand(i)`. */
function lean(sk: Skeleton, d: number, hand: (i: 0 | 1) => number): void {
  const { shoulder, hip } = sk;
  for (const k of ["chest", "neck", "head"] as const) sk[k] = up(sk[k], d);
  sk.pelvis = up(sk.pelvis, d * 0.6);
  sk.shoulder = both((i) => up(shoulder[i], d));
  sk.hip = both((i) => up(hip[i], d * 0.6));
  for (const i of SIDES) {
    [sk.elbow[i], sk.hand[i]] = bend(shoulder[i], sk.elbow[i], sk.hand[i], sk.shoulder[i], up(sk.hand[i], hand(i)));
    [sk.knee[i], sk.ankle[i]] = bend(hip[i], sk.knee[i], sk.ankle[i], sk.hip[i], sk.ankle[i]);
  }
}

// ── A body at rest on its floor ────────────────────────────────────────────

/** A skeleton as this body holds it, with its hands' frames. */
export type Rested = (sk: Skeleton, grips?: Grips) => { sk: Skeleton; held: [BoneFrame, BoneFrame] };

/** Puts one figure down for an exercise. Corrections come and go over a few frames, so each figure needs its own. */
export function rester(skin: BodyLayerMesh, id: string): Rested {
  const hold = handMaker(holdOf(id));
  const points = outermost(skin);
  const floor = groundOf(id);
  const toes: number[] = [];
  const kept: Partial<Record<PartName, number>> = {};
  // So that no joint snaps.
  const slow = (part: PartName, d: number): number => {
    const was = kept[part];
    return (kept[part] = was === undefined ? d : was + (d - was) * (d > was ? RISE : PACE));
  };
  return (given, grips) => {
    const copy = ([l, r]: [V3, V3]): [V3, V3] => [l, r];
    const sk: Skeleton = { ...given, ankle: copy(given.ankle), toe: copy(given.toe), knee: copy(given.knee), hand: copy(given.hand), elbow: copy(given.elbow) };
    if (LYING.has(id)) lie(sk, points, floor - (SEAT[id] ?? 0));
    if (!HEELS_DROP.has(id)) stand(sk, id, points, floor, toes, slow);
    const held = hold(sk, grips);
    lay(sk, id, points, floor, held, grips, slow);
    if (ON_ELBOWS.has(id)) prop(sk, id, points, floor);
    return { sk, held };
  };
}

/** The back or seat comes down on the mat. Feet and hands in the air go with the body; those on the floor stay. */
function lie(sk: Skeleton, points: Points, floor: number): void {
  const d = cap(floor - lowest(points.trunk, boneFrames(sk)));
  const { hip, shoulder } = sk;
  for (const k of ["pelvis", "chest", "neck", "head"] as const) sk[k] = up(sk[k], d);
  sk.hip = both((i) => up(hip[i], d));
  sk.shoulder = both((i) => up(shoulder[i], d));
  for (const i of SIDES) {
    const ankle = sk.ankle[i];
    const foot = d * ease((ankle[1] - 0.12) / 0.1);
    const hand = d * ease((sk.hand[i][1] - 0.06) / 0.08);
    [sk.knee[i], sk.ankle[i]] = bend(hip[i], sk.knee[i], ankle, sk.hip[i], up(ankle, foot));
    sk.toe[i] = add(sk.toe[i], sub(sk.ankle[i], ankle));
    [sk.elbow[i], sk.hand[i]] = bend(shoulder[i], sk.elbow[i], sk.hand[i], sk.shoulder[i], up(sk.hand[i], hand));
  }
}

/** The soles come out of the floor, and planted toes down onto it. */
function stand(sk: Skeleton, id: string, points: Points, floor: number, toes: number[], slow: (part: PartName, d: number) => number): void {
  const was = [...toes];
  for (const i of SIDES) {
    const part = `foot${i}` as const;
    const hip = sk.hip[i];
    const knee = sk.knee[i];
    const ankle = sk.ankle[i];
    const toe = sk.toe[i];
    const put = (d: number) => {
      [sk.knee[i], sk.ankle[i]] = bend(hip, knee, ankle, hip, up(ankle, d));
      sk.toe[i] = add(toe, sub(sk.ankle[i], ankle));
    };
    let all = 0;
    for (let n = 0; n < 3; n++) {
      const F = boneFrames(sk);
      const now = [...was];
      feet(F, i, sk.body.scale, { floor, toes: now });
      toes[i] = now[i];
      let d = floor - lowest(points[part], F);
      if (d < 0) d = ON_TOES.has(id) ? settle(d) : Math.max(d, -all);
      if (Math.abs(d) < CLOSE) break;
      put((all = cap(all + d)));
    }
    put(slow(part, all));
  }
}

/** Bare hands come out of the floor, and palms that carry the body down onto it. */
function lay(sk: Skeleton, id: string, points: Points, floor: number, held: [BoneFrame, BoneFrame], grips: Grips | undefined, slow: (part: PartName, d: number) => number): void {
  const rise = SIDES.map((i) => {
    if (grips?.[i]) return 0;
    let d = cap(floor - lowest(points[`hand${i}`], { 7: held[0], 8: held[1] }));
    if (d < 0) d = PALMS_DOWN.has(id) ? settle(d) : 0;
    return slow(`hand${i}`, d);
  });
  for (const i of SIDES) if (rise[i]) held[i] = { ...held[i], o: up(held[i].o, rise[i]) };
  // Straight arms cannot reach for the floor: in a push-up the body comes with its hands.
  if (id === "e-pushup") lean(sk, (rise[0] + rise[1]) / 2, (i) => rise[i]);
  else for (const i of SIDES) if (rise[i]) [sk.elbow[i], sk.hand[i]] = bend(sk.shoulder[i], sk.elbow[i], sk.hand[i], sk.shoulder[i], up(sk.hand[i], rise[i]));
}

/** A forearm on the floor carries the shoulder over it, and the trunk turns about the toes. */
function prop(sk: Skeleton, id: string, points: Points, floor: number): void {
  for (let n = 0; n < 6; n++) {
    const F = boneFrames(sk);
    const lower = sk.elbow[0][1] <= sk.elbow[1][1] ? 0 : 1;
    const down = id === "e-plank" ? SIDES : ([lower] as const);
    const d = cap(floor - Math.min(...down.map((i) => lowest(points[`fore${i}`], F))));
    if (Math.abs(d) < CLOSE) break;
    const high = sk.elbow.map((e) => e[1] >= 0.2);
    lean(sk, d, (i) => (high[i] ? d * 0.6 : 0));
  }
}
