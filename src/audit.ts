import type { Motion, Part, Pose, V3 } from "./types.js";
import { JOINTS, type Body } from "./body.js";
import { BODY, hipFlexion, KNEE_FLOOR, local, solve, trunkDepth, type Skeleton } from "./rig.js";
import { cycleLength, sample } from "./timeline.js";
import { cross, dist, dot, len, lerp, mix, mul, norm, sub } from "./vec.js";

// How human a motion is, measured: joints inside their range, the body
// balanced over what holds it up, planted feet that stay put, nothing through
// the floor or itself, and no sudden jolts. Every number is an excess over
// what a person can do, so 0 is clean and bigger is worse.

// ── Body measures ───────────────────────────────────────────────────────────

/**
 * Segment masses as fractions of body mass, and where each segment's centre
 * of mass sits from its proximal joint (de Leva 1996, adult male).
 */
const SEGMENTS = {
  head: 0.0694,
  trunk: 0.4346,
  upperArm: 0.0271,
  forearm: 0.0162,
  hand: 0.0061,
  thigh: 0.1416,
  shank: 0.0433,
  foot: 0.0137,
} as const;

/** The whole body's centre of mass. */
export function centreOfMass(sk: Skeleton): V3 {
  const parts: [V3, number][] = [
    [sk.head, SEGMENTS.head],
    [mix(sk.pelvis, sk.chest, 0.45), SEGMENTS.trunk],
  ];
  for (const i of [0, 1] as const)
    parts.push(
      [mix(sk.shoulder[i], sk.elbow[i], 0.577), SEGMENTS.upperArm],
      [mix(sk.elbow[i], sk.hand[i], 0.457), SEGMENTS.forearm],
      [sk.hand[i], SEGMENTS.hand],
      [mix(sk.hip[i], sk.knee[i], 0.41), SEGMENTS.thigh],
      [mix(sk.knee[i], sk.ankle[i], 0.446), SEGMENTS.shank],
      [mix(sk.ankle[i], sk.toe[i], 0.4), SEGMENTS.foot],
    );
  const o: V3 = [0, 0, 0];
  let m = 0;
  for (const [p, w] of parts) {
    o[0] += p[0] * w;
    o[1] += p[1] * w;
    o[2] += p[2] * w;
    m += w;
  }
  return [o[0] / m, o[1] / m, o[2] / m];
}

const deg = (r: number) => (r * 180) / Math.PI;
const angle = (a: V3, b: V3) => deg(Math.acos(Math.min(1, Math.max(-1, dot(norm(a), norm(b))))));
/** The part of `v` square to the unit `axis`. */
const across = (v: V3, axis: V3): V3 => sub(v, mul(axis, dot(v, axis)));

/** Joint angles in degrees, per side [left, right]. */
export interface JointAngles {
  /** 0 straight → flexed. */
  elbow: [number, number];
  knee: [number, number];
  /** 0 thigh hanging straight down, + forwards, − behind (on the pelvis). */
  hipFlex: [number, number];
  /** + thigh out to the side, − across the body. */
  hipAbduct: [number, number];
  /** How far the knee's hinge axis turns from the pelvis's side-to-side axis, 0 → 180: hip rotation. */
  kneeTurn: [number, number];
  /** + toes pulled towards the shin, − pointed. */
  ankle: [number, number];
  /** Upper arm in the chest's sagittal plane: 0 hanging, 90 forwards, 180 overhead, − behind. NaN when the arm is out to the side. */
  shoulderFlex: [number, number];
}

export function jointAngles(sk: Skeleton): JointAngles {
  const pf = sk.pelvisFrame;
  const f = sk.frame;
  const per = <T>(fn: (i: 0 | 1, s: number) => T): [T, T] => [fn(0, 1), fn(1, -1)];
  return {
    elbow: per((i) => 180 - angle(sub(sk.shoulder[i], sk.elbow[i]), sub(sk.hand[i], sk.elbow[i]))),
    knee: per((i) => 180 - angle(sub(sk.hip[i], sk.knee[i]), sub(sk.ankle[i], sk.knee[i]))),
    hipFlex: per((i) => hipFlexion(pf, sk.hip[i], sk.knee[i])),
    hipAbduct: per((i, s) => deg(Math.asin(Math.min(1, Math.max(-1, dot(norm(sub(sk.knee[i], sk.hip[i])), pf.left) * s))))),
    kneeTurn: per((i) => {
      // The knee is a hinge; its axis turns only as far as the hip rotates.
      const hinge = cross(sub(sk.knee[i], sk.hip[i]), sub(sk.ankle[i], sk.knee[i]));
      // Nearly straight: no hinge to speak of.
      return len(hinge) < 0.04 ? 0 : angle(hinge, pf.left);
    }),
    ankle: per((i) => 90 - angle(sub(sk.knee[i], sk.ankle[i]), sub(sk.toe[i], sk.ankle[i]))),
    shoulderFlex: per((i) => {
      const a = norm(sub(sk.elbow[i], sk.shoulder[i]));
      const fw = dot(a, f.fwd);
      const up = dot(a, f.up);
      if (Math.hypot(fw, up) < 0.6) return NaN;
      // Past overhead reads on from 180, not round to −180.
      const a2 = deg(Math.atan2(fw, -up));
      return a2 < -120 ? a2 + 360 : a2;
    }),
  };
}

