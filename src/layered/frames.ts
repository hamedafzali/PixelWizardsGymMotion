import * as THREE from "three";
import { boneFrames, type BoneFrame } from "../frames.js";
import type { Skeleton } from "../rig.js";
import type { Grips } from "../three/figure.js";
import type { V3 } from "../types.js";
import { add, comb, cross, dot, len, mul, sub } from "../vec.js";
import type { HandHold } from "./exercises.js";

// The layered body's frames for skinning: the 19 of `boneFrames`, then the
// forearms' twist frames (19 left 1/3, 20 right 1/3, 21 left 2/3, 22 right 2/3),
// the upper arms' (23, 24 without the arm's turn; 25, 26 with half of it) and
// the toes' (27, 28).

/** How many frames, or bone columns, a layer's weights refer to. */
export const FRAME_COUNT = 29;

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** 0 → 1, eased at both ends. */
export const ease = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
/** Both sides of the body. */
export const SIDES = [0, 1] as const;
const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1));

/** A layer's bind frames, and what a running movement remembers of the frame before so that nothing flips over or snaps. */
export interface Rest {
  bind: BoneFrame[];
  /** Height of what the feet stand on. */
  floor?: number;
  /** Turns of the forearms (0, 1) and upper arms (2, 3), so they stay on the way round they were. */
  turns?: number[];
  /** The upper arms' turns as last shown. */
  eased?: number[];
  /** The toes' bends as last shown. */
  toes?: number[];
}

/** The most a hand or arm rolls, and a hand slides, from one frame to the next (radians, metres; TUNED at 60 a second). */
const ROLL = 0.11;
const SLIDE = 0.012;
/**
 * The furthest the upper arm turns one way since rest, before it is counted the other way round (radians; the exercises
 * use -1.5 to 3, MEASURED, and this puts the wrap in the middle of what they do not).
 */
const ARM_TOP = 3.9;
/** The same for the forearm. */
const FORE_TOP = 1.4;

/** An angle on the turn a joint can reach: up to `top`, or up to half a radian past either end while a movement carries it there. */
function wind(a: number, top: number, turns: number[] | undefined, k: number): number {
  if (a > top) a -= 2 * Math.PI;
  else if (a < top - 2 * Math.PI) a += 2 * Math.PI;
  if (!turns) return a;
  const was = turns[k];
  if (was !== undefined)
    for (const b of [a - 2 * Math.PI, a + 2 * Math.PI]) if (b < top + 0.5 && b > top - 2 * Math.PI - 0.5 && Math.abs(b - was) < Math.abs(a - was)) a = b;
  return (turns[k] = a);
}

/** A limb's frame turned about its own length (radians, towards x on both sides). */
function roll(f: BoneFrame, a: number): BoneFrame {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { o: f.o, x: comb([f.x, c], [f.z, -s]), y: f.y, z: comb([f.x, s], [f.z, c]) };
}

/** A foot tipped about its x: positive lifts the heel's end of y, lowering the toes. */
function tip(f: BoneFrame, a: number, o: V3 = f.o): BoneFrame {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { o, x: f.x, y: comb([f.y, c], [f.z, -s]), z: comb([f.y, s], [f.z, c]) };
}

