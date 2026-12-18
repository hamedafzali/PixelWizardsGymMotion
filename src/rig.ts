import type { Anchor, Pose, V3 } from "./types.js";
import { bodyOf, hingeLimit, JOINTS, type Body } from "./body.js";
import { add, comb, cross, dot, len, mid, mul, norm, rad, sub } from "./vec.js";

/** The reference figure (1.78 m): the body exercises are written for, and every function's default. */
export const BODY: Body = bodyOf();

/** The reference figure's pelvis height when standing tall. */
export const STAND = BODY.ankle + BODY.shin + BODY.thigh;
export const ARM = BODY.upperArm + BODY.forearm;
export const LEG = BODY.thigh + BODY.shin;

export interface Frame {
  up: V3; // along the spine, towards the head
  fwd: V3; // the way the chest faces
  left: V3; // the figure's own left
}

/** Torso frame from [pitch, yaw, roll] in degrees (applied roll → pitch → yaw). */
export function frameOf([pitch, yaw, roll]: V3): Frame {
  const p = rad(pitch);
  const y = rad(yaw);
  const r = rad(roll);
  const rot = (v: V3): V3 => {
    // roll about Z
    let [x, yy, z] = v;
    [x, yy] = [x * Math.cos(r) - yy * Math.sin(r), x * Math.sin(r) + yy * Math.cos(r)];
    // pitch about X
    [yy, z] = [yy * Math.cos(p) - z * Math.sin(p), yy * Math.sin(p) + z * Math.cos(p)];
    // yaw about Y
    [x, z] = [x * Math.cos(y) + z * Math.sin(y), -x * Math.sin(y) + z * Math.cos(y)];
    return [x, yy, z];
  };
  return { up: rot([0, 1, 0]), fwd: rot([0, 0, 1]), left: rot([1, 0, 0]) };
}

/** Converts torso-local [left, up, fwd] offsets to world, from a point. */
export function local(origin: V3, f: Frame, [l, u, fw]: V3): V3 {
  return comb([origin, 1], [f.left, l], [f.up, u], [f.fwd, fw]);
}

export const sideSign = (i: 0 | 1) => (i === 0 ? 1 : -1);

/** Chest (base of neck) for a pelvis and torso orientation. */
export function chestOf(pelvis: V3, torso: V3, body: Body = BODY): V3 {
  return add(pelvis, mul(frameOf(torso).up, body.torso));
}

/** Shoulder joint (0 = left, 1 = right). */
export function shoulderOf(pelvis: V3, torso: V3, i: 0 | 1, shrug = 0, body: Body = BODY): V3 {
  const f = frameOf(torso);
  return local(chestOf(pelvis, torso, body), f, [sideSign(i) * body.shoulderHalf, -0.03 * body.scale + shrug, 0]);
}

/** Range of the spine between pelvis and chest, degrees of flexion (− is extension). */
export const SPINE_RANGE = JOINTS.spine.limits.flex!;
/** Range of the spine's rotation between pelvis and chest, degrees (+ the chest turns left). */
export const TWIST_RANGE = JOINTS.spine.limits.turn!;
/** Range of the head on the neck, degrees of flexion. */
export const NECK_RANGE = JOINTS.neck.limits.flex!;

const clamp = (x: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, x));

/** Pelvis frame for a chest orientation and spine flexion and twist: the chest's, pitched back by the flexion and turned back by the twist. */
export function pelvisFrameOf(torso: V3, spine = 0, twist = 0): Frame {
  return frameOf([torso[0] - clamp(spine, SPINE_RANGE), torso[1] - clamp(twist, TWIST_RANGE), torso[2]]);
}

/** Hip joint (0 = left, 1 = right), on the pelvis for the given spine flexion and twist. */
export function hipOf(pelvis: V3, torso: V3, i: 0 | 1, spine = 0, body: Body = BODY, twist = 0): V3 {
  return local(pelvis, pelvisFrameOf(torso, spine, twist), [sideSign(i) * body.hipHalf, -0.02 * body.scale, 0]);
}

