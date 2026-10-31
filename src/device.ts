import type { Anchor, Motion, Part, Pose, V3 } from "./types.js";
import type { Body } from "./body.js";
import { BODY, solve, type Skeleton } from "./rig.js";
import { siteOf, type SiteName } from "./sites.js";
import { standardPhases } from "./phases.js";
import { add, cross, dot, lerp, mul, norm, rad, sub } from "./vec.js";

// Devices: machines as data the body is fitted into. A device says where the
// body rests (surfaces), what it holds, and what moves (a lever turning about
// its pivot, pressing on body sites). fitDevice sets the machine up for a
// body, as a gym user moves the back pad and lines the knee up with the
// pivot; deviceMotion then solves the body at each lever angle so its sites
// stay on the device. The machine leads and the body follows, whatever its
// size.

/** A fixed surface a body site rests on: a seat, a back pad, a thigh hold-down. */
export interface Surface {
  /** The body site against it. */
  site: SiteName;
  /** A point on the surface, metres. Devices stand on the floor and face +Z, as the body does. */
  at: V3;
  /** Unit normal out of the surface, towards the body. */
  normal: V3;
  /** Slides along its normal to meet the body when the device is fitted, then stays put. */
  adjust?: boolean;
  /** Draw it as a pad on a stand, this size (width, height, thickness); the thinnest side faces the body. */
  pad?: V3;
}

/** A lever arm the task turns, its pad pressing on the body. */
export interface Lever {
  /** A point on its axis. Its x is where the arm is drawn, beside the body. */
  pivot: V3;
  /** The axis it turns about, unit. Default sideways, [−1, 0, 0]: a positive angle swings a hanging pad forwards and up. */
  axis?: V3;
  /** Which way the pad hangs from the pivot at angle 0, unit. Default down. */
  zero?: V3;
  /** Sites the pad presses. Its place along the arm is set when fitted. */
  pads: SiteName[];
  /** Pad radius, metres (default 0.05). */
  radius?: number;
  /** Joints held on the axis, both sides: a leg extension's knees. */
  align?: ("knee" | "elbow")[];
  /**
   * Two arms mirrored across the body, one per side, as on an adductor: the
   * right-side pads ride an arm that is the left one reflected in x.
   */
  mirror?: boolean;
  /** The pads are long and the limb slides along them, so their place along the arm is not held. */
  slide?: boolean;
  /** The left handle where the hands take it at the start of the task; the right is its mirror image. Both turn with the lever. */
  hands?: V3;
  /**
   * The handles slide along this unit direction instead of turning, as a
   * cable's bar does; the range is then metres along it, from `hands`. The
   * path is the reference body's, and for another body it is scaled about the
   * hips, since the arms lead the cable.
   */
  track?: V3;
  /** Which way the toes point at angle 0; they turn with the lever. */
  toes?: V3;
  /** The limbs the pad presses, as equipment marks them for contacts. */
  to: Anchor;
  /** Width of the roller pad. */
  width?: number;
}

export interface Device {
  name: string;
  /**
   * How it seats a body of the reference size at the start of the task. The
   * solver starts here and keeps whatever the device leaves free.
   */
  posture: Pose;
  surfaces: Surface[];
  /** Fixed handles, left and right. */
  grips?: [V3, V3];
  /** The seat is set, when fitted, so the shoulders are this far above the lever's handles at the start (metres, for the reference body; it scales). */
  shoulders?: number;
  lever?: Lever;
  /**
   * Lever angle through the working half of a rep, degrees: from → to. It is
   * the arm's angle, through the pad's centre, so a pad in front of the shin
   * leads the shin by a few degrees.
   */
  range: [number, number];
  cues: [string, string];
  /** Seconds: [working half, pause, return, pause]. */
  tempo: [number, number, number, number];
  /** Frame and other fixed parts drawn with it. */
  parts?: Part[];
}

/** A device set up for one body. */
export interface Fit {
  device: Device;
  body: Body;
  /** The surfaces as set: adjustable ones moved to meet the body. */
  surfaces: Surface[];
  /** How far each lever pad sits from the pivot's axis, metres. */
  reach: number[];
  /** The body at the start of the task. */
  pose: Pose;
}

/** Minimum-jerk profile: the smoothest start and stop, as people move a load. */
const ease = (t: number) => t * t * t * (10 - 15 * t + 6 * t * t);