/** What a typical, trained adult can do, in degrees: the joint limits (see JOINTS) by measure. */
export const RANGES: Record<keyof JointAngles, readonly [number, number]> = {
  elbow: JOINTS.elbowL.limits.flex!,
  knee: JOINTS.kneeL.limits.flex!,
  hipFlex: JOINTS.hipL.limits.flex!,
  hipAbduct: JOINTS.hipL.limits.abduct!,
  kneeTurn: JOINTS.hipL.limits.turn!,
  ankle: JOINTS.ankleL.limits.flex!,
  shoulderFlex: JOINTS.shoulderL.limits.flex!,
};

// ── Audit ───────────────────────────────────────────────────────────────────

export interface AuditResult {
  /** Worst miss of a hand or foot from its target, metres. */
  reach: number;
  /** Worst joint angle past its range, degrees, and which joint. */
  joints: number;
  joint: string;
  /** Worst distance of the centre of mass outside the floor contacts, metres. 0 when equipment holds the body. */
  balance: number;
  /** Worst distance a planted foot or hand slides while it stays planted, metres, and which contact. */
  slip: number;
  slipped: string;
  /** Deepest a body part goes into the floor, metres. */
  floor: number;
  /** Deepest a limb goes into the trunk or the other limb, metres. */
  collide: number;
  /** Largest sudden change of a joint's speed in one 1/240 s step, m/s: a jolt. */
  jolt: number;
}

export const AUDIT_KEYS = ["reach", "joints", "balance", "slip", "floor", "collide", "jolt"] as const;

/** Above these an exercise counts as having the problem: just past what the eye notices. */
export const AUDIT_NOTICE: Record<(typeof AUDIT_KEYS)[number], number> = { reach: 0.01, joints: 3, balance: 0.03, slip: 0.01, floor: 0.005, collide: 0.005, jolt: 0.6 };

/** Equipment that bears the body's weight, so it balances on more than the floor. */
export const HOLDS = new Set<Part["kind"]>(["bench", "seat", "benchBox", "station", "sled", "padStand", "pullupBar", "dipBars", "treadmill", "bike", "rower", "elliptical", "stairs", "lever"]);

/** Radii of the reference figure's parts that can meet the floor, metres. */
const FLOOR_RADIUS = { head: BODY.head * 0.95, pelvis: 0.09, hand: 0.025 };

interface Sampled {
  pose: Pose;
  sk: Skeleton;
}

/**
 * Plays one cycle of a motion and measures it. `equipment` says whether
 * something other than the floor holds the body up; `body` is who plays it
 * (the reference figure by default).
 */