/** Frames for a skeleton. `hands`: the layer's own hand frames, when its hands are not where the skeleton's are. Without `rest` they are the rest pose's own. */
export function twistFrames(sk: Skeleton, hands?: readonly BoneFrame[], rest?: Rest): BoneFrame[] {
  const F = boneFrames(sk);
  if (hands) {
    F[7] = hands[0];
    F[8] = hands[1];
  }
  // The upper arm's turn about its own length since the rest pose, taken out at the shoulder and by half.
  for (const i of SIDES) {
    let upper = F[3 + i];
    let a = 0;
    if (rest) {
      const side = i ? 1 : -1;
      const chest = F[0];
      const r = rest.bind[0];
      const r0 = rest.bind[3 + i];
      const withChest = (x: V3) => comb([chest.x, dot(x, r.x)], [chest.y, dot(x, r.y)], [chest.z, dot(x, r.z)]);
      const y0 = withChest(r0.y);
      const z0 = withChest(r0.z);
      const v = cross(y0, upper.y);
      const q = 1 + dot(y0, upper.y);
      const z = comb([z0, q - 1], [cross(v, z0), 1], [v, dot(v, z0) / Math.max(q, 1e-3)]);
      a = side * Math.atan2(dot(cross(z, upper.z), upper.y), dot(z, upper.z));
      a = wind(a, ARM_TOP, rest.turns, 2 + i);
      // A straight arm's elbow can swap the way it faces in a moment: the arm rolls there at a joint's pace.
      if (rest.eased) {
        const was = rest.eased[i];
        if (was !== undefined && Math.abs(a - was) > ROLL) {
          const now = was + Math.sign(a - was) * ROLL;
          upper = F[3 + i] = roll(upper, now - a);
          F[5 + i] = roll(F[5 + i], now - a);
          a = now;
        }
        rest.eased[i] = a;
      }
    }
    F[23 + i] = roll(upper, -a);
    F[25 + i] = roll(upper, -a / 2);
  }
  for (const i of SIDES) {
    const f = F[5 + i];
    const h = F[7 + i];
    // The palm's turn from the inside of the elbow (0, supinated) through the body's midline (-90, thumb up) to pronated (-180).
    const a = wind(Math.atan2(dot(h.z, f.x), dot(h.z, f.z)), FORE_TOP, rest?.turns, i);
    F[19 + i] = roll(f, a / 3);
    F[21 + i] = roll(f, (a * 2) / 3);
  }
  for (const i of SIDES) feet(F, i, sk.body.scale, rest);
  return F;
}

/** The ball of the foot in the foot's frame, its height over the sole, and the toes' length past it (metres on the reference figure; MEASURED on the template). */
export const BALL = { y: 0.145, z: -0.058, sole: 0.076, toes: 0.073 };

/** A standing foot lies flat, and toes bend up where the floor stops them: sets frames 13 + i and 27 + i. */
export function feet(F: BoneFrame[], i: 0 | 1, k: number, rest?: Pick<Rest, "floor" | "toes">): void {
  let f = F[13 + i];
  const floor = rest?.floor ?? 0;
  let a = Math.asin(clamp(-f.y[1], -1, 1));
  if (rest) {
    const w = ease((0.42 - Math.abs(a)) / 0.16) * ease((0.135 * k + floor - f.o[1]) / 0.03);
    if (w > 0 && f.z[1] > 0) {
      F[13 + i] = f = tip(f, -a * w);
      a -= a * w;
    }
  }
  const o = comb([f.o, 1], [f.y, BALL.y * k], [f.z, BALL.z * k]);
  let bend = 0;
  if (rest && a > 0 && f.z[1] > 0) {
    const low = o[1] - (BALL.sole + BALL.z) * k * f.z[1] - floor;
    bend = clamp(a - Math.asin(clamp(low / (BALL.toes * k), 0, 1)), 0, 1.15);
  }
  if (rest?.toes) {
    const was = rest.toes[i];
    if (was !== undefined) bend = clamp(bend, was - ROLL, was + ROLL);
    rest.toes[i] = bend;
  }
  F[27 + i] = tip(f, -bend, o);
}

// ── Hands ──────────────────────────────────────────────────────────────────

/** How far the wrist bends sideways to line the hand up with its handle (radians; AUTHORED, within the wrist's range). */
const TILT = 0.5;
/** How high over the floor a bare hand is put down on it, unless told to turn flat from higher up (metres; TUNED). */
const NEAR = 0.09;
/** Where the grip's centre is over a flat hand's floor and ahead of the wrist (metres on the reference figure; TUNED). */
const FLAT = { up: 0.03, ahead: 0.02 };
/** The palm's turn each way of holding is nearest to (radians; 0 palm to the inside of the elbow, -90° thumb up, -180° palm away). */
const PALM = { over: -2.6, neutral: -1.57, under: -0.2 };

/** Both hands' frames for a skeleton and what its hands hold. Remembers the frame before, so each movement needs its own. */
export type HandMaker = (sk: Skeleton, grips?: Grips) => [BoneFrame, BoneFrame];