/** `v` turned `deg` degrees about the unit `axis` (right hand). */
function turn(v: V3, axis: V3, deg: number): V3 {
  const a = rad(deg);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
}

const across = (v: V3, axis: V3): V3 => sub(v, mul(axis, dot(v, axis)));

const AXIS: V3 = [-1, 0, 0];
const DOWN: V3 = [0, -1, 0];
const same = (v: V3): V3 => v;
const flip = (v: V3): V3 => [-v[0], v[1], v[2]];
/** How a lever's arm is reflected for a right-side pad or joint. */
const sideOf = (l: Lever, right: boolean) => (l.mirror && right ? flip : same);

/** The unknowns: pelvis, torso and both feet. Hands go to the grips, or stay where the posture has them. */
const pack = (p: Pose): number[] => [...p.pelvis, ...p.torso, ...p.feet[0], ...p.feet[1]];
const v3 = (x: number[], k: number): V3 => [x[k], x[k + 1], x[k + 2]];

/** The posture moved for a body: hands and feet as far apart as its hips and shoulders. */
function seedFor(d: Device, body: Body): Pose {
  const wide = (p: V3): V3 => [p[0] * body.scale, p[1], p[2]];
  const p = d.posture;
  return { ...p, hands: d.grips ?? [wide(p.hands[0]), wide(p.hands[1])], feet: [wide(p.feet[0]), wide(p.feet[1])] };
}

/** Where a lever's handles are at `angle` (metres along a track) for a body this `scale` with its hips at `pelvis`, left and right. */
function handlesAt(d: Device, angle: number, scale: number, pelvis: V3): [V3, V3] | undefined {
  const l = d.lever;
  if (!l?.hands) return;
  let h: V3;
  if (l.track) {
    const hips = (p: V3): V3 => [0, p[1], p[2]];
    h = add(hips(pelvis), mul(sub(add(l.hands, mul(l.track, angle)), hips(d.posture.pelvis)), scale));
  } else h = add(l.pivot, turn(sub(l.hands, l.pivot), l.axis ?? AXIS, angle - d.range[0]));
  return [h, flip(h)];
}

function poseAt(seed: Pose, d: Device, x: number[], angle: number, scale: number): Pose {
  const l = d.lever;
  const toes = l?.toes && turn(l.toes, l.axis ?? AXIS, angle);
  const hands = handlesAt(d, angle, scale, v3(x, 0));
  return { ...seed, pelvis: v3(x, 0), torso: v3(x, 3), feet: [v3(x, 6), v3(x, 9)], ...(toes && { toes: [toes, sideOf(l, true)(toes)] }), ...(hands && { hands }) };
}

/**
 * How far the body is from sitting in the device at `angle`: each surface's
 * gap, each lever pad off its arm (and off its place along it, once fitted),
 * aligned joints off the axis, and a light pull back to the posture.
 */
function misfit(sk: Skeleton, x: number[], seed: number[], d: Device, angle: number, fit?: Pick<Fit, "surfaces" | "reach">): number[] {
  const r: number[] = [];
  (fit?.surfaces ?? d.surfaces).forEach((s) => {
    if (!fit && s.adjust) return;
    r.push(dot(sub(siteOf(sk, s.site).at, s.at), s.normal));
  });
  const l = d.lever;
  if (l) {
    const axis = l.axis ?? AXIS;
    const dir = turn(l.zero ?? DOWN, axis, angle);
    const side = cross(axis, dir);
    l.pads.forEach((name, k) => {
      const m = sideOf(l, name.endsWith("R"));
      const s = siteOf(sk, name);
      const v = sub(add(s.at, mul(s.normal, l.radius ?? 0.05)), m(l.pivot));
      r.push(dot(v, m(side)));
      if (fit && !l.slide) r.push(dot(v, m(dir)) - fit.reach[k]);
    });
    if (!fit && d.shoulders !== undefined && l.hands) r.push((sk.shoulder[0][1] + sk.shoulder[1][1]) / 2 - l.hands[1] - d.shoulders * sk.body.scale);
    for (const j of l.align ?? [])
      (j === "knee" ? sk.knee : sk.elbow).forEach((p, i) => {
        const m = sideOf(l, i === 1);
        r.push(...mul(across(sub(p, m(l.pivot)), m(axis)), 0.7));
      });
  }
  // Light enough to bend only what nothing else decides; angles count 20° as a metre.
  x.forEach((v, k) => r.push((v - seed[k]) * (k >= 3 && k < 6 ? 0.02 / 20 : 0.02)));
  return r;
}