export function auditMotion(m: Motion, equipment: Part[] = [], opts: { rate?: number; body?: Body } = {}): AuditResult {
  const rate = opts.rate ?? 240;
  const body = opts.body ?? BODY;
  const sc = body.scale;
  const cycle = cycleLength(m);
  const n = Math.max(8, Math.ceil(cycle * rate));
  const frames: Sampled[] = [];
  for (let k = 0; k <= n; k++) {
    const pose = sample(m, (k / n) * cycle).pose;
    frames.push({ pose, sk: solve(pose, body) });
  }
  const r: AuditResult = { reach: 0, joints: 0, joint: "", balance: 0, slip: 0, slipped: "", floor: 0, collide: 0, jolt: 0 };

  // Reach, joint ranges, the floor and collisions, frame by frame.
  for (const { pose, sk } of frames) {
    for (const i of [0, 1] as const) r.reach = Math.max(r.reach, dist(sk.hand[i], pose.hands[i]), dist(sk.ankle[i], pose.feet[i]));
    const a = jointAngles(sk);
    for (const key of Object.keys(RANGES) as (keyof JointAngles)[])
      for (const i of [0, 1] as const) {
        const v = a[key][i];
        if (Number.isNaN(v)) continue;
        const [lo, hi] = RANGES[key];
        const over = Math.max(lo - v, v - hi, 0);
        if (over > r.joints) {
          r.joints = over;
          r.joint = `${key}${i ? "R" : "L"}`;
        }
      }
    r.floor = Math.max(
      r.floor,
      FLOOR_RADIUS.head * sc - sk.head[1],
      FLOOR_RADIUS.pelvis * sc - sk.pelvis[1],
      ...[0, 1].flatMap((i) => [FLOOR_RADIUS.hand * sc - sk.hand[i][1], -sk.toe[i][1]]),
    );
    // Hands and elbows inside the trunk; the knees and ankles inside each other.
    for (const i of [0, 1] as const)
      for (const [p, rad] of [
        [sk.hand[i], 0.03],
        [sk.elbow[i], 0.035],
      ] as const)
        r.collide = Math.max(r.collide, trunkDepth(p, rad * sc, sk.pelvis, sk.frame, sk.pelvisFrame, sc));
    r.collide = Math.max(r.collide, 0.1 * sc - dist(sk.knee[0], sk.knee[1]), 0.07 * sc - dist(sk.ankle[0], sk.ankle[1]));
  }

  // Jolts: the change in each joint's speed over one step.
  const dt = cycle / n;
  const track = (sk: Skeleton) => [sk.pelvis, sk.chest, sk.head, ...sk.hand, ...sk.elbow, ...sk.knee, ...sk.ankle];
  for (let k = 2; k < frames.length; k++) {
    const [a, b, c] = [frames[k - 2], frames[k - 1], frames[k]].map((f) => track(f.sk));
    for (let j = 0; j < a.length; j++) {
      const dv = len(sub(sub(c[j], b[j]), sub(b[j], a[j]))) / dt;
      r.jolt = Math.max(r.jolt, dv);
    }
  }

  // On a machine the feet rest on pegs, pads and pedals that move with them;
  // only feet on the floor itself must stay put.
  const held = equipment.some((p) => HOLDS.has(p.kind));
  const sks = frames.map((f) => f.sk);
  // Walking, the floor passes back under the body: contacts are where they are on it.
  const contacts = floorContacts(sks, held).map((c, k) => (m.travel ? c.map((p) => ({ ...p, at: [p.at[0], p.at[1], p.at[2] + (m.travel! * k) / n] as V3 })) : c));
  if (!held && m.kind === "rep") r.balance = balance(sks, contacts);
  if (!equipment.some((p) => p.kind === "treadmill")) [r.slip, r.slipped] = slip(contacts, 0.1 / dt);
  return r;
}

/** Points that rest on the floor (or a step) this frame: feet, hands, knees, the pelvis lying down. */
/** `rolls`: a contact that rolls along the body (the back curling off the floor), so its moving is no slip. */
type Contact = { key: string; at: V3; rolls?: boolean }[];

/** The heel of a foot, on the sole: under the ankle when the foot is flat, off the floor when it stands on its toes. */
function heelOf(sk: Skeleton, i: 0 | 1): V3 {
  const toe = sub(sk.toe[i], sk.ankle[i]);
  // A flat foot's toes sit level with the ankle; the sole tips by as much as they drop below it.
  const tip = Math.max(0, Math.min(1, (sk.ankle[i][1] - sk.toe[i][1]) / len(toe)));
  const back = 0.05 * sk.body.scale;
  const along = norm([toe[0], 0, toe[2]]);
  const [c, s] = [Math.cos(Math.asin(tip)), tip];
  return [sk.ankle[i][0] - along[0] * back * c, sk.ankle[i][1] - sk.body.ankle * c + back * s, sk.ankle[i][2] - along[2] * back * c];
}