/** The way the hips face, upright: the chest's, turned back by the spine's twist. The knees point this way unless a pose says otherwise. */
const hipsFacing = (pose: Pose): Frame => (pose.twist ? frameOf([pose.torso[0], pose.torso[1] - clamp(pose.twist, TWIST_RANGE), pose.torso[2]]) : frameOf(pose.torso));

/** Hip flexion in degrees of a thigh on a pelvis frame: 0 hanging straight down, 90 forwards, − behind. */
export function hipFlexion(f: Frame, hip: V3, knee: V3): number {
  const t = sub(knee, hip);
  const a = (Math.atan2(dot(t, f.fwd), -dot(t, f.up)) * 180) / Math.PI;
  // Folded past the thigh pointing straight up the pelvis reads on from 180,
  // not round to −180: no hip extends 120° behind (as shoulderFlex in audit.ts).
  return a < -120 ? a + 360 : a;
}

/** How far the hips flex and extend before the lower back has to help (degrees). */
export const HIP_RANGE = [-12, 112] as const;
/** Lowest the reference figure's knee joint goes: a kneecap resting on the floor. Scales with the body. */
export const KNEE_FLOOR = 0.06;

/**
 * Spine flexion the legs force on a neutral back: past the hips' range the
 * pelvis tilts and the lower back takes most of the excess, as in a deep
 * squat or a high kick. Hinges and squats within range keep a neutral spine.
 */
export function autoSpine(flex: [number, number]): number {
  const hi = Math.max(...flex);
  const lo = Math.min(...flex);
  return clamp(0.6 * Math.max(0, hi - HIP_RANGE[1]) + 0.6 * Math.min(0, lo - HIP_RANGE[0]), [-25, 40]);
}

/**
 * Scapular rhythm: where the shoulder joint moves on the rib cage for an
 * upper arm direction, in metres along the chest frame. The blade glides
 * forwards round the ribs as the arm reaches forwards or across the body,
 * back as the elbow drives behind, and up as the arm rises overhead. A
 * nearly straight arm keeps its shoulder put, so it still reaches its grip.
 */
export function scapula(f: Frame, i: 0 | 1, upperArm: V3, straight: number, scale = 1): V3 {
  const s = sideSign(i);
  const a = norm(upperArm);
  const fw = dot(a, f.fwd);
  const up = dot(a, f.up);
  const out = dot(a, f.left) * s;
  const protract = Math.min(0.035, Math.max(-0.028, 0.03 * fw + 0.022 * Math.max(0, -out)));
  const elevate = 0.035 * Math.max(0, up) ** 2;
  const k = (1 - straight) * scale;
  return comb([f.fwd, protract * k], [f.up, elevate * k], [f.left, -s * 0.35 * Math.max(0, protract) * k]);
}

/**
 * A hand asked for beyond the straight arm: the blade slides the shoulder
 * after it round the ribs (up overhead, down for a hanging bar, forwards in a
 * reach), never out to the side, by at most a few centimetres, easing in so
 * the last of it comes slowly.
 */
function reachGlide(f: Frame, sh: V3, hand: V3, body: Body): V3 {
  const to = sub(hand, sh);
  const d = len(to);
  // Setting off a little before the arm runs out, and gently, so the shoulder doesn't jerk into motion.
  const x = d - (body.upperArm + body.forearm) * (1 - 2 * SOFT_REACH);
  if (x <= 0) return [0, 0, 0];
  const w = 0.02 * body.scale;
  const excess = x < w ? (x * x) / (2 * w) : x - w / 2;
  const along = comb([f.up, dot(to, f.up)], [f.fwd, dot(to, f.fwd)]);
  const n = len(along);
  const k = smoothstep(0.2, 0.4, n / d);
  if (k === 0) return [0, 0, 0];
  const most = 0.045 * body.scale;
  return mul(along, (k * most * (1 - Math.exp(-excess / Math.max(n / d, 0.2) / most))) / n);
}

/** The share of a limb's length over which it eases into full extension. */
const SOFT_REACH = 0.008;