/** Levenberg–Marquardt with a numerical Jacobian: few unknowns, so it is cheap. */
function leastSquares(f: (x: number[]) => number[], x0: number[]): number[] {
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

/**
 * Sets a device up for a body at the start of its task: adjustable surfaces
 * move to meet it and each lever pad finds its place along the arm. Then
 * they stay put through the rep.
 */
export function fitDevice(device: Device, body: Body = BODY): Fit {
  const seed = seedFor(device, body);
  const s0 = pack(seed);
  const angle = device.range[0];
  const x = leastSquares((x) => misfit(solve(poseAt(seed, device, x, angle, body.scale), body), x, s0, device, angle), s0);
  const pose = poseAt(seed, device, x, angle, body.scale);
  const sk = solve(pose, body);
  const surfaces = device.surfaces.map((s) => (s.adjust ? { ...s, at: add(s.at, mul(s.normal, dot(sub(siteOf(sk, s.site).at, s.at), s.normal))) } : s));
  const l = device.lever;
  const reach = (l?.pads ?? []).map((name) => {
    const m = sideOf(l!, name.endsWith("R"));
    const s = siteOf(sk, name);
    return dot(sub(add(s.at, mul(s.normal, l!.radius ?? 0.05)), m(l!.pivot)), m(turn(l!.zero ?? DOWN, l!.axis ?? AXIS, angle)));
  });
  return { device, body, surfaces, reach, pose };
}

/** The body in a fitted device with its lever at `angle` degrees. `from` is a nearby pose to start the search from. */
export function poseIn(fit: Fit, angle: number, from: Pose = fit.pose): Pose {
  const d = fit.device;
  const seed = seedFor(d, fit.body);
  const s0 = pack(seed);
  const x = leastSquares((x) => misfit(solve(poseAt(seed, d, x, angle, fit.body.scale), fit.body), x, s0, d, angle, fit), pack(from));
  return poseAt(seed, d, x, angle, fit.body.scale);
}

/** What to draw for a fitted device: its frame, the adjusted pads, and the lever (mirrored arms are the device's own parts). */
export function deviceParts(fit: Fit): Part[] {
  // A seat drawn in the frame rides with an adjustable seat surface.
  const seat = fit.surfaces.find((s) => s.site === "seat");
  const out: Part[] = (fit.device.parts ?? []).map((p) => (p.kind === "seat" && seat ? { ...p, at: [p.at[0], seat.at[1], p.at[2]] } : p));
  for (const s of fit.surfaces) {
    if (!s.pad) continue;
    const thin = Math.min(...s.pad);
    // A stand's tilt turns the pad about X; its thin side faces the body.
    const tilt = s.pad[2] === thin ? Math.atan2(-s.normal[1], s.normal[2]) : Math.atan2(s.normal[2], s.normal[1]);
    out.push({ kind: "padStand", at: sub(s.at, mul(s.normal, thin / 2)), size: s.pad, tilt: (tilt * 180) / Math.PI });
  }
  const l = fit.device.lever;
  // A track's handle is the cable's own, drawn with it.
  if (l?.hands && !l.track)
    for (const to of ["handL", "handR"] as const) out.push({ kind: "lever", pivot: to === "handL" ? l.pivot : flip(l.pivot), to, end: "handle" });
  else if (l && !l.mirror && !l.hands) {
    const length = fit.reach.reduce((a, v) => a + v, 0) / Math.max(1, fit.reach.length);
    out.push({ kind: "lever", pivot: l.pivot, to: l.to, end: "roller", width: l.width, on: l.pads, length });
  }
  return out;
}

/**
 * The part of the range the hands can take the lever's handles through: a
 * press ends, and a pulldown starts, where the arms straighten, sooner for
 * short arms than the machine's stop.
 */
function reachable(fit: Fit): [number, number] {
  const d = fit.device;
  const [from, to] = d.range;
  if (!d.lever?.hands) return [from, to];
  const sk = solve(fit.pose, fit.body);
  const arm = 0.99 * (fit.body.upperArm + fit.body.forearm);
  const ok = (a: number) => handlesAt(d, a, fit.body.scale, fit.pose.pelvis)!.every((h, i) => Math.hypot(...sub(h, sk.shoulder[i])) <= arm);
  /** Bisects between a reachable angle and one that is not. */
  const edge = (good: number, bad: number) => {
    for (let k = 0; k < 30; k++) {
      const mid = (good + bad) / 2;
      if (ok(mid)) good = mid;
      else bad = mid;
    }
    return good;
  };
  return [ok(from) ? from : edge(to, from), ok(to) ? to : edge(from, to)];
}

/** A rep in a device for a body: the lever swept through the task's range, the body solved at each step. */
export function deviceMotion(device: Device, body: Body = BODY, keys = 7): Motion & { fit: Fit } {
  const fit = fitDevice(device, body);
  const [from, to] = reachable(fit);
  const poses: Pose[] = [];
  for (let k = 0; k < keys; k++) poses.push(k === 0 && from === device.range[0] ? fit.pose : poseIn(fit, lerp(from, to, ease(k / (keys - 1))), poses[k - 1] ?? fit.pose));
  return { keys: poses, kind: "rep", rest: 0, phases: standardPhases("first", device.cues, device.tempo), defaultEquipment: deviceParts(fit), fit };
}

// ── The devices ──────────────────────────────────────────────────────────────

const BACK = 12; // the back pad's recline, degrees
const SEATED: Pose = {
  pelvis: [0, 0.62, 0],
  torso: [-BACK, 0, 0],
  hands: [
    [0.27, 0.58, 0.06],
    [-0.27, 0.58, 0.06],
  ],
  feet: [
    [0.11, 0.17, 0.44],
    [-0.11, 0.17, 0.44],
  ],
  kneePole: [
    [0, 1, 0],
    [0, 1, 0],
  ],
};
const seatAt = 0.51;
const seat: Surface = { site: "seat", at: [0, seatAt, 0], normal: [0, 1, 0] };
const backPad: Surface = {
  site: "lowerBack",
  at: [0, 0.75, -0.12],
  normal: [0, Math.sin(rad(BACK)), Math.cos(rad(BACK))],
  adjust: true,
  pad: [0.4, 0.56, 0.08],
};
const frame: Part[] = [
  { kind: "seat", at: [0, seatAt, 0] },
  { kind: "stack", at: [-0.62, 0, -0.35] },
];
const grips: [V3, V3] = [
  [0.27, 0.56, 0.08],
  [-0.27, 0.56, 0.08],
];
const kneeLever = (pads: SiteName[]): Lever => ({ pivot: [0.34, 0.59, 0.44], pads, align: ["knee"], toes: [0, 0, 1], to: "feet", width: 0.42 });

// Lying face down on the leg curl's bench: thighs on the hip pad, chest on the
// lower pad ahead, knees just past the bench's end on the lever's axis.
const PRONE: Pose = {
  pelvis: [0, 0.84, 0],
  torso: [84, 0, 0],
  head: -50,
  hands: [
    [0.22, 0.74, 0.74],
    [-0.22, 0.74, 0.74],
  ],
  feet: [
    [0.095, 0.83, -0.88],
    [-0.095, 0.83, -0.88],
  ],
  kneePole: [
    [0, -1, 0],
    [0, -1, 0],
  ],
};

// The hip adductor and abductor: upright, the knees between (or inside) two
// pads on arms that swing about upright axes under the hips, the feet on
// footrests riding with them.
const HIP_SEAT: Pose = {
  pelvis: [0, 0.58, 0],
  torso: [-10, 0, 0],
  hands: [
    [0.27, 0.55, 0.06],
    [-0.27, 0.55, 0.06],
  ],
  feet: [
    [0.2, 0.15, 0.45],
    [-0.2, 0.15, 0.45],
  ],
  kneePole: [
    [0, 1, 0.3],
    [0, 1, 0.3],
  ],
};
const hipSeatAt = 0.472;
const hipFrame = (pad: number): Part[] => [
  { kind: "seat", at: [0, hipSeatAt, 0] },
  { kind: "pad", to: "kneeL", size: [0.05, 0.2, 0.26], offset: [pad, 0, 0] },
  { kind: "pad", to: "kneeR", size: [0.05, 0.2, 0.26], offset: [-pad, 0, 0] },
  ...(["footL", "footR"] as const).map((to): Part => ({ kind: "pad", to, size: [0.12, 0.03, 0.24], offset: [0, -0.1, 0.05] })),
  { kind: "stack", at: [-0.62, 0, -0.35] },
];
const hipSurfaces: Surface[] = [
  { site: "seat", at: [0, hipSeatAt, 0], normal: [0, 1, 0] },
  { ...backPad, at: [0, 0.72, -0.12], normal: [0, Math.sin(rad(10)), Math.cos(rad(10))] },
];
/** The left arm turns about an upright axis under the hip: a positive angle swings its pad out. */
const hipLever = (pads: SiteName[]): Lever => ({ pivot: [0.095, 0.4, 0], axis: [0, 1, 0], zero: [0, 0, 1], mirror: true, slide: true, pads, toes: [0, 0, 1], to: "knees" });

// The pressing machines: upright on an adjustable seat, the back on a fixed
// pad, both hands on handles at the ends of a lever's arms. The seat is set so
// the handles start level with the chest, or just above the shoulders.
const PRESS_SEAT: Pose = {
  pelvis: [0, 0.53, 0],
  torso: [-12, 0, 0],
  hands: [
    [0.3, 0.91, 0.02],
    [-0.3, 0.91, 0.02],
  ],
  feet: [
    [0.14, 0.08, 0.47],
    [-0.14, 0.08, 0.47],
  ],
  elbowPole: [
    [0.8, -0.6, -0.9],
    [-0.8, -0.6, -0.9],
  ],
};
const pressSeatAt = 0.422;
const floor = (["soleL", "soleR"] as const).map((site): Surface => ({ site, at: [0, 0, 0], normal: [0, 1, 0] }));
const pressSurfaces = (recline: number, back: V3): Surface[] => [
  { site: "seat", at: [0, pressSeatAt, 0], normal: [0, 1, 0], adjust: true },
  { site: "upperBack", at: back, normal: [0, Math.sin(rad(recline)), Math.cos(rad(recline))] },
  ...floor,
];

// The lat pulldown: seated, the thighs under an adjustable pad, the feet flat,
// both hands on the cable's handle pulled from overhead to the upper chest.
const pulldown = (name: string, from: V3, to: V3, elbow: V3, handle: "bar" | "single"): Device => {
  const path = sub(to, from);
  const length = Math.hypot(...path);
  return {
    name,
    posture: {
      pelvis: [0, 0.53, 0],
      torso: [-12, 0, 0],
      head: -20,
      hands: [from, flip(from)],
      feet: [
        [0.14, 0.08, 0.47],
        [-0.14, 0.08, 0.47],
      ],
      elbowPole: [elbow, flip(elbow)],
    },
    surfaces: [
      { site: "seat", at: [0, 0.43, 0], normal: [0, 1, 0], adjust: true },
      { site: "thighL", at: [0.1, 0.7, 0.3], normal: [0, -1, 0], adjust: true },
      { site: "thighR", at: [-0.1, 0.7, 0.3], normal: [0, -1, 0], adjust: true },
      ...floor,
    ],
    // The handle starts higher than any arms reach; each body takes it where its arms straighten.
    lever: { pivot: [0, 2.3, 0.08], hands: from, track: mul(path, 1 / length), pads: [], to: "hands" },
    range: [-0.25, length],
    cues: ["Pull", "Release"],
    tempo: [1.1, 0.4, 2, 0.4],
    parts: [
      { kind: "seat", at: [0, 0.43, 0] },
      { kind: "pad", to: "knees", size: [0.42, 0.07, 0.12], offset: [0, 0.08, -0.02], roller: true },
      { kind: "cable", from: [0, 2.3, 0.08], to: "hands", handle, tower: true },
    ],
  };
};

/** Devices the catalog uses, by name. */
export const DEVICES = {
  legExtension: {
    name: "Leg extension",
    posture: SEATED,
    surfaces: [seat, backPad],
    grips,
    lever: kneeLever(["shinL", "shinR"]),
    range: [14, 94],
    cues: ["Extend", "Lower"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: frame,
  },
  seatedLegCurl: {
    name: "Seated leg curl",
    posture: { ...SEATED, feet: [
      [0.11, 0.47, 0.84],
      [-0.11, 0.47, 0.84],
    ] },
    surfaces: [
      seat,
      backPad,
      // The hold-down pad comes down onto the thighs above the knees.
      { site: "thighL", at: [0.1, 0.72, 0.33], normal: [0, -1, 0], adjust: true },
      { site: "thighR", at: [-0.1, 0.72, 0.33], normal: [0, -1, 0], adjust: true },
    ],
    grips,
    lever: kneeLever(["calfL", "calfR"]),
    range: [58, -42],
    cues: ["Curl", "Return"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: [...frame, { kind: "pad", to: "knees", size: [0.44, 0.08, 0.14], offset: [0, 0.1, -0.06] }],
  },
  lyingLegCurl: {
    name: "Lying leg curl",
    posture: PRONE,
    surfaces: [
      { site: "thighL", at: [0.095, 0.728, -0.339], normal: [0, 0.992, -0.123] },
      { site: "thighR", at: [-0.095, 0.728, -0.339], normal: [0, 0.992, -0.123] },
      { site: "chest", at: [0, 0.77, 0.389], normal: [0, 0.995, -0.105] },
    ],
    grips: [
      [0.22, 0.74, 0.74],
      [-0.22, 0.74, 0.74],
    ],
    // The arm turns up from behind the knees; the roller rests on the backs of the ankles.
    lever: { pivot: [0.32, 0.786, -0.457], axis: [1, 0, 0], zero: [0, 0, -1], pads: ["calfL", "calfR"], align: ["knee"], toes: [0, -1, 0], to: "feet", width: 0.42 },
    range: [21, 128],
    cues: ["Curl", "Lower"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [{ kind: "station", type: "legCurl" }],
  },
  adductor: {
    name: "Hip adductor",
    posture: { ...HIP_SEAT, feet: [
      [0.36, 0.15, 0.4],
      [-0.36, 0.15, 0.4],
    ] },
    surfaces: hipSurfaces,
    grips,
    lever: hipLever(["kneeInnerL", "kneeInnerR"]),
    range: [20, -9],
    cues: ["Squeeze in", "Return"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: hipFrame(-0.07),
  },
  abductor: {
    name: "Hip abductor",
    posture: HIP_SEAT,
    surfaces: hipSurfaces,
    grips,
    lever: hipLever(["kneeOuterL", "kneeOuterR"]),
    range: [16, 42],
    cues: ["Push out", "Return"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: hipFrame(0.08),
  },
  chestPress: {
    name: "Chest press",
    posture: PRESS_SEAT,
    surfaces: pressSurfaces(12, [0, 0.877, -0.196]),
    shoulders: 0.075,
    // The arms hang from an axle overhead and swing the handles forwards and up.
    lever: { pivot: [0.42, 1.9, -0.08], hands: [0.3, 0.913, 0.021], pads: [], to: "hands" },
    range: [6, 45],
    cues: ["Press", "Return"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [{ kind: "seat", at: [0, pressSeatAt, 0], back: 12 }, { kind: "stack", at: [-0.62, 0, -0.35] }],
  },
  shoulderPress: {
    name: "Shoulder press",
    posture: { ...PRESS_SEAT, torso: [-6, 0, 0], elbowPole: [
      [0.9, -1, 0],
      [-0.9, -1, 0],
    ] },
    surfaces: pressSurfaces(6, [0, 0.895, -0.159]),
    shoulders: -0.14,
    // The arms turn on axles behind the shoulders, tilted so the handles close in overhead.
    lever: { pivot: [0.3, 1.293, -0.5], axis: norm([-0.975, -0.21, -0.076]), hands: [0.3, 1.138, 0.004], pads: [], to: "hands" },
    range: [0, 57],
    cues: ["Press", "Lower"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [{ kind: "seat", at: [0, pressSeatAt, 0], back: 6 }, { kind: "stack", at: [-0.62, 0, -0.35] }],
  },
  pulldown: pulldown("Lat pulldown", [0.44, 1.51, -0.067], [0.405, 1.077, 0.02], [0.7, -1.02, -0.06], "bar"),
  closePulldown: pulldown("Close-grip pulldown", [0.08, 1.589, 0.06], [0.1, 1.077, 0.08], [0.25, -1.03, -0.16], "single"),
} satisfies Record<string, Device>;

export type DeviceName = keyof typeof DEVICES;
