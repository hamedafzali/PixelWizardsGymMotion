import type { Motion, Pose, V3 } from "./types.js";
import { defaultElbowPole, defaultKneePole, frameOf, naturalSpine, solve } from "./rig.js";
import { comb, lerp, mix, norm, sub } from "./vec.js";
import { easePhase, phasesOf, restOf, withTempo, type ResolvedPhase } from "./phases.js";

// Plays a Motion over time, phase by phase (see phases.ts). Keys are already
// spaced along an eased path, so time maps linearly onto them; a spline
// through the keys keeps the velocity continuous, so joints glide through
// each key instead of turning a corner.

export interface Frame {
  pose: Pose;
  /** Coaching label for the current phase. */
  cue: string;
  /** True while the target muscles do the work: the phase's effort is above 0. */
  working: boolean;
  /** 0 → 1 progress through the current phase. */
  phase: number;
  /** Index into the motion's phases. */
  phaseIndex: number;
  /** The current phase's name ("go", "hold", "return", "rest" for old-style motions). */
  phaseName: string;
  /** The current phase's effort, 0 → 1. */
  effort: number;
  /** Effort swelling and easing through the phase, 0 → 1: drives the highlight glow and muscle flex. */
  pulse: number;
  /** Completed reps (or laps) before this frame. */
  rep: number;
  /**
   * 0 → 1: how far the load is lifted. 0 where the weight rests (the start of
   * the working half), 1 at the far end. Drives weight stacks; 0 for loops.
   */
  load: number;
  /** Metres walked forwards over the floor so far: the motion's `travel` per cycle. 0 for a motion on the spot. */
  travelled: number;
}

type Pair = [V3, V3];
const lerpPair = (a: Pair, b: Pair, t: number): Pair => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const elbowPoles = (p: Pose): Pair => p.elbowPole ?? [defaultElbowPole(frameOf(p.torso), 0), defaultElbowPole(frameOf(p.torso), 1)];
const kneePoles = (p: Pose): Pair => p.kneePole ?? [defaultKneePole(frameOf(p.torso), 0), defaultKneePole(frameOf(p.torso), 1)];

/**
 * What the rig picks for a key that leaves its toes unset, so a key that sets
 * them blends smoothly with one that doesn't instead of snapping.
 */
const chosenToes = new WeakMap<Pose, Pair>();
function toesOf(p: Pose): Pair {
  if (p.toes) return p.toes;
  let t = chosenToes.get(p);
  if (!t) {
    const sk = solve(p);
    t = [norm(sub(sk.toe[0], sk.ankle[0])), norm(sub(sk.toe[1], sk.ankle[1]))];
    chosenToes.set(p, t);
  }
  return t;
}

/**
 * A key's spine as a bend on top of the one its legs ask for. Blending these
 * and adding them back to what the blended legs ask for keeps a set spine
 * from snapping to the automatic one at its neighbours, and leaves the
 * automatic one free to follow the legs between keys.
 */
const chosenSpine = new WeakMap<Pose, number>();
function extraSpine(p: Pose): number {
  if (p.spine === undefined) return 0;
  let n = chosenSpine.get(p);
  if (n === undefined) chosenSpine.set(p, (n = naturalSpine(p)));
  return p.spine - n;
}
function blendSpine(blended: Pose, ps: Pose[], ws: number[]): number | undefined {
  if (ps.every((p) => p.spine === undefined)) return undefined;
  if (ps.every((p) => p.spine !== undefined)) return ps.reduce((acc, p, i) => acc + p.spine! * ws[i], 0);
  return naturalSpine(blended) + ps.reduce((acc, p, i) => acc + extraSpine(p) * ws[i], 0);
}

/** Blends two poses. Missing poles take their defaults, missing toes what the rig picks. */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const pose: Pose = {
    pelvis: mix(a.pelvis, b.pelvis, t),
    torso: mix(a.torso, b.torso, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    ...((a.twist || b.twist) && { twist: lerp(a.twist ?? 0, b.twist ?? 0, t) }),
    shrug: lerp(a.shrug ?? 0, b.shrug ?? 0, t),
    hands: lerpPair(a.hands, b.hands, t),
    feet: lerpPair(a.feet, b.feet, t),
    elbowPole: a.elbowPole || b.elbowPole ? lerpPair(elbowPoles(a), elbowPoles(b), t) : undefined,
    kneePole: a.kneePole || b.kneePole ? lerpPair(kneePoles(a), kneePoles(b), t) : undefined,
    toes: a.toes || b.toes ? lerpPair(toesOf(a), toesOf(b), t) : undefined,
  };
  return { ...pose, spine: blendSpine(pose, [a, b], [1 - t, t]) };
}