/**
 * Two-bone IK. Places the middle joint so the chain reaches `target` (or as
 * close as the bones allow) and bends towards `pole`. The joint folds at most
 * `maxFlex` degrees, so a hinge stays inside its range.
 */
export function twoBone(root: V3, target: V3, l1: number, l2: number, pole: V3, minY = -Infinity, maxFlex = 180): { joint: V3; end: V3 } {
  let to = sub(target, root);
  let d = len(to);
  const reach = l1 + l2;
  const min = Math.max(Math.abs(l1 - l2), Math.sqrt(Math.max(0, l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(rad(maxFlex))))) + 1e-3;
  const dir = d > 1e-9 ? mul(to, 1 / d) : ([0, -1, 0] as V3);
  // Soft IK: the last bit of reach comes ever more slowly, so the middle
  // joint eases into a straight limb instead of racing to it and stopping
  // dead, which a hard clamp at full length does.
  const soft = reach * SOFT_REACH;
  if (d > reach - soft) d = reach - soft * Math.exp(-(d - reach + soft) / soft);
  // The same at the other end: the hinge eases into its stop.
  if (d < min + soft) d = min + soft * Math.exp(-(min + soft - d) / soft);
  to = mul(dir, d);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  // Component of the pole perpendicular to the chain.
  let perp = sub(pole, mul(dir, dot(pole, dir)));
  if (len(perp) < 1e-6) perp = Math.abs(dir[1]) < 0.9 ? cross(dir, [0, 1, 0]) : cross(dir, [1, 0, 0]);
  perp = norm(perp);
  const c = comb([root, 1], [dir, a]);
  // Below `minY` (a knee in the floor) the joint swings round the chain's
  // axis, as little as it can, until it clears.
  if (c[1] + perp[1] * h < minY && h > 1e-6) {
    const w = cross(dir, perp);
    const R = Math.hypot(perp[1], w[1]);
    const phi = Math.atan2(w[1], perp[1]);
    const k = (minY - c[1]) / (h * Math.max(R, 1e-9));
    let th = phi;
    if (k < 1) {
      const lo = phi - Math.acos(k);
      const hi = phi + Math.acos(k);
      const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
      th = Math.abs(wrap(lo)) < Math.abs(wrap(hi)) ? lo : hi;
    }
    perp = comb([perp, Math.cos(th)], [w, Math.sin(th)]);
  }
  return { joint: comb([c, 1], [perp, h]), end: add(root, to) };
}

export interface Skeleton {
  /** The body solved. */
  body: Body;
  /** Chest frame. */
  frame: Frame;
  /** Pelvis frame; differs from the chest by the spine's bend. */
  pelvisFrame: Frame;
  /** Spine flexion used, degrees. */
  spine: number;
  /** Shoulder-blade glide from its rest place, per side (world, metres). */
  scap: [V3, V3];
  /** The part of `scap` that slid the shoulder after a hand asked for beyond the arm (world, metres). */
  stretch: [V3, V3];
  pelvis: V3;
  chest: V3;
  neck: V3;
  head: V3;
  headFwd: V3;
  shoulder: [V3, V3];
  elbow: [V3, V3];
  hand: [V3, V3];
  hip: [V3, V3];
  knee: [V3, V3];
  ankle: [V3, V3];
  toe: [V3, V3];
}

/** Default elbow direction: back, down and out. */
export const defaultElbowPole = (f: Frame, i: 0 | 1): V3 => comb([f.fwd, -0.6], [f.up, -0.5], [f.left, 0.6 * sideSign(i)]);
/** Default knee direction: the way the chest faces, slightly out. */
export const defaultKneePole = (f: Frame, i: 0 | 1): V3 => comb([f.fwd, 1], [f.left, 0.15 * sideSign(i)]);

/**
 * The trunk as limbs see it: ellipsoids for the rib cage and waist (in the
 * chest frame) and the pelvis (in the pelvis frame), centred and sized in
 * metres from the pelvis centre, matching the body model's surface.
 */
