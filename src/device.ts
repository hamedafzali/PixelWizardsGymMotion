import type { Anchor, Motion, Muscle, Part, Pose, V3 } from "./types.js";
import type { Body } from "./body.js";
import { BODY, shoulderOf, solve, type Skeleton } from "./rig.js";
import { siteOf, type SiteName } from "./sites.js";
import { standardPhases } from "./phases.js";
import { lerpPose } from "./timeline.js";
import { solveBody, type Goal } from "./solver.js";
import { add, cross, dot, lerp, mid, mul, norm, rad, sub } from "./vec.js";

// Devices: machines as data the body is fitted into. A device says where the
// body rests (surfaces), what it holds, and what moves (a lever turning about
// its pivot, pressing on body sites). fitDevice sets the machine up for a
// body, as a gym user moves the back pad and lines the knee up with the
// pivot; deviceMotion then solves the body at each lever angle so its sites
// stay on the device. The machine leads and the body follows, whatever its
// size. Each pose is a whole-body solve (solver.ts) of the device's goals.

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
  /**
   * Moves with the lever, as a leg press's footplate rides its sled: `at` is
   * where it is at the start of the range. Once fitted, the site stays where
   * it met the surface.
   */
  ride?: boolean;
  /** Once fitted, the site stays where it met the surface, as a standing foot stays planted. */
  plant?: boolean;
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
   * Both handles are on one arm and turn together about the axis, as a rotary
   * torso's do. Otherwise the right handle stays the left one's mirror image,
   * as if each side had its own arm.
   */
  yoke?: boolean;
  /**
   * The handles slide along this unit direction instead of turning, as a
   * cable's bar does or a sled runs; the range is then metres along it,
   * the handles measured from `hands`.
   */
  track?: V3;
  /**
   * The lever's geometry is the reference body's and moves with the body:
   * for another body it is scaled about the hips. A cable's handle, which
   * the arms lead, or an arm turning about the elbow it is held by. With
   * `"fit"` it is scaled about the hips where the body was fitted and then
   * stays put, as handles fixed to a sled that carries the body.
   */
  follow?: boolean | "fit";
  /** Which way the toes point at angle 0; they turn with the lever (not along a track). */
  toes?: V3;
  /** The limbs the pad presses, as equipment marks them for contacts. */
  to: Anchor;
  /** Width of the roller pad. */
  width?: number;
}

export interface Device {
  name: string;
  /** What it works: the main muscle first. */
  muscles: [Muscle, ...Muscle[]];
  /**
   * How it seats a body of the reference size at the start of the task. The
   * solver starts here and keeps whatever the device leaves free.
   */
  posture: Pose;
  surfaces: Surface[];
  /** Fixed handles, left and right. */
  grips?: [V3, V3];
  /** The seat (or knee pad) is set, when fitted, so the shoulders are this far above the handles or grips at the start (metres, for the reference body; it scales). */
  shoulders?: number;
  /** The legs hold the hips up, standing or on a seat set to them: the hips start as high above the feet as the body's legs hold them. */
  stand?: boolean;
  /** The hands rest on these sites (left, right), `lift` metres off them along their outward direction: on a pad over the thighs. */
  handsOn?: { sites: [SiteName, SiteName]; lift: number };
  lever?: Lever;
  /**
   * Lever angle through the working half of a rep, degrees: from → to. It is
   * the arm's angle, through the pad's centre, so a pad in front of the shin
   * leads the shin by a few degrees.
   */
  range: [number, number];
  cues: [string, string];
  /** Which half of the rep is the effort (default the first): a squat lowers first and drives up second. */
  effort?: "first" | "second";
  /** Seconds: [first half, pause, second half, pause]. */
  tempo: [number, number, number, number];
  /** Frame and other fixed parts drawn with it. */
  parts?: Part[];
  /** Where the task takes what the device leaves free by the end of the range, as the torso leans back through a cable row. */
  finish?: Partial<Pose>;
  /** Further goals for the body: balance when standing, joints kept inside their range. */
  goals?: Goal[];
}