/** Weighted sum of poses but for the spine (see blendSpine); the weights sum to 1. */
function blendPoses(ps: Pose[], ws: number[]): Pose {
  const v = (f: (p: Pose) => V3) => comb(...ps.map((p, i): [V3, number] => [f(p), ws[i]]));
  const s = (f: (p: Pose) => number) => ps.reduce((acc, p, i) => acc + f(p) * ws[i], 0);
  const pr = (f: (p: Pose) => Pair): Pair => [v((p) => f(p)[0]), v((p) => f(p)[1])];
  return {
    pelvis: v((p) => p.pelvis),
    torso: v((p) => p.torso),
    head: s((p) => p.head ?? 0),
    ...(ps.some((p) => p.twist) && { twist: s((p) => p.twist ?? 0) }),
    shrug: s((p) => p.shrug ?? 0),
    hands: pr((p) => p.hands),
    feet: pr((p) => p.feet),
    elbowPole: ps.some((p) => p.elbowPole) ? pr(elbowPoles) : undefined,
    kneePole: ps.some((p) => p.kneePole) ? pr(kneePoles) : undefined,
    toes: ps.some((p) => p.toes) ? pr(toesOf) : undefined,
  };
}

/**
 * Cardinal-spline weights for the four keys around a segment. Tension below
 * Catmull-Rom's 0.5 keeps unevenly spaced keys from overshooting; keys
 * sampled evenly off a curve take 0.5, which keeps their pace.
 */
const TENSION = 0.4;
function splineWeights(t: number, tension = TENSION): number[] {
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return [-tension * h10, h00 - tension * h11, h01 + tension * h10, tension * h11];
}

/** Pose at position u ∈ [0, 1] along the keys (cyclic for loops). */
function along(keys: Pose[], u: number, cyclic: boolean, tension?: number): Pose {
  const n = keys.length;
  if (n === 1) return keys[0];
  const x = cyclic ? (((u % 1) + 1) % 1) * n : Math.min(1, Math.max(0, u)) * (n - 1);
  const i = Math.min(Math.floor(x), cyclic ? n - 1 : n - 2);
  const t = x - i;
  if (t <= 0) return keys[i];
  // Past either end of a rep the path is mirrored, so it arrives at the
  // turnaround with zero velocity and the hold that follows is seamless.
  const at = (j: number) => keys[cyclic ? ((j % n) + n) % n : j < 0 ? Math.min(1, n - 1) : j >= n ? Math.max(0, n - 2) : j];
  const ps = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const ws = splineWeights(t, tension);
  const blended = blendPoses(ps, ws);
  const pose: Pose = {
    ...blended,
    // Hips that stay put from one key to the next stay put between them too, rather than bowing up past standing.
    pelvis: planted(ps.map((p): Pair => [p.pelvis, p.pelvis]), ws)[0],
    hands: planted(ps.map((p) => p.hands), ws),
    feet: planted(ps.map((p) => p.feet), ws),
    toes: blended.toes && planted(ps.map(toesOf), ws),
  };
  return { ...pose, spine: blendSpine(pose, ps, ws) };
}

/**
 * Hands, feet and toes through the spline, treating a contact that stays on the same
 * spot across two keys as planted: it holds there exactly (the spline would
 * otherwise bow it through the floor or off the handle under the pull of the
 * keys either side) and it arrives and leaves at rest, as a real foot or hand
 * does when it is set down and picked up.
 */