const TRUNK: { c: V3; r: V3; pelvic: boolean }[] = [
  { c: [0, 0.335, 0.004], r: [0.152, 0.175, 0.112], pelvic: false },
  { c: [0, 0.16, 0.004], r: [0.13, 0.12, 0.094], pelvic: false },
  { c: [0, -0.01, -0.012], r: [0.158, 0.1, 0.104], pelvic: true },
];

/** How deep a limb point of radius `r` sits inside the trunk (0 when clear). */
export function trunkDepth(p: V3, r: number, pelvis: V3, f: Frame, pf: Frame, scale = 1): number {
  let depth = 0;
  for (const e of TRUNK) {
    const fr = e.pelvic ? pf : f;
    const d = sub(p, pelvis);
    const q = Math.hypot(
      (dot(d, fr.left) - e.c[0] * scale) / (e.r[0] * scale + r),
      (dot(d, fr.up) - e.c[1] * scale) / (e.r[1] * scale + r),
      (dot(d, fr.fwd) - e.c[2] * scale) / (e.r[2] * scale + r),
    );
    if (q < 1) depth += (1 - q) * Math.min(e.r[0], e.r[2]) * scale;
  }
  return depth;
}

/** Rotates `v` about the unit `axis` by `a` radians. */
function rotateAbout(v: V3, axis: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return comb([v, c], [cross(axis, v), s], [axis, dot(axis, v) * (1 - c)]);
}

/** Upper arm, elbow and forearm sample points, with the reference figure's limb radius at each. */
const ARM_SAMPLES: [number, number][] = [
  [0.45, 0.045],
  [0.75, 0.042],
  [1, 0.04],
  [1.3, 0.037],
  [1.6, 0.034],
  [1.85, 0.03],
];

/**
 * Arm IK that keeps the arm out of the trunk: if the elbow the pole asks for
 * would put the arm through the body, it swings round the shoulder–hand line
 * to the nearest place where the arm clears it.
 */