/** A device set up for one body. */
export interface Fit {
  device: Device;
  body: Body;
  /** The surfaces as set: adjustable ones moved to meet the body. */
  surfaces: Surface[];
  /** How far each lever pad sits from the pivot's axis, metres. */
  reach: number[];
  /** Sites on riding and planted surfaces, where they met them at the start of the range. */
  holds: { site: SiteName; at: V3; ride: boolean }[];
  /** The body at the start of the task. */
  pose: Pose;
  /** The lever angle it was set up at: the start of the range, unless the handles start out of reach. */
  angle: number;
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

/**
 * A posture moved for a body: hands and feet as far apart as its hips and
 * shoulders, and standing as tall as its legs above what the feet stand on,
 * the feet as far ahead of the hips and the hands as high as its shoulders.
 * With the balls of the feet on an edge, the feet stay and the hips move.
 */
function seedFor(p: Pose, d: Device, body: Body): Pose {
  const wide = (v: V3): V3 => [v[0] * body.scale, v[1], v[2]];
  const legs = (b: Body) => b.ankle + b.shin + b.thigh;
  const by = legs(body) / legs(BODY);
  const under = d.surfaces.filter((s) => s.plant && /^(sole|ball)/.test(s.site)).map((s) => s.at[1]);
  const ground = under.length ? Math.min(...under) : 0;
  const edge = d.surfaces.some((s) => s.site.startsWith("ball"));
  // Planted feet, seated or lying, sit as far ahead of the hips as the legs are long, as standing ones do.
  const planted = d.stand || d.surfaces.some((s) => s.plant && s.site.startsWith("sole"));
  const from = edge ? (p.feet[0][2] + p.feet[1][2]) / 2 : p.pelvis[2];
  const tall = (v: V3, y: number): V3 => (d.stand ? [v[0], ground + (v[1] - ground) * y, v[2]] : v);
  const ahead = (v: V3): V3 => (planted ? [v[0], v[1], from + (v[2] - from) * by] : v);
  const foot = (v: V3) => ahead(tall(wide(v), body.ankle / BODY.ankle));
  const hand = (v: V3) => ahead(tall(wide(v), body.scale));
  return { ...p, pelvis: ahead(tall(p.pelvis, by)), hands: d.grips ?? [hand(p.hands[0]), hand(p.hands[1])], feet: [foot(p.feet[0]), foot(p.feet[1])] };
}

/** Whether a device asks the same of the left and right sides, so a body in it stays square to it. */
function evenIn(d: Device): boolean {
  const near = (a: V3, b: V3) => a.every((v, k) => Math.abs(v - b[k]) < 1e-6);
  const twin = (p?: [V3, V3]) => !p || near(p[1], flip(p[0]));
  const level = (p: Partial<Pose>) =>
    (!p.pelvis || Math.abs(p.pelvis[0]) < 1e-6) && (!p.torso || (!p.torso[1] && !p.torso[2])) && [p.hands, p.feet, p.toes, p.elbowPole, p.kneePole].every((v) => twin(v as [V3, V3] | undefined));
  const matched = d.surfaces.every((s) => {
    if (!/[LR]$/.test(s.site)) return Math.abs(s.normal[0]) < 1e-6;
    const other = s.site.slice(0, -1) + (s.site.endsWith("L") ? "R" : "L");
    return d.surfaces.some((o) => o.site === other && near(o.normal, flip(s.normal)) && Math.abs(dot(sub(o.at, flip(s.at)), o.normal)) < 1e-6);
  });
  const l = d.lever;
  const pads = !l || l.pads.every((n) => !/[LR]$/.test(n) || l.pads.includes((n.slice(0, -1) + (n.endsWith("L") ? "R" : "L")) as SiteName));
  return level(d.posture) && level(d.finish ?? {}) && twin(d.grips) && !d.handsOn && !l?.yoke && matched && pads;
}

/** Where the task has the body that nothing else decides, `u` of the way through the range. */
function seedAt(d: Device, body: Body, u: number): Pose {
  const start = seedFor(d.posture, d, body);
  return d.finish ? lerpPose(start, seedFor({ ...d.posture, ...d.finish }, d, body), u) : start;
}

/** How far `angle` is through the device's range, 0 → 1. */
const progress = (d: Device, angle: number) => Math.min(1, Math.max(0, (angle - d.range[0]) / (d.range[1] - d.range[0] || 1)));

/**
 * Places a lever's points for `body` with its hips at `pelvis`: a `follow`
 * lever's are scaled about the hips, and one held in the hands is then sized
 * to the arms about the shoulders, so a handle taken at arm's length stays
 * there for longer or shorter arms.
 */
function placer(d: Device, body: Body, pelvis: V3): (p: V3) => V3 {
  if (!d.lever?.follow) return same;
  const hips = (p: V3): V3 => [0, p[1], p[2]];
  const o = hips(d.posture.pelvis);
  const at = (p: V3) => add(hips(pelvis), mul(sub(p, o), body.scale));
  if (!d.lever.hands) return at;
  const { pelvis: p0, torso } = d.posture;
  const refs = ([0, 1] as const).map((i) => at(shoulderOf(p0, torso, i)));
  const owns = ([0, 1] as const).map((i) => shoulderOf(at(p0), torso, i, 0, body));
  const [ref, own] = [mid(refs[0]!, refs[1]!), mid(owns[0]!, owns[1]!)];
  const r = (body.upperArm + body.forearm) / ((BODY.upperArm + BODY.forearm) * body.scale);
  // Across, the shoulders map onto the body's own and what lies outside them
  // goes with the arms, so each handle keeps its reach from its own shoulder.
  const [w, v] = [Math.abs(refs[0]![0] - ref[0]), Math.abs(owns[0]![0] - own[0])];
  const across = (x: number) => Math.sign(x) * (Math.min(Math.abs(x), w) * (v / w) + Math.max(Math.abs(x) - w, 0) * r);
  return (p) => {
    const q = sub(at(p), ref);
    return add(own, [across(q[0]), q[1] * r, q[2] * r]);
  };
}

/** A point carried by the lever from the start of the range to `angle`: along its track, or turned about its axis. */
function carried(d: Device, p: V3, angle: number): V3 {
  const l = d.lever!;
  const by = angle - d.range[0];
  return l.track ? add(p, mul(l.track, by)) : add(l.pivot, turn(sub(p, l.pivot), l.axis ?? AXIS, by));
}

/** Where a lever's handles are at `angle` (metres along a track, from `hands`), left and right. */
function handlesAt(d: Device, angle: number, at: (p: V3) => V3): [V3, V3] | undefined {
  const l = d.lever;
  if (!l?.hands) return;
  // Handles on a sled travel as far as it does; a cable's path is the body's size.
  const h = l.track ? (l.follow === "fit" ? add(at(l.hands), mul(l.track, angle)) : at(add(l.hands, mul(l.track, angle)))) : at(carried(d, l.hands, angle));
  return [h, l.yoke && !l.track ? at(carried(d, flip(l.hands), angle)) : flip(h)];
}

/** The hips a lever's points are placed about: the trial pose's, or the fitted body's for a `follow: "fit"` lever. */
const hipsFor = (d: Device, pose: Pose, fit?: Fit): V3 => (fit && d.lever?.follow === "fit" ? fit.pose.pelvis : pose.pelvis);

/** What the device decides on a trial pose at `angle`: the handles in the hands, the toes' turn. */
/** Where the hands rest on sites. The legs and trunk do not depend on the hands, so a solve without them finds the sites. */
function handsOn(on: NonNullable<Device["handsOn"]>, sk: Skeleton): [V3, V3] {
  const at = (s: SiteName) => add(siteOf(sk, s).at, mul(siteOf(sk, s).normal, on.lift));
  return [at(on.sites[0]), at(on.sites[1])];
}

const placeAt = (d: Device, body: Body, angle: number, fit?: Fit) => (pose: Pose): Pose => {
  const l = d.lever;
  const toes = l?.toes && (l.track ? l.toes : turn(l.toes, l.axis ?? AXIS, angle));
  const hands = d.handsOn ? handsOn(d.handsOn, solve(pose, body)) : handlesAt(d, angle, placer(d, body, hipsFor(d, pose, fit)));
  return { ...pose, ...(toes && { toes: [toes, sideOf(l, true)(toes)] }), ...(hands && { hands }) };
};

/** The body's goals in the device at `angle`: its surfaces (once fitted, the riding and planted ones hold their sites) and the device's own. */
function goalsAt(d: Device, angle: number, fit?: Fit): Goal[] {
  const goals: Goal[] = [];
  for (const s of fit?.surfaces ?? d.surfaces) {
    if (s.adjust && !fit) continue;
    if ((s.ride || s.plant) && fit) continue;
    const at = s.ride ? carried(d, s.at, angle) : s.at;
    const normal = s.ride && !d.lever!.track ? turn(s.normal, d.lever!.axis ?? AXIS, angle - d.range[0]) : s.normal;
    goals.push({ kind: "surface", site: s.site, at, normal });
  }
  for (const h of fit?.holds ?? []) goals.push({ kind: "point", site: h.site, at: h.ride ? carried(d, h.at, angle) : h.at });
  return goals.concat(d.goals ?? []);
}

/**
 * How far the body is from the lever at `angle`: each pad off its arm (and
 * off its place along it, once fitted), aligned joints off the axis, and the
 * shoulders off their height above the handles.
 */
function leverMisfit(sk: Skeleton, pose: Pose, d: Device, angle: number, fit?: Fit): number[] {
  const r: number[] = [];
  const l = d.lever;
  if (!l) return r;
  const at = placer(d, sk.body, hipsFor(d, pose, fit));
  const pivot = at(l.pivot);
  const axis = l.axis ?? AXIS;
  const dir = turn(l.zero ?? DOWN, axis, angle);
  const side = cross(axis, dir);
  l.pads.forEach((name, k) => {
    const m = sideOf(l, name.endsWith("R"));
    const s = siteOf(sk, name);
    const v = sub(add(s.at, mul(s.normal, l.radius ?? 0.05)), m(pivot));
    r.push(dot(v, m(side)));
    if (fit && !l.slide) r.push(dot(v, m(dir)) - fit.reach[k]);
  });
  const handles = l.hands ?? d.grips?.[0];
  if (!fit && d.shoulders !== undefined && handles) r.push((sk.shoulder[0][1] + sk.shoulder[1][1]) / 2 - handles[1] - d.shoulders * sk.body.scale);
  for (const j of l.align ?? [])
    (j === "knee" ? sk.knee : sk.elbow).forEach((p, i) => {
      const m = sideOf(l, i === 1);
      r.push(...mul(across(sub(p, m(pivot)), m(axis)), 0.7));
    });
  return r;
}

/**
 * Where in the range a device is set up for a body: at its start, or, when
 * the handles start beyond the seed's reach (a bar or cable taken where the
 * arms straighten), at the first angle where they come within it. Fitted out
 * of reach, the body would twist and slide to bend its straight elbows. A
 * ride measures from the start of the range, so a riding device fits there.
 */
function fitAngle(d: Device, body: Body): number {
  const [from, to] = d.range;
  if (!d.lever?.hands || d.surfaces.some((s) => s.ride)) return from;
  const seed = seedAt(d, body, 0);
  const sk = solve(seed, body);
  const arm = 0.99 * (body.upperArm + body.forearm);
  const at = placer(d, body, seed.pelvis);
  const ok = (a: number) => handlesAt(d, a, at)!.every((h, i) => Math.hypot(...sub(h, sub(sk.shoulder[i], sk.stretch[i]))) <= arm);
  if (ok(from) || !ok(to)) return from;
  let [bad, good] = [from, to];
  for (let k = 0; k < 20; k++) {
    const mid = (bad + good) / 2;
    if (ok(mid)) good = mid;
    else bad = mid;
  }
  return good;
}

/**
 * Sets a device up for a body at the start of its task: adjustable surfaces
 * move to meet it and each lever pad finds its place along the arm. Then
 * they stay put through the rep.
 */
export function fitDevice(device: Device, body: Body = BODY): Fit {
  const angle = fitAngle(device, body);
  const pose = solveBody({
    even: evenIn(device),
    body,
    seed: seedAt(device, body, progress(device, angle)),
    goals: goalsAt(device, angle),
    place: placeAt(device, body, angle),
    more: (sk, p) => leverMisfit(sk, p, device, angle),
  });
  const sk = solve(pose, body);
  const surfaces = device.surfaces.map((s) => (s.adjust ? { ...s, at: add(s.at, mul(s.normal, dot(sub(siteOf(sk, s.site).at, s.at), s.normal))) } : s));
  const l = device.lever;
  const pivot = l && placer(device, body, pose.pelvis)(l.pivot);
  const reach = (l?.pads ?? []).map((name) => {
    const m = sideOf(l!, name.endsWith("R"));
    const s = siteOf(sk, name);
    return dot(sub(add(s.at, mul(s.normal, l!.radius ?? 0.05)), m(pivot!)), m(turn(l!.zero ?? DOWN, l!.axis ?? AXIS, angle)));
  });
  const holds = surfaces.filter((s) => s.ride || s.plant).map((s) => ({ site: s.site, at: siteOf(sk, s.site).at, ride: !!s.ride }));
  return { device, body, surfaces, reach, holds, pose, angle };
}

/**
 * Where nothing else decides, for a fitted body at `angle`: when a ride
 * carries the trunk (a back on a carriage, shins on a knee pad), the body
 * keeps the height it was fitted at and goes where the ride takes it. A
 * standing body whose lever turns its toes rises on them: the ankles turn
 * about the lever's axis, and the hips and hands go up with them.
 */
function seedIn(fit: Fit, angle: number): Pose {
  const d = fit.device;
  const seed = seedAt(d, fit.body, progress(d, angle));
  if (d.stand && d.lever?.toes && !d.lever.track && !fit.holds.some((h) => h.site === "seat")) {
    const feet: [V3, V3] = [carried(d, fit.pose.feet[0], angle), carried(d, fit.pose.feet[1], angle)];
    const by = mul(add(sub(feet[0], fit.pose.feet[0]), sub(feet[1], fit.pose.feet[1])), 0.5);
    return { ...seed, pelvis: add(fit.pose.pelvis, by), feet, hands: [add(fit.pose.hands[0], by), add(fit.pose.hands[1], by)] };
  }
  const trunk = fit.holds.find((h) => h.ride && !h.site.startsWith("sole"));
  if (!trunk) return seed;
  const by = add(sub(carried(d, trunk.at, angle), trunk.at), sub(fit.pose.pelvis, seedAt(d, fit.body, 0).pelvis));
  const held = fit.holds.some((h) => h.site.startsWith("sole"));
  return { ...seed, pelvis: add(seed.pelvis, by), ...(!held && { feet: [add(seed.feet[0], by), add(seed.feet[1], by)] }) };
}

/** The body in a fitted device with its lever at `angle` degrees. `from` is a nearby pose to start the search from. */
export function poseIn(fit: Fit, angle: number, from: Pose = fit.pose): Pose {
  const d = fit.device;
  return solveBody({
    even: evenIn(d),
    body: fit.body,
    seed: seedIn(fit, angle),
    from,
    goals: goalsAt(d, angle, fit),
    place: placeAt(d, fit.body, angle, fit),
    more: (sk, p) => leverMisfit(sk, p, d, angle, fit),
  });
}

/** What to draw for a fitted device: its frame, the adjusted pads, and the lever (mirrored arms are the device's own parts). */
export function deviceParts(fit: Fit): Part[] {
  // A seat drawn in the frame rides with an adjustable seat surface.
  const seat = fit.surfaces.find((s) => s.site === "seat" && s.adjust);
  const out: Part[] = (fit.device.parts ?? []).map((p) => (p.kind === "seat" && seat ? { ...p, at: [p.at[0], seat.at[1], p.at[2]] } : p));
  for (const s of fit.surfaces) {
    if (!s.pad) continue;
    const thin = Math.min(...s.pad);
    // A stand's tilt turns the pad about X; its thin side faces the body.
    const tilt = s.pad[2] === thin ? Math.atan2(-s.normal[1], s.normal[2]) : Math.atan2(s.normal[2], s.normal[1]);
    out.push({ kind: "padStand", at: sub(s.at, mul(s.normal, thin / 2)), size: s.pad, tilt: (tilt * 180) / Math.PI });
  }
  const l = fit.device.lever;
  // A track's or follower's handle is the cable's own, drawn with it, a yoke is the station's, and a device can draw its own bar.
  if (l?.hands && !l.track && !l.follow && !l.yoke && !fit.device.parts?.some((p) => p.kind === "lever"))
    for (const to of ["handL", "handR"] as const) out.push({ kind: "lever", pivot: to === "handL" ? l.pivot : flip(l.pivot), to, end: "handle" });
  else if (l && !l.mirror && !l.hands && l.pads.length) {
    const length = fit.reach.reduce((a, v) => a + v, 0) / Math.max(1, fit.reach.length);
    out.push({ kind: "lever", pivot: l.pivot, to: l.to, end: "roller", width: l.width, on: l.pads, length });
  }
  return out;
}

/**
 * The part of the range the body can take the lever through: a press ends,
 * and a pulldown starts, where the arms straighten, and a leg press where the
 * legs do, sooner for a short body than the machine's stop; and a leg
 * extension starts where long legs' feet still clear the floor. A curl ends
 * while the elbows are still down on their pad.
 */
function reachable(fit: Fit): [number, number] {
  const d = fit.device;
  const [from, to] = d.range;
  const rides = fit.holds.filter((h) => h.ride);
  // Feet the posture holds off the floor (sat on a leg extension) keep clear
  // of it, so on long legs the lever starts higher, as its stop would be set.
  const hanging = ([0, 1] as const).filter((i) => d.posture.feet[i][1] - BODY.ankle > 0.04);
  if (!d.lever?.hands && !rides.length && !hanging.length) return [from, to];
  const { body, pose } = fit;
  const clear = (p: Pose) => {
    const sk = solve(p, body);
    return hanging.every((i) => sk.ankle[i][1] >= body.ankle + 0.04 * body.scale);
  };
  const arm = 0.99 * (body.upperArm + body.forearm);
  const leg = 0.97 * (body.thigh + body.shin);
  const at = placer(d, body, pose.pelvis);
  /** Whether the limbs reach at an angle, measured from a body solved at `p` (its shoulders and hips). */
  const reaches = (a: number, p: Pose) => {
    const sk = solve(p, body);
    // Where the ride takes a site that the body has not followed: a riding
    // sole carries its ankle, a riding back the whole trunk.
    const miss = (h: Fit["holds"][number]) => sub(carried(d, h.at, a), siteOf(sk, h.site).at);
    const back = rides.find((h) => !h.site.startsWith("sole"));
    const trunk: V3 = back ? miss(back) : [0, 0, 0];
    return (
      (handlesAt(d, a, at)?.every((h, i) => Math.hypot(...sub(h, add(sub(sk.shoulder[i], sk.stretch[i]), trunk))) <= arm) ?? true) &&
      rides.every((h) => {
        if (h !== back && !h.site.startsWith("sole")) return true;
        if (h === back) return [0, 1].every((i) => Math.hypot(...sub(sk.ankle[i], add(sk.hip[i], trunk))) <= leg);
        const i = h.site.endsWith("R") ? 1 : 0;
        return Math.hypot(...sub(add(sk.ankle[i], miss(h)), sk.hip[i])) <= leg;
      })
    );
  };
  // Elbows on a lever's axis rest on its pads: the curl ends before the
  // forearms meet the chest and wing them out (5 cm sideways, authored).
  const rest = d.lever?.align?.includes("elbow") ? solve(pose, body).elbow : undefined;
  const settled = (p: Pose) => !rest || solve(p, body).elbow.every((e, i) => Math.abs(e[0] - rest[i][0]) <= 0.05 * body.scale);
  /** Bisects between a reachable angle and one that is not. */
  const edge = (good: number, bad: number, ok: (a: number) => boolean, steps: number) => {
    for (let k = 0; k < steps; k++) {
      const mid = (good + bad) / 2;
      if (ok(mid)) good = mid;
      else bad = mid;
    }
    return good;
  };
  // First on the fitted body, which is quick; then on the body solved at each
  // end, since the shoulder blades glide and the pelvis rolls as it goes.
  const quick = (a: number) => reaches(a, pose);
  const solved = (a: number) => {
    const p = poseIn(fit, a);
    return reaches(a, p) && clear(p) && settled(p);
  };
  const end = (e: number, other: number) => {
    const q = quick(e) ? e : edge(other, e, quick, 30);
    if (solved(q)) return q === e ? e : edge(q, e, solved, 6);
    return edge(other, q, solved, 8);
  };
  const ends: [number, number] = [end(from, to), end(to, from)];
  // Out of reach at both ends, the clip would turn the rep around.
  if ((ends[1] - ends[0]) * (to - from) <= 0) throw new Error(`${d.name}: no part of the range is within the body's reach`);
  return ends;
}

/** A rep in a device for a body: the lever swept through the task's range, the body solved at each step. */
export function deviceMotion(device: Device, body: Body = BODY, keys = 7): Motion & { fit: Fit } {
  const fit = fitDevice(device, body);
  const [from, to] = reachable(fit);
  const poses: Pose[] = [];
  for (let k = 0; k < keys; k++) poses.push(k === 0 && from === fit.angle ? fit.pose : poseIn(fit, lerp(from, to, ease(k / (keys - 1))), poses[k - 1] ?? fit.pose));
  // The load rests at the start of the range, or at its far end when the effort is the return.
  return { keys: poses, kind: "rep", rest: device.effort === "second" ? 1 : 0, phases: standardPhases(device.effort ?? "first", device.cues, device.tempo), defaultEquipment: deviceParts(fit), fit };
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
  { kind: "seat", at: [0, seatAt, 0], handles: true },
  { kind: "stack", at: [-0.62, 0, -0.35] },
];
const grips: [V3, V3] = [
  [0.27, 0.56, 0.08],
  [-0.27, 0.56, 0.08],
];
/** A seated device raised `dy` metres whole: seat, pads, grips, lever pivot and posture; the floor-standing parts stay. */
const liftDevice = (dy: number, d: Device): Device => {
  const up = (v: V3): V3 => [v[0], v[1] + dy, v[2]];
  const p = d.posture;
  return {
    ...d,
    posture: { ...p, pelvis: up(p.pelvis), hands: [up(p.hands[0]), up(p.hands[1])], feet: [up(p.feet[0]), up(p.feet[1])] },
    surfaces: d.surfaces.map((s) => ({ ...s, at: up(s.at) })),
    ...(d.grips && { grips: [up(d.grips[0]), up(d.grips[1])] as [V3, V3] }),
    ...(d.lever && { lever: { ...d.lever, pivot: up(d.lever.pivot) } }),
    parts: d.parts?.map((q) => (q.kind === "seat" ? { ...q, at: up(q.at) } : q)),
  };
};
// Knee levers turn about the knee joint centre (between the femoral epicondyles), where the knee turns.
const kneeLever = (pads: SiteName[]): Lever => ({ pivot: [0.34, 0.5815, 0.4124], pads, align: ["knee"], toes: [0, 0, 1], to: "feet", width: 0.42 });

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
  { kind: "seat", at: [0, hipSeatAt, 0], handles: true },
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
    muscles: ["lats", "biceps", "upper back"],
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
    lever: { pivot: [0, 2.3, 0.08], hands: from, track: mul(path, 1 / length), follow: true, pads: [], to: "hands" },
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

// The seated cable row: on the row bench, the feet against its footplate, the
// handle drawn from straight arms to the stomach while the torso comes up from
// leaning forward to just past upright.
const ROW_BENCH: Surface[] = [
  { site: "seat", at: [0, 0.34, 0], normal: [0, 1, 0] },
  ...(["soleL", "soleR"] as const).map((site): Surface => ({ site, at: [0, 0.26, 0.72], normal: [0, 0.8, -0.6] })),
];

// The leg press: reclined on its seat and back pad, the feet on a footplate
// that rides the sled up its rails at 42°. The footplate's stop is set so the
// knees start well bent, and the press ends where the legs straighten.
const SLED = 42;
const sled: V3 = [0, Math.sin(rad(SLED)), Math.cos(rad(SLED))];
const legPressBack: V3 = [0, Math.sin(rad(48)), Math.cos(rad(48))];

// The cable stations: standing at a tower, the feet flat, the hands on the
// cable's handle. The handle's path moves with the body (`follow`): about the
// elbow for a pushdown or a curl, about the shoulder for a straight-arm
// pulldown, along a line for a face pull. The body balances over its feet and
// keeps its joints inside their range.
const STANDING: Pose = {
  pelvis: [0, 0.967, 0],
  torso: [0, 0, 0],
  hands: [
    [0.22, 1.2, 0.36],
    [-0.22, 1.2, 0.36],
  ],
  feet: [
    [0.13, 0.08, 0],
    [-0.13, 0.08, 0],
  ],
  toes: [
    [0.139, 0, 0.99],
    [-0.139, 0, 0.99],
  ],
};
const station = (d: Omit<Device, "surfaces" | "tempo"> & { cable: V3; handle: "bar" | "rope" | "single" }): Device => {
  const { cable, handle, ...rest } = d;
  return {
    stand: true,
    surfaces: floor.map((s) => ({ ...s, plant: true })),
    goals: [{ kind: "balance" }, { kind: "limits" }],
    ...rest,
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [...(d.parts ?? []), { kind: "cable", from: cable, to: "hands", handle, tower: true }],
  };
};
const pair = (l: V3): [V3, V3] => [l, flip(l)];

// The arm-pad machines: seated, the backs of the upper arms on a sloping pad,
// the elbows on the lever's axis. The pad and the axis are where the reference
// body's arms lie in the posture; the seat then rises or drops to set each
// body's arms on them, and the handles turn about its elbows. Each posture lays
// the upper arm in the lever's upright plane, so the elbow's hinge lines up with
// the axis and the arm does not twist on the pad as it works.
const armPad = (d: Omit<Device, "surfaces" | "lever" | "tempo"> & { wide?: boolean }): Device => {
  const { wide, ...rest } = d;
  const sk = solve(d.posture);
  const elbow = sk.elbow[0];
  const arm = sub(elbow, sk.shoulder[0]);
  // Square to the upper arm, facing up and forwards into it.
  const normal = norm([0, arm[2], -arm[1]]);
  const pads = (["upperArmL", "upperArmR"] as const).map((site): Surface => ({ site, at: siteOf(sk, site).at, normal }));
  const tilt = (Math.atan2(normal[2], normal[1]) * 180) / Math.PI;
  const stand = (at: V3, size: V3): Part => ({ kind: "padStand", at: sub(at, mul(normal, size[1] / 2)), size, tilt });
  return {
    ...rest,
    surfaces: [{ site: "seat", at: [0, pressSeatAt, 0], normal: [0, 1, 0], adjust: true }, ...pads, ...floor.map((s) => ({ ...s, plant: true }))],
    lever: { pivot: elbow, hands: d.posture.hands[0], align: ["elbow"], follow: true, pads: [], to: "hands" },
    goals: [{ kind: "limits" }],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [
      { kind: "seat", at: [0, pressSeatAt, 0] },
      // A wide pad's top edge sits under the armpits, clear of the chest. 14 cm
      // down the arm from its site (authored, F1/F2; was 12): the shorter ISB
      // upper arm leans the trunk 1.6° further into the pad at the top of the
      // curl, which pressed the chest 55 mm in (47 mm before; 50 mm allowed).
      ...(wide ? [stand(add([0, pads[0].at[1], pads[0].at[2]], mul(norm([0, arm[1], arm[2]]), 0.14)), [0.62, 0.05, 0.24])] : pads.map((s) => stand(s.at, [0.14, 0.05, 0.22]))),
      ...(d.parts ?? []),
    ],
  };
};
const ARM_SEAT: Pose = { ...PRESS_SEAT, torso: [10, 0, 0], head: -8 };

// The reverse fly: seated facing the machine, the chest on its pad, each
// handle on an arm turning about an upright axis over the shoulder, swept from
// in front out to the sides.
const reverseFly = (): Device => {
  const posture: Pose = { ...ARM_SEAT, torso: [8, 0, 0], hands: pair([0.12, 0.98, 0.64]), elbowPole: pair([1, 0.4, -0.2]) };
  const chest = siteOf(solve(posture), "chest");
  return {
    name: "Reverse fly machine",
    muscles: ["rear delts", "upper back"],
    posture,
    surfaces: [{ site: "seat", at: [0, pressSeatAt, 0], normal: [0, 1, 0], adjust: true }, { site: "chest", at: chest.at, normal: mul(chest.normal, -1) }, ...floor],
    lever: { pivot: [0.19, 0.98, 0.066], axis: [0, 1, 0], hands: posture.hands[0], follow: true, pads: [], to: "hands" },
    goals: [{ kind: "limits" }],
    range: [0, 80],
    cues: ["Open", "Return"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [
      { kind: "seat", at: [0, pressSeatAt, 0] },
      { kind: "padStand", at: add(chest.at, mul(chest.normal, 0.04)), size: [0.36, 0.4, 0.08], tilt: (Math.atan2(-chest.normal[1], chest.normal[2]) * 180) / Math.PI },
      ...(["handL", "handR"] as const).map((to, i): Part => ({ kind: "lever", pivot: [i ? -0.19 : 0.19, 1.62, 0.066], to, end: "handle" })),
      { kind: "stack", at: [0, 0, 0.95] },
    ],
  };
};

// The hack squat: the back flat on a carriage that runs down rails at 65°
// from the floor, the feet planted on a platform tilted 14° toes-up and the
// hands on the carriage's handles beside the hips. The carriage meets the body
// standing with soft knees, then carries its back down towards the feet.
const HACK = 65;
const hackRail: V3 = [0, -Math.sin(rad(HACK)), Math.cos(rad(HACK))];
const hackPad: V3 = [0, Math.cos(rad(HACK)), Math.sin(rad(HACK))];
const hackDeck: V3 = [0, Math.cos(rad(14)), -Math.sin(rad(14))];
const hackSquat = (): Device => {
  const back = (site: SiteName, y: number, z: number): Surface => ({ site, at: [0, y, z], normal: hackPad, adjust: true, ride: true });
  return {
    name: "Hack squat",
    muscles: ["quads", "glutes", "hamstrings"],
    posture: {
      pelvis: [0, 0.93, -0.06],
      torso: [-(90 - HACK), 0, 0],
      hands: pair([0.29, 0.82, -0.1]),
      feet: pair([0.15, 0.16, 0.4]),
      toes: pair(norm([0.24, 0.235, 0.94])),
      elbowPole: pair([0.3, -0.2, -1]),
    },
    stand: true,
    surfaces: [back("upperBack", 1.224, -0.329), back("lowerBack", 1.035, -0.214), ...(["soleL", "soleR"] as const).map((site): Surface => ({ site, at: [0, 0.055, 0.256], normal: hackDeck, plant: true }))],
    lever: { pivot: [0, 0, 0], hands: [0.29, 0.82, -0.1], track: hackRail, follow: "fit", toes: norm([0.24, 0.235, 0.94]), pads: [], to: "hands" },
    goals: [{ kind: "limits" }],
    range: [0, 0.34],
    cues: ["Sit down", "Drive up"],
    effort: "second",
    tempo: [2, 0.2, 1.2, 0.6],
    parts: [
      { kind: "station", type: "hack" },
      { kind: "pad", to: "upperBack", size: [0.42, 0.6, 0.07], offset: [0, -0.12, -0.04], tilt: -(90 - HACK) },
      { kind: "pad", to: "shoulders", size: [0.56, 0.07, 0.12], offset: [0, 0.07, -0.02] },
    ],
  };
};

// The T-bar row: standing astride a bar anchored to the floor behind, the
// feet on plates tilted toes-up, bent forward with soft knees. The hands take
// the handle where the arms hang straight and row it up in an arc about the
// anchor, sized to the body; the hips hold still over the feet and the trunk
// comes up a little as it pulls. The bar's load balances the body, so there is
// no balance goal: on its own the body would tip forward as the arms come in.
const tbarPlate: V3 = [0, Math.cos(rad(12)), -Math.sin(rad(12))];
const tbarRow = (): Device => {
  const pivot: V3 = [0, 0.04, -1.05];
  const toes = norm([0.12, 0.2, 0.97]);
  return {
    name: "T-bar row",
    muscles: ["lats", "upper back", "biceps"],
    posture: {
      pelvis: [0, 0.9, -0.26],
      torso: [45, 0, 0],
      hands: pair([0.07, 0.66, 0.12]),
      feet: pair([0.2, 0.18, 0.04]),
      toes: pair(toes),
      elbowPole: pair([0.3, 0.5, -0.95]),
    },
    stand: true,
    surfaces: [
      // The hips hold where they set: the arms row, not the legs.
      { site: "seat", at: [0, 0, 0], normal: [0, 1, 0], adjust: true, plant: true },
      ...(["soleL", "soleR"] as const).map((site): Surface => ({ site, at: [0, 0.1025, 0.04], normal: tbarPlate, plant: true })),
    ],
    lever: { pivot, hands: [0.07, 0.66, 0.12], follow: "fit", toes, pads: [], to: "hands" },
    goals: [{ kind: "limits" }, { kind: "reach" }],
    finish: { torso: [38, 0, 0] },
    range: [0, 13],
    cues: ["Row", "Lower"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [
      { kind: "lever", pivot, to: "hands", end: "handle", width: 0.22 },
      { kind: "station", type: "tbar" },
    ],
  };
};

// Calf raises: the balls of the feet on a block's back edge, the heels
// dropping below it and rising as the ankles turn. The lever turns the feet
// about the edge, from 12° heels-down to 36° heels-up.
const CALF = [-12, 36] as const;
const calfTop = 0.105;
/** Which way a foot pitched `b` degrees heels-up points, ankle to toes. */
const calfFoot = (b: number): V3 => [0, -Math.sin(rad(b)), Math.cos(rad(b))];
/** The reference body's left ankle with the ball of its foot (0.14 m ahead of the ankle) on the edge at `edge`. */
const calfAnkle = (edge: number): V3 => {
  const b = rad(CALF[0]);
  return add([0.11, calfTop, edge], add(mul(calfFoot(CALF[0]), -0.14), mul([0, Math.cos(b), Math.sin(b)], BODY.ankle)));
};
/** The balls of both feet on the edge: on its top, and up against it from behind. */
const calfEdge = (edge: number): Surface[] =>
  (["ballL", "ballR"] as const).flatMap((site): Surface[] => [
    { site, at: [0, calfTop, edge], normal: [0, 1, 0], plant: true },
    { site, at: [0, calfTop, edge], normal: [0, 0, 1] },
  ]);
const calfLever = (edge: number): Lever => ({ pivot: [0, calfTop, edge], axis: [1, 0, 0], pads: [], toes: calfFoot(CALF[0]), to: "feet" });

// Standing, the shoulders under the yoke's pads and the hands on its handles,
// the knees soft. The body rises on its toes, hands and all.
const calfRaise = (): Device => {
  const ankle = calfAnkle(0.05);
  return {
    name: "Standing calf machine",
    muscles: ["calves"],
    posture: {
      pelvis: [0, ankle[1] + 0.885, ankle[2]],
      torso: [0, 0, 0],
      hands: pair([0.24, 1.38, 0.1]),
      elbowPole: pair([0.2, -1, 0]),
      feet: pair(ankle),
      toes: pair(calfFoot(CALF[0])),
    },
    stand: true,
    surfaces: calfEdge(0.05),
    lever: calfLever(0.05),
    goals: [{ kind: "limits" }],
    range: [0, CALF[1] - CALF[0]],
    cues: ["Rise", "Lower"],
    tempo: [1, 0.6, 1.6, 0.4],
    parts: [
      { kind: "station", type: "calf" },
      { kind: "pad", to: "shoulders", size: [0.6, 0.08, 0.14], offset: [0, 0.07, 0] },
    ],
  };
};

// Seated, the knee pad over the lower thighs and the hands resting on it. The
// seat is set so the shins stand upright over the balls of the feet; the heels
// rise against the pad.
const seatedCalf = (): Device => {
  const ankle = calfAnkle(0.58);
  return {
    name: "Seated calf machine",
    muscles: ["calves"],
    posture: { pelvis: [0, 0.65, 0], torso: [-4, 0, 0], hands: pair([0.16, 0.72, 0.38]), feet: pair(ankle), kneePole: pair([0, 1, 0.2]), toes: pair(calfFoot(CALF[0])) },
    stand: true,
    handsOn: { sites: ["thighL", "thighR"], lift: 0.09 },
    surfaces: [{ site: "seat", at: [0, 0.55, 0], normal: [0, 1, 0], adjust: true, plant: true }, ...calfEdge(0.58)],
    lever: calfLever(0.58),
    goals: [{ kind: "limits" }],
    range: [0, CALF[1] - CALF[0]],
    cues: ["Rise", "Lower"],
    tempo: [1, 0.6, 1.6, 0.4],
    parts: [
      { kind: "seat", at: [0, 0.55, 0] },
      { kind: "station", type: "seatedCalf" },
      { kind: "pad", to: "knees", size: [0.42, 0.07, 0.16], offset: [0, 0.08, 0] },
      { kind: "lever", pivot: [0.32, 0.6, -0.2], to: "knees", offset: [0, 0.1, 0], end: "none" },
    ],
  };
};

// Bench presses: the back on a flat or inclined bench, the feet planted on
// the floor, the hands lowering a bar or dumbbells from where the arms
// straighten over the shoulders to the chest, then pressing them back. The
// path starts beyond any arms' reach and is sized to the body about its hips,
// so each body locks out at its own height and lowers to its own chest. A
// Smith machine's bar runs straight down its rails instead, and the body
// lies along the bench so the bar meets its chest.
const benchPad = (incline: number): V3 => [0, Math.cos(rad(incline)), Math.sin(rad(incline))];
const benchPress = (o: { name: string; incline?: number; top: V3; bottom: V3; elbow: V3; tucked?: boolean; smith?: number; parts: Part[] }): Device => {
  const path = sub(o.bottom, o.top);
  const length = Math.hypot(...path);
  const flat = !o.incline;
  const back = benchPad(o.incline ?? 0);
  return {
    name: o.name,
    muscles: o.tucked ? ["triceps", "chest", "shoulders"] : ["chest", "triceps", "shoulders"],
    posture: {
      ...(flat
        ? { pelvis: [0, 0.57, 0], torso: [-90, 0, 0], head: 0, feet: pair([0.3, 0.08, 0.5]), kneePole: pair([0.3, 1, 0.2]) }
        : { pelvis: [0, 0.56, 0], torso: [-(90 - o.incline!), 0, 0], head: 16, feet: pair([0.24, 0.08, 0.48]) }),
      hands: pair(o.top),
      elbowPole: pair(o.elbow),
    },
    surfaces: [
      // The upper back sinks a centimetre into the pad; flat, the lower back arches just clear of it.
      ...(flat
        ? [
            { site: "upperBack", at: [0, 0.45, -0.38], normal: back, plant: true } satisfies Surface,
            { site: "lowerBack", at: [0, 0.475, -0.16], normal: back } satisfies Surface,
          ]
        : [{ site: "seat", at: [0, 0.47, 0], normal: [0, 1, 0], plant: true } satisfies Surface, { site: "upperBack", at: sub([0, 0.46, -0.02], mul(back, 0.01)), normal: back, plant: true } satisfies Surface]),
      ...(o.smith !== undefined ? [{ site: "chest", at: [0, 0, o.smith], normal: [0, 0, 1] } satisfies Surface] : []),
      ...floor.map((s) => ({ ...s, plant: true })),
    ],
    lever: { pivot: [0, 0, 0], hands: o.top, track: mul(path, 1 / length), follow: true, pads: [], to: "hands" },
    goals: [{ kind: "limits" }],
    range: [0, length],
    cues: ["Lower", "Press"],
    effort: "second",
    tempo: [2, 0.2, 1.1, 0.4],
    parts: o.parts,
  };
};
const flatBench: Part = { kind: "bench", at: [0, 0.46, 0.08], incline: 0, length: 0.95 };
const inclineBench: Part = { kind: "bench", at: [0, 0.46, -0.02], incline: 35, length: 0.85 };
const dumbbells: Part[] = [
  { kind: "dumbbell", to: "handL" },
  { kind: "dumbbell", to: "handR" },
];
const WIDE: V3 = [0.8, -1, 0.4];
const TUCKED: V3 = [0.35, -1, 0.8];

/** Devices the catalog uses, by name. */
export const DEVICES = {
  legExtension: {
    name: "Leg extension",
    muscles: ["quads"],
    posture: SEATED,
    surfaces: [seat, backPad],
    grips,
    lever: kneeLever(["shinL", "shinR"]),
    // To 92°, from 94 (authored, F1/F2): about the ISB knee the same lever
    // angle reads 2.3° straighter, and the last 2° pressed the knee into its
    // extension limit (the foot fell 5.8 mm short of the pad on a 1.95 m body).
    range: [14, 92],
    cues: ["Extend", "Lower"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: frame,
  },
  // The whole machine stands 4 cm higher than the leg extension (authored,
  // F1/F2): with the ISB knee the pivot sits 8.5 mm lower and the shin is
  // 2.75 cm longer, so a 1.95 m body's feet scraped the floor as the shins
  // swept under the seat (ankle 85 mm up, from 122 mm). 4 cm restores that.
  seatedLegCurl: liftDevice(4e-2, {
    name: "Seated leg curl",
    muscles: ["hamstrings", "calves"],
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
  }),
  lyingLegCurl: {
    name: "Lying leg curl",
    muscles: ["hamstrings", "calves"],
    posture: PRONE,
    // Thigh pads adjust to put each body's knee on the lever's axis (authored,
    // F1/F2; were fixed at 0.728). With the ISB knee deeper in the thigh no
    // fixed height suits every body: at 0.728–0.731 the 1.55 m body's knee
    // sits 4–10 mm off the axis, and from 0.734 up the pads over-constrain the
    // thighs, and the reference and 1.95 m bodies slide 4–9 cm sideways in the
    // deep curl. Adjusted, they settle 3 mm below to 8 mm above this height on
    // the test bodies; the drawn station's hip pad does not follow.
    surfaces: [
      { site: "thighL", at: [0.095, 0.735, -0.339], normal: [0, 0.992, -0.123], adjust: true },
      { site: "thighR", at: [-0.095, 0.735, -0.339], normal: [0, 0.992, -0.123], adjust: true },
      { site: "chest", at: [0, 0.77, 0.389], normal: [0, 0.995, -0.105] },
    ],
    grips: [
      [0.22, 0.74, 0.74],
      [-0.22, 0.74, 0.74],
    ],
    // The arm turns up from behind the knees; the roller rests on the backs of the ankles.
    lever: { pivot: [0.32, 0.7979, -0.4306], axis: [1, 0, 0], zero: [0, 0, -1], pads: ["calfL", "calfR"], align: ["knee"], toes: [0, -1, 0], to: "feet", width: 0.42 },
    range: [21, 128],
    cues: ["Curl", "Lower"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [{ kind: "station", type: "legCurl" }],
  },
  adductor: {
    name: "Hip adductor",
    muscles: ["adductors"],
    posture: { ...HIP_SEAT, feet: [
      [0.36, 0.15, 0.4],
      [-0.36, 0.15, 0.4],
    ] },
    surfaces: hipSurfaces,
    grips,
    lever: hipLever(["kneeInnerL", "kneeInnerR"]),
    // From [20, −9], 1° narrower throughout (authored, F1/F2): measured to the
    // ISB knee centre, the thighs read 1° wider at every lever angle.
    range: [19, -10],
    cues: ["Squeeze in", "Return"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: hipFrame(-0.07),
  },
  abductor: {
    name: "Hip abductor",
    muscles: ["abductors", "glutes"],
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
    muscles: ["chest", "triceps", "shoulders"],
    posture: PRESS_SEAT,
    surfaces: pressSurfaces(12, [0, 0.877, -0.196]),
    shoulders: 0.075,
    // The arms hang from an axle overhead and swing the handles forwards and up.
    // Handles start 6 cm in front of the seat back's plane (re-tuned, authored,
    // from 2.1 cm for the ISB elbow): fitted arms then start inside the shoulder's range.
    lever: { pivot: [0.42, 1.9, -0.08], hands: [0.3, 0.913, 0.06], pads: [], to: "hands" },
    range: [6, 45],
    cues: ["Press", "Return"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [{ kind: "seat", at: [0, pressSeatAt, 0], back: 12 }, { kind: "stack", at: [-0.62, 0, -0.35] }],
  },
  shoulderPress: {
    name: "Shoulder press",
    muscles: ["shoulders", "triceps", "traps"],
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
  cableRow: {
    name: "Seated cable row",
    muscles: ["upper back", "lats", "biceps", "rear delts"],
    posture: {
      pelvis: [0, 0.45, 0],
      torso: [18, 0, 0],
      head: -9,
      hands: pair([0.07, 0.852, 0.704]),
      feet: pair([0.12, 0.3, 0.64]),
      kneePole: pair([0, 1, 0]),
      elbowPole: pair([0.3, -0.07, -1.07]),
    },
    finish: { torso: [-6, 0, 0], head: 3, elbowPole: pair([0.3, -0.5, -0.95]) },
    surfaces: ROW_BENCH,
    goals: [{ kind: "reach" }],
    // The handle comes in from straight arms to the stomach, the hands drifting apart on the V-grip.
    lever: { pivot: [0, 0.38, 1.05], hands: [0.07, 0.852, 0.704], track: norm([0.05, -0.169, -0.588]), follow: true, pads: [], to: "hands" },
    range: [-0.15, Math.hypot(0.05, 0.169, 0.588)],
    cues: ["Pull", "Release"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: [
      { kind: "station", type: "rowBench" },
      { kind: "cable", from: [0, 0.38, 1.05], to: "hands", handle: "single", tower: true },
    ],
  },
  machineRow: {
    name: "Seated row machine",
    muscles: ["upper back", "lats", "biceps", "rear delts"],
    posture: {
      pelvis: [0, 0.53, 0],
      torso: [6, 0, 0],
      head: -3,
      hands: pair([0.2, 0.95, 0.6]),
      feet: pair([0.14, 0.08, 0.47]),
      elbowPole: pair([0.3, -0.3, -1.04]),
    },
    finish: { torso: [2, 0, 0], head: -1 },
    surfaces: [
      { site: "seat", at: [0, 0.43, 0], normal: [0, 1, 0], adjust: true },
      // The chest pad comes back to meet the chest, which stays on it.
      { site: "chest", at: [0, 0.9, 0.2], normal: [0, 0, -1], adjust: true, pad: [0.36, 0.36, 0.08] },
      ...floor,
    ],
    shoulders: 0.03,
    // The handles top two arms that turn back about an axle at the floor in front.
    lever: { pivot: [0.3, 0.03, 0.75], hands: [0.2, 0.968, 0.771], pads: [], to: "hands" },
    range: [0, 41],
    cues: ["Pull", "Release"],
    tempo: [1.1, 0.5, 2, 0.3],
    parts: [{ kind: "seat", at: [0, 0.43, 0] }, { kind: "stack", at: [-0.62, 0, 0.6] }],
  },
  inclinePress: {
    name: "Incline press machine",
    muscles: ["chest", "triceps", "shoulders"],
    posture: { ...PRESS_SEAT, torso: [-30, 0, 0], head: 9, hands: pair([0.3, 0.92, -0.0654]), elbowPole: pair([0.8, -0.85, -0.67]) },
    surfaces: pressSurfaces(30, [0, 0.799, -0.294]),
    shoulders: 0.03,
    // The arms hang from an axle above and behind, swinging the handles up and forwards.
    // Handles 4 cm further out along the back's normal (authored, F1/F2; were
    // [0.3, 0.9, −0.098]), as the chest press: with the ISB elbow, fitted
    // bodies started up to 11.9° past the shoulder's extension limit.
    lever: { pivot: [0.42, 1.55, -0.3], hands: [0.3, 0.92, -0.0634], pads: [], to: "hands" },
    range: [0, 70],
    cues: ["Press", "Return"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [{ kind: "seat", at: [0, pressSeatAt, 0], back: 30 }, { kind: "stack", at: [-0.62, 0, -0.35] }],
  },
  legPress: {
    name: "Leg press",
    muscles: ["quads", "glutes", "adductors"],
    posture: {
      pelvis: [0, 0.5, 0],
      torso: [-48, 0, 0],
      head: 30,
      hands: pair([0.27, 0.52, 0.14]),
      // High on the plate, so the ankles bend no further than they can.
      // Seeded 4 cm lower (authored, F1/F2; was [0.15, 0.955, 0.382]): from
      // the old seed the fit settled the reference body's feet narrow and 7 cm
      // high with the seat 4.3 mm off; from this one every test body fits
      // within 1 mm and the bottom knee is back to 92° (93° before).
      feet: pair([0.15, 0.92, 0.36]),
      kneePole: pair([0.3, 1, 0.1]),
      toes: pair([0, 0.743, -0.669]),
    },
    grips: [
      [0.27, 0.52, 0.14],
      [-0.27, 0.52, 0.14],
    ],
    surfaces: [
      { site: "seat", at: [0, 0.426, 0], normal: [0, 1, 0] },
      { site: "lowerBack", at: [0, 0.536, -0.182], normal: legPressBack },
      { site: "upperBack", at: [0, 0.665, -0.363], normal: legPressBack },
      ...(["soleL", "soleR"] as const).map((site): Surface => ({ site, at: [0, 1.03, 0.4], normal: mul(sled, -1), adjust: true, ride: true })),
    ],
    lever: { pivot: [0, 0, 0], track: sled, pads: [], to: "feet" },
    range: [0, 0.6],
    goals: [{ kind: "limits" }],
    cues: ["Press", "Lower"],
    tempo: [1.1, 0.3, 2, 0.3],
    parts: [{ kind: "seat", at: [0, 0.4, 0], back: 48, handles: true }, { kind: "sled", to: "feet", angle: SLED, offset: [0, 0.1, 0.05] }],
  },
  pushdown: station({
    name: "Triceps pushdown",
    muscles: ["triceps"],
    posture: { ...STANDING, torso: [8, 0, 0], elbowPole: pair([0.07, -0.75, -0.65]) },
    // The forearm turns down about the elbow, held at the side.
    lever: { pivot: [0.22, 1.1593, 0.0602], hands: [0.22, 1.214, 0.3715], align: ["elbow"], follow: true, pads: [], to: "hands" },
    range: [0, -92],
    cues: ["Push down", "Return"],
    cable: [0, 2.05, 0.42],
    handle: "bar",
  }),
  cableCurl: station({
    name: "Cable curl",
    muscles: ["biceps", "forearms"],
    posture: { ...STANDING, elbowPole: pair([0.1, -1, -0.3]) },
    lever: { pivot: [0.22, 1.1709, 0.058], hands: [0.22, 0.8619, 0.1235], align: ["elbow"], follow: true, pads: [], to: "hands" },
    range: [0, 119],
    cues: ["Curl", "Lower"],
    cable: [0, 0.1, 0.6],
    handle: "bar",
  }),
  straightArmPulldown: station({
    name: "Straight-arm pulldown",
    muscles: ["lats", "triceps"],
    posture: { ...STANDING, torso: [22, 0, 0], elbowPole: pair([0.4, 0.65, -0.8]) },
    // Leaning onto the cable, which holds the weight a little ahead of the feet.
    goals: [{ kind: "balance", slack: 0.08 }, { kind: "limits" }],
    // Nearly straight arms swing down about the shoulders, from ahead to beside the thighs.
    lever: { pivot: [0.26, 1.403, 0.176], hands: [0.26, 1.463, 0.752], follow: true, pads: [], to: "hands" },
    range: [0, -94],
    cues: ["Pull down", "Return"],
    cable: [0, 2.1, 0.8],
    handle: "bar",
  }),
  facePull: station({
    name: "Face pull",
    muscles: ["rear delts", "upper back", "traps"],
    posture: { ...STANDING, pelvis: [0, 0.967, -0.04], torso: [-3, 0, 0], head: 1.5, feet: pair([0.15, 0.08, -0.04]), elbowPole: pair([1, 0.2, -0.2]) },
    // The rope comes in to the face, its ends parting either side of it, the elbows out at shoulder height.
    lever: { pivot: [0, 1.75, 0.95], hands: [0.05, 1.557, 0.483], track: norm([0.22, 0.061, -0.527]), follow: true, pads: [], to: "hands" },
    range: [-0.05, Math.hypot(0.22, 0.061, 0.527)],
    cues: ["Pull to face", "Release"],
    cable: [0, 1.75, 0.95],
    handle: "rope",
  }),
  preacherCurl: armPad({
    name: "Preacher curl",
    muscles: ["biceps", "forearms"],
    posture: { ...ARM_SEAT, torso: [12, 0, 0], hands: pair([0.26, 0.53, 0.45]), elbowPole: pair([0.3, -1, -0.3]) },
    wide: true,
    range: [0, 110],
    cues: ["Curl", "Lower"],
    parts: [{ kind: "barbell", style: "ez", length: 1.3 }],
  }),
  machineCurl: armPad({
    name: "Biceps curl machine",
    muscles: ["biceps", "forearms"],
    posture: { ...ARM_SEAT, hands: pair([0.19, 0.66, 0.55]), elbowPole: pair([0, -1, -0.3]) },
    // 87° of lever, from 95 (authored, F1/F2): with the ISB elbow the forearm
    // to the grip is 16 mm longer, so the top of the arc took the wrist into
    // the chest and the trunk clearance swung the elbow 47 mm off the axis.
    // 87° keeps the old drift (16 mm; 19 mm before) and ends at 116°.
    range: [0, 87],
    cues: ["Curl", "Lower"],
    parts: (["handL", "handR"] as const).map((to, i): Part => ({ kind: "lever", pivot: [i ? -0.3 : 0.3, 0.773, 0.272], to, end: "handle" })),
  }),
  tricepsMachine: armPad({
    name: "Triceps extension machine",
    muscles: ["triceps"],
    posture: { ...ARM_SEAT, hands: pair([0.19, 1.09, 0.39]), elbowPole: pair([0, -1, 0]) },
    range: [0, -100],
    cues: ["Extend", "Return"],
    parts: (["handL", "handR"] as const).map((to, i): Part => ({ kind: "lever", pivot: [i ? -0.3 : 0.3, 0.797, 0.325], to, end: "handle" })),
  }),
  // The pec deck: on the press seat, back against its pad, each handle on an
  // arm turning about an upright axis over the shoulder, swept from wide open
  // until the hands meet in front of the chest.
  pecDeck: {
    name: "Pec deck",
    muscles: ["chest", "shoulders"],
    posture: { ...PRESS_SEAT, hands: pair([0.75, 0.93, -0.012]), elbowPole: pair([0.6, -0.4, -0.6]) },
    surfaces: pressSurfaces(12, [0, 0.877, -0.196]),
    lever: { pivot: [0.19, 0.93, -0.11], axis: [0, -1, 0], hands: [0.75, 0.93, -0.012], follow: true, pads: [], to: "hands" },
    goals: [{ kind: "limits" }],
    range: [0, 70],
    cues: ["Squeeze", "Open"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [
      { kind: "seat", at: [0, pressSeatAt, 0], back: 12 },
      ...(["handL", "handR"] as const).map((to, i): Part => ({ kind: "lever", pivot: [i ? -0.19 : 0.19, 1.62, -0.11], to, end: "handle" })),
      { kind: "stack", at: [0, 0, -0.62] },
    ],
  },
  reverseFly: reverseFly(),
  hackSquat: hackSquat(),
  tbarRow: tbarRow(),
  // The seated dip: back on the pad, the handles beside the lower chest pushed
  // down and slightly forwards until the arms straighten by the hips.
  dipMachine: {
    name: "Triceps dip machine",
    muscles: ["triceps", "chest", "shoulders"],
    // Handles start 3 cm lower and 7 cm further forward (authored, F1/F2; were
    // [0.27, 0.74, −0.04]): with the ISB elbow the forearm reaches further to
    // the grip, the old top was out of reach with the back on the pad, and
    // fitted bodies reclined to −38° and slid up to 14 cm sideways mid-return.
    // Here every test body stays on the pad and symmetric (plateau 0.05–0.08).
    posture: { ...PRESS_SEAT, hands: pair([0.27, 0.71, 0.03]), elbowPole: pair([0.15, -0.21, -0.98]) },
    surfaces: pressSurfaces(12, [0, 0.877, -0.196]),
    lever: { pivot: [0.4, 0.95, -0.4], hands: [0.27, 0.71, 0.03], track: norm([-0.02, -0.29, 0.098]), follow: true, pads: [], to: "hands" },
    goals: [{ kind: "limits" }],
    range: [0, 0.31],
    cues: ["Push down", "Return"],
    tempo: [1.1, 0.4, 1.8, 0.3],
    parts: [
      { kind: "seat", at: [0, pressSeatAt, 0], back: 12 },
      ...(["handL", "handR"] as const).map((to, i): Part => ({ kind: "lever", pivot: [i ? -0.4 : 0.4, 0.95, -0.4], to, end: "handle" })),
      { kind: "stack", at: [-0.62, 0, -0.35] },
    ],
  },
  // Seated, the chest on the pad and the hands on its handles by the
  // shoulders. The arms turn about an axis beside the hips, so the pad stays
  // on the chest as the trunk folds forward and the back curls; the hips and
  // feet hold still.
  absMachine: {
    name: "Ab crunch machine",
    muscles: ["abs", "obliques"],
    posture: { ...PRESS_SEAT, torso: [-6, 0, 0], spine: -2, head: 10, hands: pair([0.2, 1, 0.18]), elbowPole: pair([1, -0.3, 0.3]), toes: pair(norm([0.08, 0, 1])) },
    surfaces: [{ site: "seat", at: [0, pressSeatAt, 0], normal: [0, 1, 0], adjust: true, plant: true }, ...floor.map((s) => ({ ...s, plant: true }))],
    lever: { pivot: [0.3, 0.62, 0.02], axis: [1, 0, 0], zero: norm([0, 1, 0.3]), pads: ["chest"], slide: true, hands: [0.2, 1, 0.18], to: "chest" },
    goals: [{ kind: "limits" }],
    finish: { torso: [25, 0, 0], spine: 30 },
    range: [0, 40],
    cues: ["Crunch", "Return"],
    tempo: [1.1, 0.4, 2, 0.3],
    parts: [
      { kind: "seat", at: [0, pressSeatAt, 0] },
      { kind: "pad", to: "chest", size: [0.44, 0.08, 0.1], offset: [0, 0.05, 0.05] },
      { kind: "stack", at: [-0.62, 0, -0.35] },
    ],
  },
  // Kneeling on a pad the stack pushes up, the hands on the bars. The pad is
  // set so the arms start straight, then carries the shins down as the elbows
  // bend; the body keeps its shape and leans in a little.
  assistDip: {
    name: "Assisted dip machine",
    muscles: ["triceps", "chest", "shoulders"],
    posture: {
      pelvis: [0, 1.407, -0.124],
      torso: [12, 0, 0],
      head: -10,
      hands: pair([0.27, 1.3, 0]),
      elbowPole: pair([0.2, 0.208, -0.978]),
      feet: pair([0.1, 0.927, -0.544]),
      kneePole: pair([0, 0, 1]),
    },
    grips: pair([0.27, 1.3, 0]),
    shoulders: 0.57,
    surfaces: (["shinL", "shinR"] as const).map((site): Surface => ({ site, at: [0, 0.887, -0.456], normal: [0, 1, 0], adjust: true, ride: true })),
    lever: { pivot: [0, 0, 0], track: [0, -1, 0], pads: [], to: "knees" },
    goals: [{ kind: "limits" }, { kind: "reach" }],
    finish: { torso: [26, 0, 0] },
    range: [0, 0.2],
    cues: ["Lower", "Push"],
    effort: "second",
    tempo: [1.8, 0.2, 1.1, 0.4],
    parts: [
      { kind: "dipBars", height: 1.3 },
      { kind: "pad", to: "knees", size: [0.42, 0.06, 0.3], offset: [0, -0.07, 0] },
      { kind: "stack", at: [-0.6, 0, -0.5] },
    ],
  },
  // Seated, the chest on the pad and the hands on the yoke's handles, the
  // yoke turning about an upright axis through the trunk. The chest turns 40°
  // over the hips while the hips, knees and feet hold still.
  rotary: {
    name: "Rotary torso machine",
    muscles: ["obliques", "abs"],
    posture: { ...PRESS_SEAT, torso: [0, 0, 0], hands: pair([0.17, 1, 0.32]), elbowPole: pair([0.6, -0.8, 0]), toes: pair(norm([0.08, 0, 1])) },
    surfaces: [{ site: "seat", at: [0, pressSeatAt, 0], normal: [0, 1, 0], adjust: true, plant: true }, ...floor.map((s) => ({ ...s, plant: true }))],
    lever: { pivot: [0, 0.9, 0], axis: [0, 1, 0], zero: [0, 0, 1], pads: ["chest"], slide: true, hands: [0.17, 1, 0.32], yoke: true, to: "chest" },
    goals: [{ kind: "limits" }],
    finish: { torso: [0, 40, 0], twist: 40 },
    range: [0, 40],
    cues: ["Rotate", "Return"],
    tempo: [1.1, 0.4, 1.8, 0.3],
    parts: [
      { kind: "seat", at: [0, pressSeatAt, 0] },
      { kind: "pad", to: "chest", size: [0.4, 0.08, 0.1], offset: [0, 0, 0.06] },
      { kind: "station", type: "rotary" },
    ],
  },
  calfRaise: calfRaise(),
  seatedCalf: seatedCalf(),
  benchPress: benchPress({
    name: "Bench press",
    top: [0.4, 1.25, -0.44],
    // Bottom 2 cm shorter along the path (authored, re-tuned for the ISB
    // elbow centre, F1/F2): the deeper elbow took the shoulder to its −60°
    // extension limit and rolled the upper back 8.6 mm off the pad.
    bottom: [0.4, 0.6998, -0.3628],
    elbow: WIDE,
    parts: [flatBench, { kind: "rack", height: 1.08, width: 1.15, z: -0.62 }, { kind: "barbell", style: "straight" }],
  }),
  closeBench: benchPress({
    name: "Close-grip bench press",
    top: [0.2, 1.25, -0.42],
    bottom: [0.2, 0.69, -0.25],
    elbow: TUCKED,
    tucked: true,
    parts: [flatBench, { kind: "rack", height: 1.08, width: 1.15, z: -0.62 }, { kind: "barbell", style: "straight" }],
  }),
  dumbbellBench: benchPress({ name: "Dumbbell bench press", top: [0.2, 1.25, -0.44], bottom: [0.3, 0.66, -0.3], elbow: TUCKED, tucked: true, parts: [flatBench, ...dumbbells] }),
  inclineBench: benchPress({
    name: "Incline bench press",
    incline: 35,
    top: [0.38, 1.35, -0.06],
    // Bottom 2 cm shorter along the path (authored, F1/F2), as the flat bench.
    bottom: [0.38, 0.8786, -0.2428],
    elbow: [0.8, -1, 0],
    parts: [inclineBench, { kind: "rack", height: 1.5, width: 1.15, z: -0.6 }, { kind: "barbell", style: "straight" }],
  }),
  dumbbellIncline: benchPress({
    name: "Incline dumbbell press",
    incline: 35,
    top: [0.2, 1.35, -0.06],
    bottom: [0.3, 0.86, -0.22],
    elbow: [0.35, -1, 0.1],
    tucked: true,
    parts: [inclineBench, ...dumbbells],
  }),
  smithBench: benchPress({
    name: "Smith machine bench press",
    top: [0.4, 1.25, -0.43],
    // Bottom 3 cm higher on the rails (authored, F1/F2), as the flat bench;
    // passes from 2.5 to 3.5 cm, so the middle.
    bottom: [0.4, 0.72, -0.43],
    elbow: WIDE,
    smith: -0.38,
    parts: [flatBench, { kind: "smith", z: -0.43 }, { kind: "barbell", style: "straight", length: 1.9 }],
  }),
  smithClose: benchPress({
    name: "Smith machine close-grip bench press",
    top: [0.2, 1.25, -0.33],
    bottom: [0.2, 0.71, -0.33],
    elbow: TUCKED,
    tucked: true,
    smith: -0.38,
    parts: [flatBench, { kind: "smith", z: -0.33 }, { kind: "barbell", style: "straight", length: 1.9 }],
  }),
} satisfies Record<string, Device>;

export type DeviceName = keyof typeof DEVICES;