function planted(qs: Pair[], ws: number[]): Pair {
  const same = (a: V3, b: V3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
  return [0, 1].map((s) => {
    const [a, b, c, d] = qs.map((q) => q[s]);
    if (same(b, c)) return b;
    // A neighbour standing on its key's spot zeroes the key's tangent.
    const pts: V3[] = [same(a, b) ? c : a, b, c, same(c, d) ? b : d];
    return comb(...pts.map((p, k): [V3, number] => [p, ws[k]]));
  }) as Pair;
}

/** A motion with a tempo override applied (old-style timing). */
const timed = (m: Motion, tempo?: Motion["tempo"]) => (tempo ? withTempo(m, tempo) : m);

/** Length of one cycle in seconds. */
export function cycleLength(m: Motion, tempo?: Motion["tempo"]): number {
  return phasesOf(timed(m, tempo)).reduce((s, p) => s + p.time, 0);
}

/**
 * Breathing and a little postural sway, layered over a pose so the body is
 * never frozen, even in a hold. Breath follows the rep: in on the easy half,
 * out on the effort. `breath` is 0 (empty) → 1 (full).
 */
function alive(pose: Pose, time: number, breath: number): Pose {
  const sway = Math.sin(time * 1.3) * 0.6 + Math.sin(time * 0.53 + 1) * 0.4;
  return {
    ...pose,
    // The chest lifts and the spine extends a touch on the inhale.
    shrug: (pose.shrug ?? 0) + 0.006 * breath,
    torso: [pose.torso[0] - 0.8 * breath, pose.torso[1] + 0.4 * sway, pose.torso[2]],
    spine: pose.spine === undefined ? undefined : pose.spine - 0.8 * breath,
    head: (pose.head ?? 0) + 1.2 * sway - 1.5 * breath,
  };
}

export interface SampleOptions {
  /** Layer breathing and sway over the keys (default true). */
  alive?: boolean;
}

/**
 * Time in the cycle where the body is furthest along the path from where it
 * starts — the working end of a rep, a good still frame. 0 for loops.
 */
export function peakTime(m: Motion, tempo?: Motion["tempo"]): number {
  if (m.kind === "loop") return 0;
  const phases = phasesOf(timed(m, tempo));
  const u0 = phases[0].from;
  let best = 0;
  let at = 0;
  for (const p of phases)
    if (Math.abs(p.to - u0) > best + 1e-9) {
      best = Math.abs(p.to - u0);
      at = p.start + p.time;
    }
  return at;
}

/** Each ease's own slope at its start and end, in path per phase. */
const EASE_SLOPES = { linear: [1, 1], smooth: [0, 0], explosive: [2.2, 0] } as const;

/**
 * Where one phase hands over to the next, both must move at the same speed,
 * or every joint jolts there. Phases going the same way along the path meet
 * at the mean of their own speeds; a turnaround or a hold meets at rest,
 * except at either end of a rep's path, where the spline already brings the
 * body to rest and the phases keep their eases. Phases with keys of their own
 * run on their own path and keep their eases too.
 * Returns each phase's slopes at its start and end, in path per phase.
 */
function handover(phases: ResolvedPhase[], loop: boolean): [number, number][] {
  const slopes = phases.map((p): [number, number] => [...EASE_SLOPES[p.ease]]);
  const moving = (p: ResolvedPhase) => !p.hold && p.time > 0 && p.to !== p.from;
  phases.forEach((a, i) => {
    const b = phases[(i + 1) % phases.length];
    if (a.keys || b.keys || a.time <= 0 || b.time <= 0) return;
    if (!loop && (a.to <= 1e-9 || a.to >= 1 - 1e-9)) return;
    // Speeds along the path, per second.
    const span = (p: ResolvedPhase) => (p.to - p.from) / p.time;
    let v = 0;
    if (moving(a) && moving(b)) {
      const va = slopes[i][1] * span(a);
      const vb = EASE_SLOPES[b.ease][0] * span(b);
      if (Math.sign(span(a)) === Math.sign(span(b))) v = (va + vb) / 2;
    }
    const limit = (x: number) => Math.min(3, Math.max(0, x));
    if (moving(a)) slopes[i][1] = limit(v / span(a));
    if (moving(b)) slopes[(i + 1) % phases.length][0] = limit(v / span(b));
  });
  return slopes;
}

/** A phase's ease with its end slopes bent to `[s0, s1]`, keeping its shape between. */
function eased(p: ResolvedPhase, [s0, s1]: [number, number], x: number, loop: boolean): number {
  const [b0, b1] = EASE_SLOPES[p.ease];
  return easePhase(p.ease, loop ? x : stuck(p, x)) + (s0 - b0) * (x * x * x - 2 * x * x + x) + (s1 - b1) * (x * x * x - x * x);
}

/** How much a full-effort phase slows late in its course: the sticking point. */
const STICK = 0.15;

/**
 * Working against a load, the body drives hard out of the start and then
 * grinds where leverage is worst, past the middle. Bends progress so its
 * speed is `1 ± STICK·effort` a quarter and three quarters of the way,
 * leaving both ends, their speeds and the phase's length as they were.
 * Explosive phases blast through.
 */
function stuck(p: ResolvedPhase, x: number): number {
  if (p.effort <= 0 || p.hold || p.ease === "explosive") return x;
  return x + (STICK * p.effort * (1 - Math.cos(2 * Math.PI * x))) / (2 * Math.PI);
}

// Resolving phases is cheap but runs every frame; remember the last motion's.
let cache: { m: Motion; tempo?: Motion["tempo"]; phases: ResolvedPhase[]; breath: number[]; slopes: [number, number][] } | null = null;

function resolved(m: Motion, tempo?: Motion["tempo"]) {
  if (cache?.m === m && cache.tempo === tempo) return cache;
  const phases = phasesOf(timed(m, tempo));
  // Breath level at the start of each phase, carried round the cycle twice
  // so the first phase starts where the last one leaves off.
  const breath: number[] = [];
  let level = 0;
  for (let lap = 0; lap < 2; lap++)
    phases.forEach((p, i) => {
      breath[i] = level;
      if (p.breath === "out") level = 0;
      else if (p.breath === "in") level = 1;
    });
  cache = { m, tempo, phases, breath, slopes: handover(phases, m.kind === "loop") };
  return cache;
}

/** How far a rep's phases may run long or short: no two reps are timed quite alike. */
const VARY = 0.06;
/** A fixed number in [-1, 1] for each rep and phase. */
const jitter = (rep: number, i: number) => {
  const x = Math.sin(rep * 12.9898 + i * 78.233) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
};
let varied: { phases: ResolvedPhase[]; rep: number; out: ResolvedPhase[]; slopes: [number, number][] } | null = null;

/**
 * The phases as rep `rep` plays them. The first rep plays as authored; after
 * it each phase runs up to VARY long or short, the cycle keeping its length
 * so reps still start on the beat, and the handovers matched afresh so the
 * change of pace doesn't jolt. Loops keep a steady cadence: their phases run
 * on into the next lap's, which would have to vary alike.
 */
function repPhases(m: Motion, phases: ResolvedPhase[], slopes: [number, number][], rep: number) {
  if (rep === 0 || m.kind === "loop") return { phases, slopes };
  if (varied?.phases === phases && varied.rep === rep) return { phases: varied.out, slopes: varied.slopes };
  const cycle = phases.reduce((s, p) => s + p.time, 0);
  const times = phases.map((p, i) => p.time * (1 + VARY * jitter(rep, i)));
  const k = cycle / times.reduce((s, x) => s + x, 0);
  let start = 0;
  const out = phases.map((p, i) => {
    const q = { ...p, time: times[i] * k, start };
    start += q.time;
    return q;
  });
  varied = { phases, rep, out, slopes: handover(out, false) };
  return { phases: out, slopes: varied.slopes };
}

export function sample(m: Motion, time: number, tempo?: Motion["tempo"], opts: SampleOptions = {}): Frame {
  const live = opts.alive ?? true;
  const base = resolved(m, tempo);
  const breathAt = base.breath;
  const cycle = base.phases.reduce((s, p) => s + p.time, 0);
  const rep = Math.floor(time / cycle);
  const t = time - rep * cycle;
  const { phases, slopes } = repPhases(m, base.phases, base.slopes, rep);
  // The phase holding t; zero-length phases are passed over.
  let i = phases.length - 1;
  for (let j = 0; j < phases.length; j++)
    if (phases[j].time > 0 && t < phases[j].start + phases[j].time) {
      i = j;
      break;
    }
  const ph = phases[i];
  const phase = ph.time > 0 ? Math.min(1, Math.max(0, (t - ph.start) / ph.time)) : 1;
  const loop = m.kind === "loop";
  const e = eased(ph, slopes[i], phase, loop);
  const u = lerp(ph.from, ph.to, e);
  const pose = ph.keys ? along(ph.keys, e, false) : along(m.keys, u, loop, m.sampled ? 0.5 : undefined);
  // Load: how far the path is from where the weight rests.
  const load = loop ? 0 : Math.min(1, Math.abs(u - restOf(m)));
  const pulse = ph.effort * Math.sin(Math.PI * phase);
  let breath: number;
  if (ph.breath === undefined) breath = 0.5 + 0.5 * Math.sin((time * 2 * Math.PI) / 3.5); // free, about every 3.5 s
  else {
    const from = breathAt[i];
    const target = ph.breath === "out" ? 0 : ph.breath === "in" ? 1 : from;
    breath = lerp(from, target, phase * phase * (3 - 2 * phase));
  }
  return {
    pose: live ? alive(pose, time, breath) : pose,
    cue: ph.cue,
    working: ph.effort > 0,
    phase,
    phaseIndex: i,
    phaseName: ph.name,
    effort: ph.effort,
    pulse,
    rep,
    load,
    travelled: ((m.travel ?? 0) * time) / cycle,
  };
}