const matrix = new THREE.Matrix4();
const turnOf = (f: BoneFrame, side: number) =>
  new THREE.Quaternion().setFromRotationMatrix(matrix.set(f.x[0] * side, f.y[0], f.z[0], 0, f.x[1] * side, f.y[1], f.z[1], 0, f.x[2] * side, f.y[2], f.z[2], 0, 0, 0, 0, 1));

/** Hands that take their handles, or lie on the floor, and move there at a wrist's pace, measured on the forearm they hang from. */
export function handMaker(hold: HandHold): HandMaker {
  const wanted = aim(hold);
  const was: ({ turn: THREE.Quaternion; off: V3 } | null)[] = [null, null];
  return (sk, grips) => {
    const F = boneFrames(sk);
    const want = wanted(F, sk, grips);
    const moved = (i: 0 | 1): BoneFrame => {
      const h = want[i];
      const side = i ? 1 : -1;
      const fore = turnOf(F[5 + i], side);
      let off = sub(h.o, sk.hand[i]);
      let turn = fore.clone().invert().multiply(turnOf(h, side));
      const p = was[i];
      if (p) {
        turn = p.turn.clone().rotateTowards(turn, ROLL);
        const d = sub(off, p.off);
        const l = len(d);
        if (l > SLIDE) off = add(p.off, mul(d, SLIDE / l));
      }
      was[i] = { turn, off };
      const world = fore.multiply(turn);
      const axis = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(world).toArray() as V3;
      return { o: add(sk.hand[i], off), x: axis(side, 0, 0), y: axis(0, 1, 0), z: axis(0, 0, 1) };
    };
    return [moved(0), moved(1)];
  };
}

/** Where the hands should be: round their handles with the palm turned as `style` has it, never flipping over within a movement. */
function aim({ style, floor, near = NEAR, along }: HandHold) {
  const last: (number | null)[] = [null, null];
  return (F: BoneFrame[], sk: Skeleton, grips?: Grips): [BoneFrame, BoneFrame] => {
    const scale = sk.body.scale;
    const one = (i: 0 | 1): BoneFrame => {
      const f = F[5 + i];
      const side = i ? -1 : 1;
      const o = sk.hand[i];
      const y0 = unit(sub(o, sk.elbow[i]));
      const g = grips?.[i];
      // A bare hand on the floor lies flat: palm down, fingers ahead of the head, or on along a forearm that lies there too.
      if (floor !== null && !g && o[1] < floor + near) {
        const e = along ? y0 : sk.frame.up;
        const y = unit([e[0], 0, e[2]]);
        const down: V3 = [o[0], o[1] < floor + NEAR ? floor + FLAT.up * scale : o[1], o[2]];
        return { o: add(down, mul(y, FLAT.ahead * scale)), x: mul(cross([0, -1, 0], y), side), y, z: [0, -1, 0] };
      }
      const turn = (z: V3) => Math.atan2(dot(z, f.x), dot(z, f.z));
      const from = last[i] ?? PALM[style];
      const off = (z: V3) => {
        const d = turn(z) - from;
        return Math.abs(d - 2 * Math.PI * Math.round(d / (2 * Math.PI)));
      };
      let y = y0;
      let z: V3 | null = null;
      if (g) {
        const lean = Math.asin(clamp(dot(g, y0), -1, 1));
        const t = clamp(lean, -TILT, TILT);
        if (Math.abs(lean) < 1.2) {
          const across = unit(sub(g, mul(y0, dot(g, y0))));
          y = unit(comb([y0, Math.cos(t)], [across, -Math.sin(t)]));
          z = unit(cross(unit(comb([across, Math.cos(t)], [y0, Math.sin(t)])), y));
          const other = mul(z, -1);
          if (off(other) < off(z)) z = other;
        }
      }
      if (!z) {
        const a = last[i] ?? PALM[style === "over" ? "neutral" : style];
        z = unit(comb([f.z, Math.cos(a)], [f.x, Math.sin(a)]));
        z = unit(sub(z, mul(y, dot(z, y))));
      }
      last[i] = turn(z);
      return { o, x: mul(cross(z, y), side), y, z };
    };
    return [one(0), one(1)];
  };
}