function floorContacts(sks: Skeleton[], held: boolean): Contact[] {
  // A heel is down when the ankle is near the lowest it gets in the cycle and
  // that is near the ground (a step or a box counts, a leg kept in the air
  // not); the toes likewise, so a foot risen onto its toes still stands.
  // With equipment holding the body, only the floor itself counts.
  const body = sks[0].body;
  const downOf = (at: (sk: Skeleton, i: 0 | 1) => number, near: number) => {
    const low = [0, 1].map((i) => Math.min(...sks.map((sk) => at(sk, i as 0 | 1))));
    const ground = Math.min(...low);
    // Lying on the floor, the feet can only stand on the floor too: legs held up in the air don't.
    return (sk: Skeleton, i: 0 | 1) => (held || sk.pelvis[1] < 0.2 ? at(sk, i) < near : low[i] < ground + 0.5 && at(sk, i) < low[i] + near);
  };
  // A heel bears weight only under a foot about flat: one pointing more than 30° down stands on its toes.
  const flat = (sk: Skeleton, i: 0 | 1) => sk.ankle[i][1] - sk.toe[i][1] < 0.5 * sk.body.foot;
  const heelOn = downOf((sk, i) => heelOf(sk, i)[1], 0.03);
  const heelDown = (sk: Skeleton, i: 0 | 1) => flat(sk, i) && heelOn(sk, i);
  // The tip is a point on the toes, so it must come closer.
  const toeDown = downOf((sk, i) => sk.toe[i][1], 0.015);
  return sks.map((sk) => {
    const c: Contact = [];
    for (const i of [0, 1] as const) {
      const heel = heelDown(sk, i);
      if (heel) c.push({ key: `foot${i}0`, at: heelOf(sk, i) });
      if (heel || toeDown(sk, i)) c.push({ key: `foot${i}1`, at: sk.toe[i] });
      if (sk.hand[i][1] < FLOOR_RADIUS.hand * body.scale + 0.03) c.push({ key: `hand${i}`, at: sk.hand[i] });
      if (sk.knee[i][1] < KNEE_FLOOR * body.scale + 0.02) c.push({ key: `knee${i}`, at: sk.knee[i] });
    }
    // Lying or sitting on the floor: the seat, the lower back and the shoulder
    // blades are patches, not points. They lie flat on the floor, across the
    // body and along it, however the frame above them tilts.
    const patch = (key: string, at: V3, f: typeof sk.frame, w: number, d: number, rolls = false) => {
      const across = norm([f.left[0], 0, f.left[2]]);
      const along: V3 = [across[2], 0, -across[0]];
      for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d]]) c.push({ key: `${key}${x}${z}`, at: [at[0] + across[0] * x + along[0] * z, at[1], at[2] + across[2] * x + along[2] * z], rolls });
    };
    if (sk.pelvis[1] < 0.2) patch("pelvis", sk.pelvis, sk.pelvisFrame, 0.08, 0.06);
    // The lower back stays down as far up the trunk as it is near the floor,
    // and rolls off it as the trunk curls; a trunk sat up steeper than 35° is off it.
    const rise = sk.chest[1] - sk.pelvis[1];
    const flatish = rise < 0.7 * Math.hypot(sk.chest[0] - sk.pelvis[0], sk.chest[2] - sk.pelvis[2]);
    const t = rise > 1e-6 ? Math.min(0.45, (0.2 - sk.pelvis[1]) / rise) : 0.45;
    if (flatish && t > 0.15) c.push({ key: "back", at: mix(sk.pelvis, sk.chest, t), rolls: true });
    // The shoulder blades roll on the floor as the chest curls up or the hips bridge.
    if (sk.chest[1] < 0.22) patch("chest", sk.chest, sk.frame, 0.12, 0.05, true);
    return c;
  });
}

/** Worst distance of the centre of mass, seen from above, outside the contacts' outline. */
function balance(sks: Skeleton[], contacts: Contact[]): number {
  let worst = 0;
  sks.forEach((sk, k) => {
    const pts = contacts[k].map((c) => [c.at[0], c.at[2]] as [number, number]);
    if (!pts.length) return;
    const com = centreOfMass(sk);
    worst = Math.max(worst, outside([com[0], com[2]], hull(pts)));
  });
  return worst;
}

/** Worst slide of a contact point while it stays down. A brush shorter than `brief` frames (toes skimming the floor in a hop) is not a stance. */
function slip(contacts: Contact[], brief: number): [number, string] {
  let worst = 0;
  let which = "";
  const since = new Map<string, { at: V3; k: number; most: number }>();
  const end = (key: string, k: number) => {
    const s = since.get(key)!;
    if (k - s.k >= brief && s.most > worst) [worst, which] = [s.most, key];
    since.delete(key);
  };
  contacts.forEach((c, k) => {
    const now = new Set(c.map((p) => p.key));
    for (const key of [...since.keys()]) if (!now.has(key)) end(key, k);
    for (const p of c) {
      if (p.rolls) continue;
      const s = since.get(p.key);
      if (!s) since.set(p.key, { at: p.at, k, most: 0 });
      else s.most = Math.max(s.most, Math.hypot(p.at[0] - s.at[0], p.at[2] - s.at[2]));
    }
  });
  for (const key of [...since.keys()]) end(key, contacts.length);
  return [worst, which];
}

type P2 = [number, number];

/** Convex hull, counter-clockwise (monotone chain). */
function hull(pts: P2[]): P2[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (s.length < 3) return s;
  const turn = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const p of s) {
    while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: P2[] = [];
  for (const p of s.reverse()) {
    while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Distance from `p` to a convex polygon (or segment, or point); 0 inside. */
function outside(p: P2, poly: P2[]): number {
  const seg = (a: P2, b: P2) => {
    const d: P2 = [b[0] - a[0], b[1] - a[1]];
    const l2 = d[0] * d[0] + d[1] * d[1];
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2)) : 0;
    return Math.hypot(p[0] - lerp(a[0], b[0], t), p[1] - lerp(a[1], b[1], t));
  };
  if (poly.length === 1) return Math.hypot(p[0] - poly[0][0], p[1] - poly[0][1]);
  if (poly.length === 2) return seg(poly[0], poly[1]);
  let inside = true;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) inside = false;
    best = Math.min(best, seg(a, b));
  }
  return inside ? 0 : best;
}