function clearArm(shoulder: V3, target: V3, pole: V3, pelvis: V3, f: Frame, pf: Frame, body: Body) {
  const sc = body.scale;
  // Each point counts by how far a swing carries it, as a share of the
  // elbow's travel: a graze by the hand, which stays put, is no reason to
  // throw the elbow round, and swinging away from it would snap back the
  // moment it clears.
  // A point's depth counts cubically for its first few millimetres: the
  // swing then starts from rest as the arm meets the trunk, where a linear
  // count would set the elbow moving at once — a jolt at the touch.
  const m = 0.004 * sc;
  const soft = (x: number) => (x < m ? (x * x * x) / (3 * m * m) : x - (2 * m) / 3);
  const depthOf = (arm: { joint: V3; end: V3 }) => {
    let d = 0;
    for (const [t, r] of ARM_SAMPLES) {
      const p = t <= 1 ? comb([shoulder, 1 - t], [arm.joint, t]) : comb([arm.joint, 2 - t], [arm.end, t - 1]);
      d += soft(trunkDepth(p, r * sc, pelvis, f, pf, sc)) * (t <= 1 ? t : 2 - t);
    }
    return d;
  };
  const arm = (pole: V3) => twoBone(shoulder, target, body.upperArm, body.forearm, pole, -Infinity, hingeLimit("elbowL"));
  const first = arm(pole);
  const d0 = depthOf(first);
  if (d0 <= 0) return first;
  const axis = norm(sub(first.end, shoulder));
  const swing = (deg: number) => arm(rotateAbout(pole, axis, rad(deg)));
  // Swinging costs more the further it goes (0.2 mm of depth per degree at
  // 25°), so where the trunk runs nearly along the swing a graze skin would
  // hide anyway can't throw the elbow a long way. Quadratic rather than
  // linear: as the swing stops helping (an arm going straight) the best
  // swing shrinks smoothly to none instead of snapping back from far out.
  const cost = (deg: number) => depthOf(swing(deg)) + 4e-6 * sc * deg * deg;
  // Walk out each way to the nearest minimum, not the best anywhere round
  // the circle: a far one barely better would make the elbow leap to it.
  let best = 0;
  let bestCost = d0;
  for (const sgn of [1, -1]) {
    let prev = d0;
    for (let k = 1; k <= 90; k++) {
      const c = cost(2 * k * sgn);
      if (c >= prev) break;
      prev = c;
      if (c < bestCost) [best, bestCost] = [2 * k * sgn, c];
    }
  }
  // Then home in between the neighbouring steps, so the swing follows the
  // pose continuously and the elbow glides instead of hopping 2° at a time.
  let [lo, hi] = [best - 2, best + 2];
  const g = (Math.sqrt(5) - 1) / 2;
  let x1 = hi - g * (hi - lo);
  let x2 = lo + g * (hi - lo);
  let [c1, c2] = [cost(x1), cost(x2)];
  for (let n = 0; n < 24; n++)
    if (c1 < c2) {
      [hi, x2, c2] = [x2, x1, c1];
      x1 = hi - g * (hi - lo);
      c1 = cost(x1);
    } else {
      [lo, x1, c1] = [x1, x2, c2];
      x2 = lo + g * (hi - lo);
      c2 = cost(x2);
    }
  return swing((lo + hi) / 2);
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Thigh and shin IK: the knee stays off the floor and inside its range. */
const legOf = (hip: V3, foot: V3, pole: V3, body: Body) =>
  twoBone(hip, foot, body.thigh, body.shin, pole, KNEE_FLOOR * body.scale, hingeLimit("kneeL"));

/** The spine bend a pose's legs ask for when it leaves the spine unset (see autoSpine). */
export function naturalSpine(pose: Pose, body: Body = BODY): number {
  const f = hipsFacing(pose);
  const pf = pelvisFrameOf(pose.torso, 0, pose.twist);
  const flex = ([0, 1] as const).map((i) => {
    const hip = hipOf(pose.pelvis, pose.torso, i, 0, body, pose.twist);
    const leg = legOf(hip, pose.feet[i], pose.kneePole?.[i] ?? defaultKneePole(f, i), body);
    return hipFlexion(pf, hip, leg.joint);
  });
  return autoSpine(flex as [number, number]);
}

/**
 * Solves a pose into joint positions. The chest goes where the pose says;
 * the pelvis tilts by the spine's bend (given, or what the legs need), the
 * legs hang off the pelvis, and the shoulder blades glide with the arms.
 * Poses are in world metres, so a pose written for one body fits another
 * only as far as its limbs reach.
 */
export function solve(pose: Pose, body: Body = BODY): Skeleton {
  const f = frameOf(pose.torso);
  const sc = body.scale;
  const chest = add(pose.pelvis, mul(f.up, body.torso));
  const h = rad(clamp(pose.head ?? 0, NECK_RANGE));
  const headUp = norm(comb([f.up, Math.cos(h)], [f.fwd, Math.sin(h)]));
  const headFwd = norm(comb([f.fwd, Math.cos(h)], [f.up, -Math.sin(h)]));
  const neck = add(chest, mul(f.up, body.neck));
  const head = add(neck, mul(headUp, body.head));

  const spine = clamp(pose.spine ?? naturalSpine(pose, body), SPINE_RANGE);
  const pf = pelvisFrameOf(pose.torso, spine, pose.twist);
  const hip = [0, 1].map((i) => hipOf(pose.pelvis, pose.torso, i as 0 | 1, spine, body, pose.twist)) as [V3, V3];
  const hf = hipsFacing(pose);
  const solved = ([0, 1] as const).map((i) => legOf(hip[i], pose.feet[i], pose.kneePole?.[i] ?? defaultKneePole(hf, i), body));

  const shoulder: V3[] = [];
  const scap: V3[] = [];
  const stretch: V3[] = [];
  const elbow: V3[] = [];
  const hand: V3[] = [];
  const knee: V3[] = [];
  const ankle: V3[] = [];
  const toe: V3[] = [];
  for (const i of [0, 1] as const) {
    const rest = shoulderOf(pose.pelvis, pose.torso, i, pose.shrug ?? 0, body);
    // A pole along the arm says nothing about where the elbow goes (a "down"
    // pole with the hands overhead), so lean it out to the side as it lines up.
    const asked = norm(pose.elbowPole?.[i] ?? defaultElbowPole(f, i));
    // Faded out with the hand near the shoulder, where the arm's line spins.
    const reach = sub(pose.hands[i], rest);
    const along = Math.abs(dot(asked, norm(reach))) * smoothstep(0.04 * sc, 0.1 * sc, len(reach));
    const ePole = comb([asked, 1], [f.left, 1.5 * sideSign(i) * smoothstep(0.3, 0.95, along)]);
    const first = clearArm(rest, pose.hands[i], ePole, pose.pelvis, f, pf, body);
    const straight = smoothstep(0.9, 0.985, len(sub(first.end, rest)) / (body.upperArm + body.forearm));
    const rhythm = scapula(f, i, sub(first.joint, rest), straight, sc);
    const extra = reachGlide(f, add(rest, rhythm), pose.hands[i], body);
    const glide = add(rhythm, extra);
    const sh = add(rest, glide);
    const arm = clearArm(sh, pose.hands[i], ePole, pose.pelvis, f, pf, body);
    shoulder.push(sh);
    scap.push(glide);
    stretch.push(extra);
    elbow.push(arm.joint);
    hand.push(arm.end);

    const kPole = pose.kneePole?.[i] ?? defaultKneePole(hf, i);
    const leg = solved[i];
    knee.push(leg.joint);
    ankle.push(leg.end);

    let toeDir = pose.toes?.[i];
    if (!toeDir) {
      const shin = norm(sub(leg.end, leg.joint));
      let facing = sub(leg.joint, mid(hip[i], leg.end));
      if (len(facing) < 0.02 * sc) facing = kPole;
      const perp = sub(facing, mul(shin, dot(facing, shin)));
      toeDir = len(perp) > 1e-6 ? perp : f.fwd;
    }
    // The floor stops the toes: a foot pointing into it pitches up about the
    // ankle until its tip rests on it, so the heel rises first and the toes
    // leave last, as in a push-off.
    let foot = mul(norm(toeDir), body.foot);
    const y = leg.end[1];
    if (y + foot[1] < 0 && y > 0 && y < body.foot) {
      const flat: V3 = [foot[0], 0, foot[2]];
      const way = len(flat) > 1e-6 ? norm(flat) : norm([f.fwd[0], 0, f.fwd[2]]);
      foot = add(mul(way, Math.sqrt(body.foot ** 2 - y * y)), [0, -y, 0]);
    }
    toe.push(add(leg.end, foot));
  }

  return {
    body,
    frame: f,
    pelvisFrame: pf,
    spine,
    scap: scap as [V3, V3],
    stretch: stretch as [V3, V3],
    pelvis: pose.pelvis,
    chest,
    neck,
    head,
    headFwd,
    shoulder: shoulder as [V3, V3],
    elbow: elbow as [V3, V3],
    hand: hand as [V3, V3],
    hip,
    knee: knee as [V3, V3],
    ankle: ankle as [V3, V3],
    toe: toe as [V3, V3],
  };
}

/** World position of a body anchor. */
export function anchorPoint(sk: Skeleton, a: Anchor): V3 {
  switch (a) {
    case "handL":
      return sk.hand[0];
    case "handR":
      return sk.hand[1];
    case "hands":
      return mid(sk.hand[0], sk.hand[1]);
    case "elbowL":
      return sk.elbow[0];
    case "elbowR":
      return sk.elbow[1];
    case "kneeL":
      return sk.knee[0];
    case "kneeR":
      return sk.knee[1];
    case "knees":
      return mid(sk.knee[0], sk.knee[1]);
    case "footL":
      return sk.ankle[0];
    case "footR":
      return sk.ankle[1];
    case "feet":
      return mid(sk.ankle[0], sk.ankle[1]);
    case "pelvis":
      return sk.pelvis;
    case "chest":
      return local(sk.chest, sk.frame, mul([0, -0.12, 0.11], sk.body.scale));
    case "upperBack":
      return local(sk.chest, sk.frame, mul([0, -0.12, -0.12], sk.body.scale));
    case "shoulders":
      return mid(sk.shoulder[0], sk.shoulder[1]);
  }
}
