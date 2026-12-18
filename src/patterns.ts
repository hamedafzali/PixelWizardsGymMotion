import type { Motion, Params, PatternId, Pose, V3 } from "./types.js";
import { ARM, BODY, KNEE_FLOOR, LEG, STAND, chestOf, frameOf, hipOf, local, shoulderOf, sideSign, solve, type Frame } from "./rig.js";
import { add, comb, dot, lerp, mid, mix, mul, norm, rad, sub } from "./vec.js";
import { loopPhases, standardPhases } from "./phases.js";
import { DEVICES, deviceMotion, type DeviceName } from "./device.js";
import type { Body } from "./body.js";

// Movement patterns. Each one turns a handful of settings into a Motion.
// ~30 patterns cover the whole library: a new exercise is a new set of
// settings, not new code.

const A: number = BODY.ankle;
const SIDES = [0, 1] as const;

// ── Settings readers ───────────────────────────────────────────────────────
const num = (p: Params, k: string, d: number) => (typeof p[k] === "number" ? (p[k] as number) : d);
const str = <T extends string>(p: Params, k: string, d: T) => (typeof p[k] === "string" ? (p[k] as T) : d);
const bool = (p: Params, k: string, d: boolean) => (typeof p[k] === "boolean" ? (p[k] as boolean) : d);
const cues = (p: Params, d: [string, string]): [string, string] => {
  const c = p.cues;
  return typeof c === "string" && c.includes("|") ? (c.split("|", 2) as [string, string]) : d;
};

/** A rep in the standard four phases; `effort` says which way does the work. */
function rep(keys: Pose[], effort: "first" | "second" | "both", c: [string, string], tempo: [number, number, number, number], extra: Partial<Motion> = {}): Motion {
  return { keys, kind: "rep", rest: effort === "second" ? 1 : 0, phases: standardPhases(effort, c, tempo), ...extra };
}
/** A loop of two working halves. */
function loop(keys: Pose[], period: number, c: [string, string], extra: Partial<Motion> = {}): Motion {
  return { keys, kind: "loop", phases: loopPhases(period, c), ...extra };
}

/** Samples a movement t ∈ [0, 1] into evenly spaced keys. */
function sweep(n: number, at: (t: number) => Pose): Pose[] {
  return Array.from({ length: n }, (_, i) => at(i / (n - 1)));
}
/** Minimum-jerk profile: the smoothest start and stop, as people move a load. */
const ease = (t: number) => t * t * t * (10 - 15 * t + 6 * t * t);
const pair = (f: (i: 0 | 1, s: number) => V3): [V3, V3] => [f(0, 1), f(1, -1)];
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ── Shared body helpers ────────────────────────────────────────────────────
const stance = (w = 0.12, z = 0, y = A): [V3, V3] => [
  [w, y, z],
  [-w, y, z],
];
/** Pelvis height standing tall: the knees soft, about 8° short of locked. */
const UPRIGHT = STAND + 0.017;
const toesOut = (deg = 12): [V3, V3] => pair((_, s) => [s * Math.sin(rad(deg)), 0, Math.cos(rad(deg))]);
/** Feet flat under the knees for a seat whose pelvis is at `pelvis`. */
const seatedFeet = (pelvis: V3, w = 0.14): [V3, V3] => stance(w, pelvis[2] + BODY.thigh + 0.03);
/** Arms hanging straight down from the shoulders. */
const hang = (pelvis: V3, torso: V3, i: 0 | 1, w?: number, shrug = 0, fwd = 0.03): V3 => {
  const sh = shoulderOf(pelvis, torso, i, shrug);
  return [w === undefined ? sh[0] + sideSign(i) * 0.03 : sideSign(i) * w, sh[1] - ARM * 0.97, sh[2] + fwd];
};
const onHip = (pelvis: V3, f: Frame, i: 0 | 1): V3 => local(pelvis, f, [sideSign(i) * 0.21, 0.06, 0.03]);
/** Pole in torso-local [up, fwd, left·side] coefficients. */
const pole = (f: Frame, s: number, u: number, fw: number, l: number): V3 => comb([f.up, u], [f.fwd, fw], [f.left, l * s]);
/** Elbow pole that reproduces an elbow position exactly. */
const through = (joint: V3, root: V3, end: V3): V3 => sub(joint, mid(root, end));

type Posture = "standing" | "seated" | "lying" | "incline" | "bent" | "kneeling";

/** Base body placement shared by upper-body patterns. */
function base(posture: Posture, lean = 0): { pelvis: V3; torso: V3; feet: [V3, V3]; kneePole?: [V3, V3]; toes?: [V3, V3] } {
  switch (posture) {
    case "seated": {
      const pelvis: V3 = [0, 0.53, 0];
      return { pelvis, torso: [lean, 0, 0], feet: seatedFeet(pelvis) };
    }
    case "lying":
      return { pelvis: [0, 0.57, 0], torso: [-90 + lean, 0, 0], feet: stance(0.3, 0.5), kneePole: pair((_, s) => [s * 0.3, 1, 0.2]) };
    case "incline":
      return { pelvis: [0, 0.56, 0], torso: [-55 + lean, 0, 0], feet: stance(0.24, 0.48) };
    case "bent":
      return { pelvis: [0, 0.85, -0.17], torso: [68 + lean, 0, 0], feet: stance(0.14, 0) };
    case "kneeling":
      return {
        // Kneeling: the knee joints at the floor limit, the hips over them.
        pelvis: [0, KNEE_FLOOR + BODY.thigh + 0.02, 0],
        torso: [lean, 0, 0],
        // Toes tucked under: the foot stands on its tips behind the knees, the ankle near neutral.
        feet: stance(0.12, -0.41, 0.175),
        kneePole: pair(() => [0, -0.5, 1]),
        toes: pair(() => [0, -0.92, -0.38]),
      };
    default:
      return { pelvis: [0, UPRIGHT, 0], torso: [lean, 0, 0], feet: stance(0.13), toes: toesOut(8) };
  }
}

// ── Lower body ─────────────────────────────────────────────────────────────

function squat(p: Params): Motion {
  const load = str(p, "load", "back" as "back" | "front" | "goblet" | "none" | "sides" | "hack" | "smith" | "shoulders");
  const depth = num(p, "depth", 1);
  const hack = load === "hack";
  const w = num(p, "stance", 0.15);
  const feetZ = hack ? 0.24 : load === "smith" ? 0.1 : 0;
  const lean = { back: 36, smith: 22, front: 20, goblet: 24, none: 34, sides: 30, hack: -14, shoulders: 22 }[load];
  const keys = sweep(7, (t) => {
    const e = ease(t) * depth;
    const pelvis: V3 = hack
      ? [0, lerp(STAND - 0.03, 0.5, e), lerp(feetZ - 0.26, feetZ - 0.5, e)]
      : [0, lerp(UPRIGHT, 0.5, e), lerp(feetZ, feetZ - 0.2, e)];
    const torso: V3 = [hack ? lean : lerp(3, lean, e), 0, 0];
    const f = frameOf(torso);
    const chest = chestOf(pelvis, torso);
    const hands = pair((i, s): V3 => {
      switch (load) {
        case "front":
          return local(chest, f, [s * 0.2, 0.01, 0.17]);
        case "goblet":
          return local(chest, f, [s * 0.05, -0.15, 0.21]);
        case "none":
          return local(chest, f, [s * 0.17, -0.06, 0.56]);
        case "sides":
          return hang(pelvis, torso, i, 0.24);
        case "hack":
        case "shoulders":
          // Far enough in front of the shoulder for the elbow to fold no more than it can.
          return local(chest, f, [s * 0.28, 0.05, 0.12]);
        default:
          return local(chest, f, [s * 0.42, 0.0, -0.07]);
      }
    });
    const elbowPole = pair((_, s): V3 =>
      load === "front"
        ? pole(f, s, 0.2, 1, 0.3)
        : load === "goblet"
          ? pole(f, s, -1, 0, 0.5)
          : load === "none"
            ? pole(f, s, -1, 0, 0.4)
            : pole(f, s, -1, -0.4, 0.4)
    );
    return {
      pelvis,
      torso,
      head: -torso[0] * 0.5,
      hands,
      elbowPole,
      feet: stance(w, feetZ),
      kneePole: pair((_, s) => [s * 0.35, 0, 1]),
      toes: toesOut(14),
    };
  });
  return rep(keys, "second", cues(p, ["Sit down", "Drive up"]), [2, 0.2, 1.2, 0.6]);
}

function hinge(p: Params): Motion {
  const from = str(p, "from", "hang" as "hang" | "floor");
  const trap = bool(p, "trap", false);
  const grip = num(p, "grip", trap ? 0.27 : 0.23);
  if (from === "floor") {
    // Deadlift: starts on the floor, works on the way up.
    const bottomPelvis: V3 = trap ? [0, 0.53, -0.15] : [0, 0.56, -0.25];
    const bottomLean = trap ? 45 : 62;
    const keys = sweep(7, (t) => {
      const e = ease(t);
      const pelvis = mix(bottomPelvis, [0, UPRIGHT, 0], e);
      const torso: V3 = [lerp(bottomLean, 0, e), 0, 0];
      // The bar hangs from straight arms, straight up over the feet: it leaves
      // the floor once the shoulders have risen far enough to lift it.
      const hands = pair((i, s): V3 => {
        const z = trap ? 0 : 0.04;
        const sh = shoulderOf(pelvis, torso, i);
        const drop = Math.sqrt((ARM * 0.97) ** 2 - (s * grip - sh[0]) ** 2 - (z - sh[2]) ** 2);
        return [s * grip, Math.max(trap ? 0.3 : 0.23, sh[1] - drop), z];
      });
      return { pelvis, torso, head: -torso[0] * 0.45, hands, feet: stance(0.13, 0), toes: toesOut(8), kneePole: pair((_, s) => [s * 0.25, 0, 1]) };
    });
    return rep(keys, "first", cues(p, ["Lift", "Lower"]), [1.2, 0.6, 1.8, 0.4]);
  }
  // Romanian deadlift: hips travel back with soft knees.
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const pelvis: V3 = [0, lerp(UPRIGHT, 0.86, e), lerp(0, -0.18, e)];
    const torso: V3 = [lerp(3, 72, e), 0, 0];
    return {
      pelvis,
      torso,
      head: -torso[0] * 0.4,
      hands: pair((i) => hang(pelvis, torso, i, grip, 0, 0.04)),
      feet: stance(0.13, 0),
      toes: toesOut(6),
    };
  });
  return rep(keys, "second", cues(p, ["Hips back", "Squeeze up"]), [2, 0.3, 1.2, 0.5]);
}

function swing(p: Params): Motion {
  const keys = sweep(9, (t) => {
    const e = ease(t);
    const pelvis: V3 = [0, lerp(0.84, UPRIGHT, e), lerp(-0.16, 0, e)];
    const torso: V3 = [lerp(62, -4, e), 0, 0];
    const sh = mid(shoulderOf(pelvis, torso, 0), shoulderOf(pelvis, torso, 1));
    const a = rad(lerp(-30, 95, e));
    const h = add(sh, mul([0, -Math.cos(a), Math.sin(a)], ARM * 0.97));
    return {
      pelvis,
      torso,
      head: -torso[0] * 0.5,
      hands: pair((_, s) => [s * 0.045, h[1], h[2]]),
      elbowPole: pair((_, s) => [s * 0.4, -0.2, -1]),
      feet: stance(0.2, 0),
      toes: toesOut(14),
    };
  });
  return rep(keys, "first", cues(p, ["Snap hips", "Hike back"]), [0.5, 0.05, 0.6, 0.05]);
}

function legPress(p: Params): Motion {
  const angle = num(p, "angle", 42);
  const D: V3 = [0, Math.sin(rad(angle)), Math.cos(rad(angle))];
  const pelvis: V3 = [0, 0.5, 0];
  const torso: V3 = [-48, 0, 0];
  const keys = sweep(5, (t) => {
    const s = lerp(0.82, 0.42, ease(t));
    return {
      pelvis,
      torso,
      head: 30,
      hands: pair((_, sd) => [sd * 0.27, 0.52, 0.14]),
      feet: pair((_, sd) => add([sd * 0.15, 0.5, 0.02], mul(D, s))),
      kneePole: pair((_, sd) => [sd * 0.3, 1, 0.1]),
      toes: pair(() => [0, Math.cos(rad(angle)), -Math.sin(rad(angle))]),
    };
  });
  return rep(keys, "second", cues(p, ["Lower", "Press"]), [2, 0.2, 1.2, 0.5]);
}

function kneeExtension(p: Params): Motion {
  const mode = str(p, "mode", "extend" as "extend" | "curl" | "lyingCurl");
  if (mode === "lyingCurl") {
    const pelvis: V3 = [0, 0.84, 0];
    const torso: V3 = [84, 0, 0];
    const keys = sweep(7, (t) => {
      const phi = rad(lerp(4, 118, ease(t)));
      const knees = pair((i) => add(hipOf(pelvis, torso, i), [0, -0.035, -BODY.thigh + 0.005]));
      return {
        pelvis,
        torso,
        head: -50,
        hands: pair((_, s) => [s * 0.22, 0.74, 0.74]),
        feet: pair((i) => add(knees[i], mul([0, Math.sin(phi), -Math.cos(phi)], BODY.shin))),
        kneePole: pair(() => [0, -1, 0]),
        toes: pair(() => [0, -Math.cos(phi), -Math.sin(phi)]),
      };
    });
    return rep(keys, "first", cues(p, ["Curl", "Lower"]), [1.1, 0.4, 2, 0.3]);
  }
  // The seat is high enough for the heels to pass under the knees clear of
  // the floor.
  const pelvis: V3 = [0, 0.61, 0];
  const torso: V3 = [-12, 0, 0];
  const [from, to] = mode === "curl" ? [72, -28] : [2, 82];
  const keys = sweep(7, (t) => {
    const th = rad(lerp(from, to, ease(t)));
    const knees = pair((i) => {
      const h = hipOf(pelvis, torso, i);
      return [h[0], h[1] - 0.005, h[2] + BODY.thigh] as V3;
    });
    return {
      pelvis,
      torso,
      hands: pair((_, s) => [s * 0.27, 0.58, 0.06]),
      feet: pair((i) => add(knees[i], mul([0, -Math.cos(th), Math.sin(th)], BODY.shin))),
      kneePole: pair(() => [0, 1, 0]),
      toes: pair(() => [0, Math.sin(th), Math.cos(th)]),
    };
  });
  return rep(keys, "first", cues(p, mode === "curl" ? ["Curl", "Return"] : ["Extend", "Lower"]), [1.1, 0.5, 2, 0.3]);
}

function hipAbduction(p: Params): Motion {
  const out = bool(p, "out", true);
  // A seat high enough that the feet ride on the machine's footrests, clear
  // of the floor, as the legs swing.
  const pelvis: V3 = [0, 0.58, 0];
  const torso: V3 = [-10, 0, 0];
  const [from, to] = out ? [4, 36] : [38, 5];
  const keys = sweep(5, (t) => {
    const a = rad(lerp(from, to, ease(t)));
    const knees = pair((i, s) => add(hipOf(pelvis, torso, i), [s * Math.sin(a) * BODY.thigh, 0, Math.cos(a) * BODY.thigh]));
    return {
      pelvis,
      torso,
      hands: pair((_, s) => [s * 0.27, 0.55, 0.06]),
      feet: pair((i) => add(knees[i], [0, -BODY.shin + 0.01, 0.03])),
      kneePole: pair(() => [0, 1, 0.3]),
      toes: pair((_, s) => [s * Math.sin(a) * 0.5, 0, 1]),
    };
  });
  return rep(keys, "first", cues(p, out ? ["Push out", "Return"] : ["Squeeze in", "Return"]), [1.1, 0.5, 2, 0.3]);
}

function calfRaise(p: Params): Motion {
  const seated = bool(p, "seated", false);
  const step = num(p, "step", 0.1);
  const keys = sweep(5, (t) => {
    const b = rad(lerp(-16, 36, ease(t)));
    const u: V3 = [0, -Math.sin(b), Math.cos(b)];
    const toePts = stance(0.11, seated ? 0.66 : 0.14, step + A);
    const ankles = pair((i) => sub(toePts[i], mul(u, BODY.foot)));
    if (seated) {
      const pelvis: V3 = [0, 0.53 + step + 0.02, 0];
      return {
        pelvis,
        torso: [-4, 0, 0],
        hands: pair((_, s) => [s * 0.16, pelvis[1] + 0.05, 0.42]),
        feet: ankles,
        kneePole: pair(() => [0, 1, 0.2]),
        toes: pair(() => u),
      };
    }
    const pelvis: V3 = [0, ankles[0][1] + LEG - 0.005, ankles[0][2] - 0.01];
    const torso: V3 = [0, 0, 0];
    const chest = chestOf(pelvis, torso);
    return {
      pelvis,
      torso,
      hands: pair((_, s) => local(chest, frameOf(torso), [s * 0.27, 0.06, 0.13])),
      elbowPole: pair((_, s) => [s * 0.6, -1, 0.1]),
      feet: ankles,
      toes: pair(() => u),
    };
  });
  return rep(keys, "first", cues(p, ["Rise", "Lower"]), [1, 0.6, 1.6, 0.4]);
}

function kickback(p: Params): Motion {
  const pelvis: V3 = [0, STAND - 0.02, 0];
  const torso: V3 = [35, 0, 0];
  const f = frameOf(torso);
  const chest = chestOf(pelvis, torso);
  const hipR = hipOf(pelvis, torso, 1);
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const psi = rad(lerp(38, -38, e));
    const kappa = rad(lerp(88, 24, e));
    const knee = add(hipR, mul([0, -Math.cos(psi), Math.sin(psi)], BODY.thigh));
    const foot = add(knee, mul([0, -Math.cos(psi - kappa), Math.sin(psi - kappa)], BODY.shin));
    return {
      pelvis,
      torso,
      head: -20,
      hands: pair((_, s) => local(chest, f, [s * 0.2, -0.12, 0.42])),
      feet: [[0.1, A, 0.03], foot],
      kneePole: [
        [0, 0, 1],
        through(knee, hipR, foot),
      ],
    };
  });
  return rep(keys, "first", cues(p, ["Drive back", "Return"]), [1, 0.4, 1.8, 0.2]);
}

function hipThrust(p: Params): Motion {
  const floor = bool(p, "floor", false);
  const bar = str(p, "hold", "bar" as "bar" | "floor" | "handles");
  // On the floor the chest joint sits a back's depth above the mat.
  const chest: V3 = floor ? [0, 0.15, -0.5] : [0, 0.58, -0.5];
  const [from, to] = floor ? [-90, -124] : [-55, -92];
  const keys = sweep(5, (t) => {
    const torso: V3 = [lerp(from, to, ease(t)), 0, 0];
    const f = frameOf(torso);
    const pelvis = sub(chest, mul(f.up, BODY.torso));
    return {
      pelvis,
      torso,
      // Lying, the chin tucks as the hips rise so the head stays on the mat.
      head: floor ? lerp(10, 45, ease(t)) : 25,
      hands: pair((_, s) =>
        bar === "bar" ? local(pelvis, f, [s * 0.32, 0.0, 0.17]) : bar === "handles" ? local(pelvis, f, [s * 0.3, 0.12, 0.05]) : [s * 0.28, 0.03, -0.12]
      ),
      // Heels planted flat about half a leg in front of the hips.
      feet: stance(0.16, floor ? 0.45 : 0.42),
      kneePole: pair((_, s) => [s * 0.2, 1, 0.3]),
      toes: pair(() => [0, 0, 1]),
    };
  });
  return rep(keys, "first", cues(p, ["Drive hips up", "Lower"]), [1, 0.8, 1.6, 0.3]);
}

function lunge(p: Params): Motion {
  const style = str(p, "style", "split" as "split" | "walking" | "bulgarian" | "step");
  if (style === "step") {
    const box = num(p, "box", 0.42);
    const keys = sweep(9, (t) => {
      const e = ease(t);
      const pelvis: V3 = [0, lerp(0.9, box + STAND - 0.02, e), lerp(-0.06, 0.28, e)];
      const torso: V3 = [lerp(14, 0, e), 0, 0];
      const rear: V3 = [-0.12, lerp(A, box + A, e) + Math.sin(Math.PI * t) * 0.16, lerp(-0.15, 0.3, e)];
      return {
        pelvis,
        torso,
        hands: pair((i) => hang(pelvis, torso, i, 0.25)),
        feet: [[0.12, box + A, 0.32], rear],
        // The trailing foot pushes off and hangs toes-down as it swings up, landing flat on the box.
        toes: [
          [0, 0, 1],
          [0, -Math.sin(rad(30 * Math.sin(Math.PI * t))), Math.cos(rad(30 * Math.sin(Math.PI * t)))],
        ],
      };
    });
    return rep(keys, "first", cues(p, ["Step up", "Step down"]), [1.2, 0.4, 1.6, 0.3]);
  }
  const bulgarian = style === "bulgarian";
  const onBack = str(p, "hold", "sides" as "sides" | "back") === "back";
  const front: V3 = [0.12, A, bulgarian ? 0.26 : 0.34];
  // On the floor, the rear foot turns about its toes as the knee drops, the heel rising until the foot stands nearly upright.
  const tip: V3 = [-0.12, 0, -0.31];
  const toe = (e: number): V3 => [0, -Math.sin(rad(lerp(48, 72, e))), Math.cos(rad(lerp(48, 72, e)))];
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const rear: V3 = bulgarian ? [-0.12, 0.5, -0.62] : sub(tip, mul(toe(e), BODY.foot));
    const pelvis: V3 = [0, lerp(0.88, bulgarian ? 0.52 : 0.55, e), lerp(-0.04, -0.07, e)];
    const torso: V3 = [lerp(2, bulgarian ? 12 : 6, e), 0, 0];
    const f = frameOf(torso);
    return {
      pelvis,
      torso,
      hands: pair((i, s): V3 => (onBack ? local(chestOf(pelvis, torso), f, [s * 0.42, 0.0, -0.07]) : hang(pelvis, torso, i, 0.25))),
      ...(onBack ? { elbowPole: pair((_, s) => pole(f, s, -1, -0.4, 0.4)) } : {}),
      feet: [front, rear],
      kneePole: [
        [0, 0, 1],
        [0, -1, 0.15],
      ],
      toes: [
        [0, 0, 1],
        bulgarian ? [0, -0.6, -0.8] : toe(e),
      ],
    };
  });
  return rep(keys, "second", cues(p, ["Lower", "Drive up"]), [1.8, 0.2, 1.2, 0.4]);
}

// ── Upper body: pushing ────────────────────────────────────────────────────

function press(p: Params): Motion {
  const posture = str(p, "posture", "lying" as Posture);
  const grip = num(p, "grip", 0.4);
  const tucked = bool(p, "tucked", false);
  const dir = str(p, "dir", "fwd" as "fwd" | "down");
  const b = base(posture, num(p, "lean", posture === "seated" ? -12 : 0));
  const f = frameOf(b.torso);
  const chest = chestOf(b.pelvis, b.torso);
  if (dir === "down") {
    const keys = sweep(5, (t) => {
      const e = ease(t);
      return {
        ...b,
        hands: pair((_, s) => mix(local(chest, f, [s * 0.27, -0.16, -0.03]), local(chest, f, [s * 0.25, -0.03 - ARM * 0.95, 0.04]), e)),
        elbowPole: pair((_, s) => pole(f, s, 0, -1, 0.15)),
      };
    });
    return rep(keys, "first", cues(p, ["Push down", "Return"]), [1.1, 0.4, 1.8, 0.3]);
  }
  const keys = sweep(5, (t) => {
    const e = ease(t);
    return {
      ...b,
      head: posture === "lying" ? 0 : -b.torso[0] * 0.3,
      hands: pair((_, s) => mix(local(chest, f, [s * grip, -0.07, ARM * 0.95]), local(chest, f, [s * grip, -0.13, 0.1]), e)),
      elbowPole: pair((_, s) => (tucked ? pole(f, s, -0.8, -1, 0.35) : pole(f, s, -0.4, -1, 0.8))),
    };
  });
  return rep(keys, "second", cues(p, ["Lower", "Press"]), [2, 0.2, 1.1, 0.4]);
}

function overheadPress(p: Params): Motion {
  const posture = str(p, "posture", "standing" as Posture);
  const style = str(p, "style", "barbell" as "barbell" | "dumbbell" | "arnold" | "machine");
  const b = base(posture, posture === "seated" ? -6 : -2);
  const f = frameOf(b.torso);
  const chest = chestOf(b.pelvis, b.torso);
  // The Arnold's turn: hands sweep out from in front of the face, rising a
  // little on the way so the folded elbow stays inside its range.
  const arnold = (u: number, s: number) => local(chest, f, [s * lerp(0.12, 0.3, u), 0.08 + 0.03 * Math.sin(Math.PI * u), lerp(0.14, 0.06, u)]);
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const bottom = pair((_, s): V3 =>
      style === "barbell"
        ? local(chest, f, [s * 0.27, 0.04, 0.14])
        : style === "arnold"
          ? arnold(Math.min(1, t * 1.6), s)
          : local(chest, f, [s * 0.3, 0.08, 0.06])
    );
    const top = pair((_, s) => local(chest, f, [s * (style === "barbell" ? 0.24 : 0.2), 0.58, 0.03]));
    const elbowPole = pair((_, s) =>
      style === "barbell" ? pole(f, s, -1, 0.7, 0.3) : style === "arnold" ? pole(f, s, -1, lerp(1, -0.1, e), lerp(0.1, 0.9, e)) : pole(f, s, -1, -0.1, 0.9)
    );
    return {
      ...b,
      head: posture === "standing" && style === "barbell" ? lerp(-12, 0, Math.abs(e - 0.35) < 0.3 ? 1 : 0) : 0,
      hands: [mix(bottom[0], top[0], e), mix(bottom[1], top[1], e)],
      elbowPole,
    };
  });
  return rep(keys, "first", cues(p, ["Press", "Lower"]), [1.1, 0.3, 2, 0.3]);
}

function armArc(p: Params): Motion {
  const plane = str(p, "plane", "frontal" as "sagittal" | "frontal" | "transverse");
  const posture = str(p, "posture", "standing" as Posture);
  const arms = str(p, "arms", "both" as "both" | "left" | "right");
  const from = num(p, "from", 10);
  const to = num(p, "to", 85);
  const bend = rad(num(p, "bend", 15));
  const elevFrom = num(p, "elevFrom", 0);
  const elevTo = num(p, "elevTo", 0);
  const b = base(posture, num(p, "lean", 0));
  const f = frameOf(b.torso);
  const reach = Math.sqrt(BODY.upperArm ** 2 + BODY.forearm ** 2 + 2 * BODY.upperArm * BODY.forearm * Math.cos(bend));
  const defaults = { sagittal: [0, -0.3, 1], frontal: [0.35, -1, 0], transverse: [-1, -0.4, 0.3] }[plane];
  const [pu, pf, pl] = [num(p, "poleU", defaults[0]), num(p, "poleF", defaults[1]), num(p, "poleL", defaults[2])];
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const a = rad(lerp(from, to, e));
    const el = rad(lerp(elevFrom, elevTo, e));
    const hands = pair((i, s): V3 => {
      const active = arms === "both" || (arms === "left" ? i === 0 : i === 1);
      if (!active) return onHip(b.pelvis, f, i);
      const sh = shoulderOf(b.pelvis, b.torso, i);
      let dir: V3;
      if (plane === "sagittal") dir = comb([f.up, -Math.cos(a)], [f.fwd, Math.sin(a)], [f.left, s * 0.12]);
      else if (plane === "frontal") dir = comb([f.up, -Math.cos(a)], [f.left, s * Math.sin(a)], [f.fwd, 0.25 * Math.sin(a) + 0.08]);
      else {
        const h = comb([f.fwd, Math.cos(a)], [f.left, s * Math.sin(a)]);
        dir = comb([h, Math.cos(el)], [f.up, -Math.sin(el)]);
      }
      return add(sh, mul(norm(dir), reach));
    });
    return { ...b, hands, elbowPole: pair((_, s) => pole(f, s, pu, pf, pl)) };
  });
  const effort = str(p, "effort", "first" as "first" | "second");
  return rep(keys, effort, cues(p, effort === "first" ? ["Raise", "Lower"] : ["Lower", "Raise"]), [1.2, 0.4, 2, 0.3]);
}

// ── Upper body: pulling ────────────────────────────────────────────────────

function row(p: Params): Motion {
  const style = str(p, "style", "cable" as "cable" | "machine" | "bent" | "tbar" | "oneArm" | "face" | "upright");
  const grip = num(p, "grip", style === "bent" ? 0.25 : style === "tbar" || style === "cable" ? 0.07 : 0.2);
  let posture: { pelvis: V3; torso: [number, number]; feet: [V3, V3]; kneePole?: [V3, V3] };
  switch (style) {
    case "cable":
      posture = { pelvis: [0, 0.45, 0], torso: [18, -6], feet: stance(0.12, 0.64, 0.3), kneePole: pair(() => [0, 1, 0]) };
      break;
    case "machine":
      posture = { pelvis: [0, 0.53, 0], torso: [6, 2], feet: seatedFeet([0, 0.53, 0]) };
      break;
    case "bent":
      posture = { pelvis: [0, 0.84, -0.17], torso: [62, 60], feet: stance(0.14, 0) };
      break;
    case "tbar":
      posture = { pelvis: [0, 0.8, -0.2], torso: [50, 45], feet: stance(0.17, 0) };
      break;
    case "oneArm":
      posture = {
        pelvis: [0.06, 0.8, -0.12],
        torso: [80, 80],
        // Left knee and shin flat on the bench top (0.44), the knee under the hip.
        feet: [
          [0.2, 0.5, -0.19],
          [-0.22, A, 0.06],
        ],
        kneePole: [
          [0, -0.3, 1],
          [0, 0, 1],
        ],
      };
      break;
    default:
      posture = { pelvis: [0, UPRIGHT, -0.04], torso: [-3, -3], feet: stance(0.15, -0.04) };
  }
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const torso: V3 = [lerp(posture.torso[0], posture.torso[1], e), 0, 0];
    const f = frameOf(torso);
    const pelvis = posture.pelvis;
    const chest = chestOf(pelvis, torso);
    const hands = pair((i, s): V3 => {
      if (style === "oneArm" && i === 0) return [0.27, 0.48, 0.42];
      if (style === "oneArm") {
        const start = hang(pelvis, torso, i, undefined, 0, 0.02);
        return mix(start, local(chest, f, [s * 0.2, -0.36, 0.05]), e);
      }
      const sh = shoulderOf(pelvis, torso, i);
      switch (style) {
        case "cable":
        case "machine": {
          const start = add([s * grip, sh[1], sh[2]], mul(norm([0, -0.08, 1]), ARM * 0.95));
          start[0] = s * grip;
          return mix(start, local(chest, f, [s * (style === "cable" ? 0.12 : 0.2), -0.28, 0.14]), e);
        }
        case "face": {
          const start = add([s * 0.05, sh[1], sh[2]], mul(norm([0, 0.22, 1]), ARM * 0.95));
          start[0] = s * 0.05;
          return mix(start, local(chest, f, [s * 0.27, 0.15, 0.03]), e);
        }
        case "upright":
          // The hands rise to the collarbones, below the shoulders: no closer than the folded elbow allows.
          return mix(local(pelvis, f, [s * 0.1, -0.1, 0.15]), local(chest, f, [s * 0.11, -0.09, 0.15]), e);
        default: {
          const start = hang(pelvis, torso, i, grip, 0, 0.02);
          return mix(start, local(chest, f, [s * Math.max(grip, 0.12), -0.3, 0.15]), e);
        }
      }
    });
    const elbowPole = pair((i, s): V3 =>
      style === "face"
        ? pole(f, s, 0.5, -0.5, 1)
        : style === "upright"
          ? pole(f, s, 1, -0.3, 1)
          : style === "oneArm" && i === 0
            ? pole(f, s, 0, -0.5, 1)
            : pole(f, s, -0.4, -1, 0.3)
    );
    return { pelvis, torso, head: -torso[0] * 0.5, hands, elbowPole, feet: posture.feet, kneePole: posture.kneePole };
  });
  return rep(keys, "first", cues(p, ["Pull", "Release"]), [1.1, 0.5, 2, 0.3]);
}

function pulldown(p: Params): Motion {
  const g = { wide: 0.44, close: 0.14, neutral: 0.08 }[str(p, "grip", "wide" as "wide" | "close" | "neutral")];
  const pelvis: V3 = [0, 0.53, 0];
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const torso: V3 = [lerp(-8, -16, e), 0, 0];
    const f = frameOf(torso);
    const chest = chestOf(pelvis, torso);
    return {
      pelvis,
      torso,
      head: lerp(-25, -10, e),
      hands: pair((_, s) => mix(local(chest, f, [s * g, g > 0.3 ? 0.48 : 0.56, 0.07]), local(chest, f, [s * Math.max(g * 0.92, 0.1), 0.02, 0.17]), e)),
      elbowPole: pair((_, s) => (g > 0.3 ? pole(f, s, -1, -0.2, 0.7) : pole(f, s, -1, -0.3, 0.25))),
      feet: seatedFeet(pelvis),
    };
  });
  return rep(keys, "first", cues(p, ["Pull", "Release"]), [1.1, 0.4, 2, 0.4]);
}

function pullUp(p: Params): Motion {
  const g = { wide: 0.4, close: 0.17, chin: 0.17 }[str(p, "grip", "wide" as "wide" | "close" | "chin")];
  const bar = num(p, "bar", 2.25);
  const hold = bool(p, "hold", false);
  const kneeling = bool(p, "kneePad", false);
  const keys = sweep(7, (t) => {
    const e = hold ? ease(t) * 0.04 : ease(t);
    const torso: V3 = [lerp(-5, -14, e), 0, 0];
    const f = frameOf(torso);
    const chestY = lerp(bar - ARM * 0.985 + 0.03, bar - 0.13, e);
    const pelvis = sub([0, chestY, 0.03], mul(f.up, BODY.torso));
    const feet = pair((_, s): V3 => (kneeling ? [s * 0.1, pelvis[1] - 0.5, pelvis[2] - 0.45] : [s * 0.06, pelvis[1] - 0.8, pelvis[2] - 0.22]));
    return {
      pelvis,
      torso,
      head: -12,
      // Hanging, the shoulders ride up to the ears; the pull starts by drawing them down.
      shrug: 0.04 * (1 - e) ** 2,
      hands: pair((_, s) => [s * g, bar, 0.04]),
      elbowPole: pair((_, s) => (g > 0.3 ? pole(f, s, -1, -0.2, 0.8) : pole(f, s, -1, 0.3, 0.3))),
      feet,
      kneePole: pair(() => [0, 0, 1]),
    };
  });
  return rep(keys, hold ? "both" : "first", cues(p, hold ? ["Hang", "Hang"] : ["Pull", "Lower"]), hold ? [2.5, 0, 2.5, 0] : [1.2, 0.4, 2, 0.4]);
}

function inverted(p: Params): Motion {
  const bar = num(p, "bar", 1.0);
  const body = LEG * 0.995 + 0.02 + BODY.torso;
  const ankleY = 0.1;
  const gTop = Math.asin((bar - 0.12 - ankleY) / body);
  const heelZ = body * Math.cos(gTop);
  const keys = sweep(5, (t) => {
    const g = lerp(Math.asin((bar - ARM * 0.95 - ankleY) / body), gTop, ease(t));
    const dir: V3 = [0, Math.sin(g), -Math.cos(g)];
    const ankle: V3 = [0, ankleY, heelZ];
    const pelvis = add(ankle, mul(dir, LEG * 0.995 + 0.02));
    const torso: V3 = [-(90 - (g * 180) / Math.PI), 0, 0];
    return {
      pelvis,
      torso,
      hands: pair((_, s) => [s * 0.3, bar, -0.06]),
      elbowPole: pair((_, s) => [s * 0.5, -0.3, 0.6]),
      feet: pair((_, s) => [s * 0.1, ankleY, heelZ]),
      kneePole: pair(() => [0, 1, 0]),
      toes: pair(() => [0, 1, 0.2]),
    };
  });
  return rep(keys, "first", cues(p, ["Pull", "Lower"]), [1.1, 0.4, 1.8, 0.3]);
}

/** Chest height in a high plank: the hands on the floor, the arms straight but not locked. */
const PLANK_CHEST = 0.03 + ARM * 0.95 + 0.03;

/** Straight-body poses on the floor, pivoting at the toes. */
function plankPose(chestY: number, chestZ: number, opts: { hands?: (f: Frame, pelvis: V3) => [V3, V3]; ankleY?: number; ankleZ?: number } = {}) {
  const ankleY = opts.ankleY ?? 0.17;
  const body = LEG * 0.995 + 0.02 + BODY.torso;
  const g = Math.asin((chestY - ankleY) / body);
  // Pivoting on planted toes when `ankleZ` is given; otherwise the chest is placed.
  const ankleZ = opts.ankleZ ?? chestZ - body * Math.cos(g);
  const dir: V3 = [0, Math.sin(g), Math.cos(g)];
  const ankle: V3 = [0, ankleY, ankleZ];
  const pelvis = add(ankle, mul(dir, LEG * 0.995 + 0.02));
  const torso: V3 = [90 - (g * 180) / Math.PI, 0, 0];
  return { pelvis, torso, ankleZ, ankleY };
}

/**
 * A leg set by its thigh's swing forward of straight down and its knee bend,
 * both degrees, in the body's side plane: the foot it puts down, the knee
 * pole that bends it so, and the toes of a relaxed foot in the air, pointed
 * 45° from the shin.
 */
function legAt(pelvis: V3, torso: V3, i: 0 | 1, thigh: number, bend: number) {
  const hip = hipOf(pelvis, torso, i);
  const shin = rad(thigh - bend);
  const knee = add(hip, [0, -BODY.thigh * Math.cos(rad(thigh)), BODY.thigh * Math.sin(rad(thigh))]);
  const foot = add(knee, [0, -BODY.shin * Math.cos(shin), BODY.shin * Math.sin(shin)]);
  return { foot, pole: sub(knee, mid(hip, foot)), toes: [0, -Math.cos(shin + rad(45)), Math.sin(shin + rad(45))] as V3 };
}

function pushUp(p: Params): Motion {
  const keys = sweep(5, (t) => {
    const chestY = lerp(PLANK_CHEST, 0.26, ease(t));
    // The body pivots on the toes, so the chest comes forward of the hands a
    // little as it lowers.
    const { pelvis, torso, ankleZ, ankleY } = plankPose(chestY, 0.02, { ankleZ: plankPose(PLANK_CHEST, 0.02).ankleZ });
    const f = frameOf(torso);
    return {
      pelvis,
      torso,
      head: -15,
      hands: pair((_, s) => [s * 0.3, 0.03, 0.02]),
      elbowPole: pair((_, s) => pole(f, s, -1, 0, 0.55)),
      feet: pair((_, s) => [s * 0.09, ankleY, ankleZ]),
      kneePole: pair(() => [0, -1, 0]),
      toes: pair(() => [0, -0.85, -0.5]),
    };
  });
  return rep(keys, "second", cues(p, ["Lower", "Push"]), [1.8, 0.2, 1.1, 0.4]);
}

// ── Arms ───────────────────────────────────────────────────────────────────

function elbow(p: Params): Motion {
  const posture = str(p, "posture", "standing" as Posture);
  const ua = rad(num(p, "upperArm", 0));
  const together = bool(p, "together", false);
  // Both hands on one handle draw the elbows in, beside the head.
  const out = rad(num(p, "out", together ? -8 : 6));
  const from = num(p, "from", 8);
  const to = num(p, "to", 135);
  // Carrying angle: the extended forearm angles out from the upper arm and
  // folds back into line as the elbow bends.
  const carry = rad(num(p, "carry", together ? 0 : 13));
  const b = base(posture, num(p, "lean", 0));
  const f = frameOf(b.torso);
  const keys = sweep(7, (t) => {
    const fl = rad(lerp(from, to, ease(t)));
    const hands: V3[] = [];
    const poles: V3[] = [];
    for (const i of SIDES) {
      const s = sideSign(i);
      const sh = shoulderOf(b.pelvis, b.torso, i);
      const inPlane = comb([f.up, -Math.cos(ua)], [f.fwd, Math.sin(ua)]);
      const perp = comb([f.fwd, Math.cos(ua)], [f.up, Math.sin(ua)]);
      const uaDir = norm(comb([inPlane, Math.cos(out)], [f.left, s * Math.sin(out)]));
      const el = add(sh, mul(uaDir, BODY.upperArm));
      const flare = Math.sin(carry) * Math.max(0, Math.cos(fl));
      let fore = norm(comb([inPlane, Math.cos(fl)], [perp, Math.sin(fl)], [f.left, s * flare]));
      // Both hands on one handle: the forearms angle in from where the upper arms hold the elbows.
      if (together) {
        const inward = Math.asin(Math.min(1, (s * dot(sub(el, chestOf(b.pelvis, b.torso)), f.left) - 0.05) / BODY.forearm));
        fore = norm(comb([fore, Math.cos(inward)], [f.left, -s * Math.sin(inward)]));
      }
      const hand = add(el, mul(fore, BODY.forearm));
      hands.push(hand);
      poles.push(through(el, sh, hand));
    }
    return { ...b, hands: hands as [V3, V3], elbowPole: poles as [V3, V3] };
  });
  const effort = str(p, "effort", "first" as "first" | "second");
  return rep(keys, effort, cues(p, ["Curl", "Lower"]), [1.1, 0.4, 2, 0.3]);
}

function dip(p: Params): Motion {
  const style = str(p, "style", "bars" as "bars" | "bench" | "kneePad");
  if (style === "bench") {
    const keys = sweep(5, (t) => {
      const e = ease(t);
      // Bottom re-tuned (authored) for the ISB elbow centre: 0.22 put the
      // shoulders 7.5° further past their limit once the elbow moved.
      const pelvis: V3 = [0, lerp(0.55, 0.26, e), -0.12];
      const torso: V3 = [-4, 0, 0];
      return {
        pelvis,
        torso,
        hands: pair((_, s) => [s * 0.2, 0.47, -0.27]),
        elbowPole: pair((_, s) => [s * 0.15, 0, -1]),
        feet: stance(0.15, 0.66),
        kneePole: pair(() => [0, 1, 0]),
      };
    });
    return rep(keys, "second", cues(p, ["Lower", "Push"]), [1.6, 0.2, 1.1, 0.4]);
  }
  const barY = num(p, "bar", 1.3);
  const keys = sweep(5, (t) => {
    const e = ease(t);
    const torso: V3 = [lerp(12, 26, e), 0, 0];
    const f = frameOf(torso);
    const chest: V3 = [0, lerp(barY + ARM * 0.96 + 0.03, barY + 0.24, e), lerp(-0.02, 0.06, e)];
    const pelvis = sub(chest, mul(f.up, BODY.torso));
    return {
      pelvis,
      torso,
      head: -10,
      hands: pair((_, s) => [s * 0.27, barY, 0]),
      elbowPole: pair((_, s) => pole(f, s, 0, -1, 0.2)),
      feet: pair((_, s): V3 => (style === "kneePad" ? [s * 0.1, pelvis[1] - 0.48, pelvis[2] - 0.42] : [s * 0.06, pelvis[1] - 0.66, pelvis[2] - 0.34])),
      kneePole: pair(() => [0, 0, 1]),
    };
  });
  return rep(keys, "second", cues(p, ["Lower", "Push"]), [1.8, 0.2, 1.1, 0.4]);
}

function shrug(p: Params): Motion {
  const b = base("standing");
  const keys = sweep(5, (t) => {
    const sh = ease(t) * 0.075;
    return { ...b, shrug: sh, hands: pair((i) => hang(b.pelvis, b.torso, i, 0.25, sh)) };
  });
  return rep(keys, "first", cues(p, ["Shrug", "Lower"]), [0.9, 0.8, 1.6, 0.3]);
}

// ── Trunk ──────────────────────────────────────────────────────────────────

function trunkFlex(p: Params): Motion {
  const style = str(p, "style", "crunch" as "crunch" | "machine" | "cable" | "backExt" | "hyper");
  // Arms folded across the chest: each hand on the opposite shoulder, the
  // right forearm over the left.
  const crossed = (chest: V3, f: Frame) => pair((i, s) => local(chest, f, [-s * 0.12, i ? -0.12 : -0.07, i ? 0.2 : 0.155]));
  const crossedElbows = (f: Frame) => pair((_, s) => comb([f.fwd, 0.7], [f.up, -1], [f.left, s * 0.25]));
  const keys = sweep(7, (t) => {
    const e = ease(t);
    switch (style) {
      case "crunch": {
        const torso: V3 = [lerp(-90, -60, e), 0, 0];
        const f = frameOf(torso);
        const pelvis: V3 = [0, 0.11, 0];
        const chest = chestOf(pelvis, torso);
        return {
          pelvis,
          torso,
          // The curl is in the spine: the pelvis stays flat on the floor.
          spine: lerp(0, 30, e),
          head: lerp(10, 25, e),
          hands: pair((_, s) => local(chest, f, [s * 0.13, 0.19, -0.03])),
          elbowPole: pair((_, s) => pole(f, s, 0.3, 0, 1)),
          feet: stance(0.13, 0.44),
          kneePole: pair(() => [0, 1, 0.2]),
          // Knees up, the feet stand flat rather than following the shins up onto the heels.
          toes: pair(() => [0, 0, 1]),
        };
      }
      case "machine": {
        const pelvis: V3 = [0, 0.53, 0];
        const torso: V3 = [lerp(-6, 34, e), 0, 0];
        const f = frameOf(torso);
        const chest = chestOf(pelvis, torso);
        return {
          pelvis,
          torso,
          spine: lerp(-2, 30, e),
          head: 10,
          hands: pair((_, s) => local(chest, f, [s * 0.2, 0.08, 0.14])),
          elbowPole: pair((_, s) => pole(f, s, -1, 0.3, 0.3)),
          feet: seatedFeet(pelvis),
        };
      }
      case "cable": {
        // The hips swing back about the knees, which stay put on the mat.
        const z = lerp(0, -0.08, e);
        const pelvis: V3 = [0, KNEE_FLOOR + Math.sqrt((BODY.thigh + 0.02) ** 2 - z * z), z];
        const torso: V3 = [lerp(22, 74, e), 0, 0];
        const f = frameOf(torso);
        const chest = chestOf(pelvis, torso);
        return {
          ...base("kneeling", 0),
          pelvis,
          torso,
          // Hips stay high over the knees; the back rounds down.
          spine: lerp(5, 42, e),
          head: 20,
          hands: pair((_, s) => local(chest, f, [s * 0.07, 0.12, 0.13])),
          elbowPole: pair((_, s) => pole(f, s, -1, 0.3, 0.2)),
        };
      }
      case "backExt": {
        const pelvis: V3 = [0, 0.53, 0];
        const torso: V3 = [lerp(34, -10, e), 0, 0];
        const f = frameOf(torso);
        // Rounded over the seat, then the back unrolls to a slight arch; the
        // pelvis rocks only a little on the seat.
        return {
          pelvis,
          torso,
          spine: lerp(26, -8, e),
          head: lerp(18, 0, e),
          hands: crossed(chestOf(pelvis, torso), f),
          elbowPole: crossedElbows(f),
          feet: seatedFeet(pelvis),
          // The legs stay put while the trunk rocks, so the knees and toes mustn't follow the hips' tilt.
          kneePole: pair(() => [0, 0.3, 1]),
          toes: pair(() => [0, -0.2, 1]),
        };
      }
      default: {
        // 45° back extension: legs locked on the bench, torso lifts in line.
        const pelvis: V3 = [0, 0.94, 0];
        const torso: V3 = [lerp(140, 47, e), 0, 0];
        const f = frameOf(torso);
        return {
          pelvis,
          torso,
          spine: lerp(12, -4, e),
          head: lerp(10, 0, e),
          hands: crossed(chestOf(pelvis, torso), f),
          elbowPole: crossedElbows(f),
          feet: stance(0.11, -0.62, 0.32),
          kneePole: pair(() => [0, -1, 1]),
          toes: pair(() => [0, -0.7, 0.7]),
        };
      }
    }
  });
  const back = style === "backExt" || style === "hyper";
  return rep(keys, "first", cues(p, back ? ["Extend", "Lower"] : ["Crunch", "Release"]), [1, 0.5, 1.8, 0.3]);
}

function legRaise(p: Params): Motion {
  const style = str(p, "style", "hanging" as "hanging" | "captain");
  const bentKnees = bool(p, "knees", false);
  const keys = sweep(7, (t) => {
    const e = ease(t);
    let pelvis: V3;
    let torso: V3;
    let hands: [V3, V3];
    let elbowPole: [V3, V3] | undefined;
    if (style === "captain") {
      torso = [-4, 0, 0];
      pelvis = [0, 1.07, -0.04];
      hands = pair((_, s) => [s * 0.2, 1.24, 0.27]);
      elbowPole = pair((_, s) => [s * 0.1, -1, -0.2]);
    } else {
      torso = [lerp(-3, -14, e), 0, 0];
      const f = frameOf(torso);
      const chest: V3 = [0, 2.25 - ARM * 0.985 + 0.03, 0.03];
      pelvis = sub(chest, mul(f.up, BODY.torso));
      hands = pair((_, s) => [s * 0.24, 2.25, 0.04]);
    }
    const th = rad(lerp(4, bentKnees ? 108 : 92, e));
    const ka = rad(bentKnees ? lerp(12, 105, e) : 4);
    const feet: V3[] = [];
    const kneePole: V3[] = [];
    for (const i of SIDES) {
      const hip = hipOf(pelvis, torso, i);
      const knee = add(hip, mul([0, -Math.cos(th), Math.sin(th)], BODY.thigh));
      const foot = add(knee, mul([0, -Math.cos(th - ka), Math.sin(th - ka)], BODY.shin));
      feet.push(foot);
      kneePole.push(bentKnees ? through(knee, hip, foot) : [0, Math.sin(th), Math.cos(th)]);
    }
    return { pelvis, torso, hands, elbowPole, feet: feet as [V3, V3], kneePole: kneePole as [V3, V3] };
  });
  return rep(keys, "first", cues(p, ["Raise", "Lower"]), [1.1, 0.4, 1.8, 0.3]);
}

function twist(p: Params): Motion {
  const pelvis: V3 = [0, 0.13, 0];
  const keys = sweep(7, (t) => {
    const torso: V3 = [-42, lerp(-38, 38, ease(t)), 0];
    const f = frameOf(torso);
    const chest = chestOf(pelvis, torso);
    return {
      pelvis,
      torso,
      // The turn is in the spine: the seat stays square on the mat.
      twist: torso[1],
      head: 15,
      hands: pair((_, s) => local(chest, f, [s * 0.05, -0.15, 0.32])),
      feet: stance(0.1, 0.5, 0.22),
      kneePole: pair(() => [0, 1, 0]),
    };
  });
  return rep(keys, "both", cues(p, ["Rotate", "Rotate"]), [0.9, 0.15, 0.9, 0.15]);
}

function woodchop(p: Params): Motion {
  const keys = sweep(7, (t) => {
    const e = ease(t);
    const pelvis: V3 = [0, lerp(STAND - 0.03, 0.86, e), 0];
    const torso: V3 = [lerp(0, 14, e), lerp(-40, 38, e), 0];
    // The arms stay long and the trunk's turn carries the hands round, from
    // high over one shoulder to low past the other hip, rather than cutting
    // in across the chest.
    const f = frameOf(torso);
    const sh = mid(shoulderOf(pelvis, torso, 0), shoulderOf(pelvis, torso, 1));
    const dir = norm(comb([f.fwd, lerp(0.87, 0.78, e)], [f.up, lerp(0.41, -0.62, e)], [f.left, lerp(-0.28, 0.1, e)]));
    const h = add(sh, mul(dir, lerp(0.51, 0.58, e)));
    return {
      pelvis,
      torso,
      // The hips turn half as far as the chest; the spine takes the rest.
      twist: torso[1] / 2,
      hands: pair((_, s) => add(h, [s * 0.035, 0, 0])),
      feet: stance(0.22, 0),
      toes: toesOut(10),
      kneePole: pair((_, s) => [s * 0.3, 0, 1]),
    };
  });
  return rep(keys, "first", cues(p, ["Chop", "Return"]), [0.9, 0.3, 1.6, 0.3]);
}

function plank(p: Params): Motion {
  const style = str(p, "style", "forearm" as "forearm" | "side" | "hollow");
  const keys = sweep(3, (t) => {
    const b = Math.sin(Math.PI * t) * 0.012;
    if (style === "side") {
      const torso: V3 = [0, 0, 72];
      const f = frameOf(torso);
      const ankle: V3 = [0.62, 0.09, 0];
      const pelvis = add(add(ankle, mul(f.up, LEG * 0.995 + 0.02)), [0, b, 0]);
      const shR = shoulderOf(pelvis, torso, 1);
      return {
        pelvis,
        torso,
        hands: [local(pelvis, f, [0.15, 0.04, 0.05]), [shR[0] + 0.02, 0.04, 0.29]],
        elbowPole: [pole(f, 1, -0.5, -0.5, 1), [0, -1, -0.4]],
        feet: [add(ankle, [0, 0.1, 0.06]), add(ankle, [0, 0, -0.04])],
        kneePole: pair(() => [0, 0, 1]),
      };
    }
    if (style === "hollow") {
      const pelvis: V3 = [0, 0.11, 0];
      const torso: V3 = [-78 - b * 100, 0, 0];
      const f = frameOf(torso);
      const chest = chestOf(pelvis, torso);
      return {
        pelvis,
        torso,
        head: 20,
        hands: pair((_, s) => local(chest, f, [s * 0.12, 0.55, 0.04])),
        feet: stance(0.05, 0.86, 0.28 + b),
        kneePole: pair(() => [0, 1, 0]),
      };
    }
    const { pelvis, torso, ankleZ, ankleY } = plankPose(0.36 + b, 0);
    const sh = pair((i) => shoulderOf(pelvis, torso, i));
    return {
      pelvis,
      torso,
      head: -10,
      hands: pair((i, s) => [s * 0.11, 0.04, sh[i][2] + 0.29]),
      elbowPole: pair((_, s) => [s * 0.2, -1, -0.5]),
      feet: pair((_, s) => [s * 0.09, ankleY, ankleZ]),
      kneePole: pair(() => [0, -1, 0]),
      toes: pair(() => [0, -0.85, -0.5]),
    };
  });
  return loop(keys, 4.4, ["Hold", "Breathe"]);
}

function deadBug(): Motion {
  const pelvis: V3 = [0, 0.11, 0];
  const torso: V3 = [-90, 0, 0];
  const sh = pair((i) => shoulderOf(pelvis, torso, i));
  const hip = pair((i) => hipOf(pelvis, torso, i));
  const armUp = (i: 0 | 1): V3 => add(sh[i], [0, ARM * 0.96, 0]);
  const armBack = (i: 0 | 1): V3 => add(sh[i], [0, 0.12, -ARM * 0.95]);
  const legTuck = (i: 0 | 1): V3 => add(hip[i], [0, BODY.thigh, BODY.shin]);
  const legLong = (i: 0 | 1): V3 => add(hip[i], [0, 0.12, LEG * 0.97]);
  const pose = (reachL: boolean, reachR: boolean): Pose => ({
    pelvis,
    torso,
    head: 10,
    hands: [reachL ? armBack(0) : armUp(0), reachR ? armBack(1) : armUp(1)],
    feet: [reachR ? legLong(0) : legTuck(0), reachL ? legLong(1) : legTuck(1)],
    kneePole: pair(() => [0, 1, 0.4]),
  });
  return loop([pose(false, false), pose(true, false), pose(false, false), pose(false, true)], 5, ["Reach opposite", "Reach opposite"]);
}

function mountainClimber(): Motion {
  // Hips piked a little above the plank line, as people do to make room for
  // the knee to come through under them.
  const chestY = PLANK_CHEST - 0.01;
  const { torso: flat } = plankPose(chestY, 0.02);
  const torso: V3 = [flat[0] + 12, 0, 0];
  const pelvis = sub([0, chestY, 0.02], mul(frameOf(torso).up, BODY.torso));
  // Back: all but straight, on the toes. Tuck: knee driven up under the
  // chest, foot tucked under the hip. Between, both shins run back level off
  // the knees, the one on its way back opening out, the one coming through
  // leading with the knee, so neither foot drags. The back knee keeps a
  // little bend: a leg pushed out to its full length snaps the knee about as
  // the foot turns round.
  const backBend = 20;
  let [lo, hi] = [-90, 0];
  for (let k = 0; k < 40; k++) {
    const th = (lo + hi) / 2;
    if (legAt(pelvis, torso, 0, th, backBend).foot[1] < 0.17) hi = th;
    else lo = th;
  }
  const at: Record<string, [number, number]> = { back: [(lo + hi) / 2, backBend], tuck: [70, 145], out: [0, 115], through: [14, 125] };
  const pose = (l: string, r: string): Pose => {
    const legs = [legAt(pelvis, torso, 0, ...at[l]), legAt(pelvis, torso, 1, ...at[r])];
    return {
      pelvis,
      torso,
      head: -15,
      hands: pair((i, s) => [s * 0.2, 0.03, shoulderOf(pelvis, torso, i)[2] + 0.02]),
      feet: [legs[0].foot, legs[1].foot],
      kneePole: [legs[0].pole, legs[1].pole],
      // Tucked under on the floor, pointed in the air.
      toes: [l, r].map((k, i): V3 => (k === "back" ? [0, -0.85, -0.5] : legs[i].toes)) as [V3, V3],
    };
  };
  return loop([pose("tuck", "back"), pose("out", "through"), pose("back", "tuck"), pose("through", "out")], 0.9, ["Drive knees", "Drive knees"]);
}

function burpee(): Motion {
  const stand = base("standing");
  // Every key sets the toes, so they blend all the way round: flat on the
  // floor whenever the feet are down.
  const flat = pair(() => [0, 0, 1]);
  // The feet stay on one spot from the landing to the kick-back, so they stay planted.
  const standPose: Pose = { ...stand, hands: pair((i) => hang(stand.pelvis, stand.torso, i)), toes: flat };
  const floorHands = pair((_, s): V3 => [s * 0.25, 0.03, 0.32]);
  // On the way down the hands reach for the floor ahead of the feet.
  const lowerPelvis: V3 = [0, 0.66, -0.07];
  const lowerTorso: V3 = [38, 0, 0];
  const lower: Pose = {
    pelvis: lowerPelvis,
    torso: lowerTorso,
    head: -15,
    hands: pair((i) => {
      const sh = shoulderOf(lowerPelvis, lowerTorso, i);
      return add(sh, mul(norm(sub(floorHands[i], sh)), ARM * 0.85));
    }),
    feet: stand.feet,
    kneePole: pair((_, s) => [s * 0.3, 0, 1]),
    toes: flat,
  };
  const squatPose: Pose = {
    // Hips back over the heels and the chest well forward over the hands, so
    // the shins stay inside the ankles' bend and the arms reach the floor.
    pelvis: [0, 0.46, -0.18],
    torso: [75, 0, 0],
    // The back rounds over the knees, as it does crouching to the floor.
    // Re-tuned (authored) from 35 for the ISB knee centre: the femur now turns
    // about the epicondyles, so the hips need more of the bend taken by the back.
    spine: 42,
    head: -30,
    hands: floorHands,
    feet: stand.feet,
    kneePole: pair((_, s) => [s * 0.3, 0, 1]),
    toes: flat,
  };
  const top = plankPose(PLANK_CHEST, 0.32);
  const plankP: Pose = {
    pelvis: top.pelvis,
    torso: top.torso,
    head: -15,
    hands: floorHands,
    feet: pair((_, s) => [s * 0.11, top.ankleY, top.ankleZ]),
    kneePole: pair(() => [0, -1, 0]),
    toes: pair(() => [0, -0.85, -0.5]),
  };
  // Kicking back and jumping in, the feet leave the floor: the hips lift a
  // little over the planted hands and the legs tuck, so nothing drags.
  const airTorso: V3 = [95, 0, 0];
  const airPelvis = sub([0, PLANK_CHEST - 0.02, 0.3], mul(frameOf(airTorso).up, BODY.torso));
  const airLegs = pair((i) => legAt(airPelvis, airTorso, i, 35, 120).foot);
  const air: Pose = {
    pelvis: airPelvis,
    torso: airTorso,
    head: -20,
    hands: plankP.hands,
    feet: airLegs,
    kneePole: pair((i) => legAt(airPelvis, airTorso, i, 35, 120).pole),
    toes: pair((i) => legAt(airPelvis, airTorso, i, 35, 120).toes),
  };
  // Hands 6 cm forward of the shoulders (authored, re-tuned for the ISB elbow
  // centre) so the arms pass overhead without over-flexing the shoulders.
  const jump: Pose = {
    pelvis: [0, STAND + 0.12, 0],
    torso: [-3, 0, 0],
    hands: pair((i, s) => add(shoulderOf([0, STAND + 0.12, 0], [-3, 0, 0], i), [s * 0.1, ARM * 0.95, 0.06])),
    feet: stance(0.12, 0, A + 0.14),
    toes: pair(() => [0, -0.6, 0.8]),
  };
  // Rising out of the squat the arms swing up in front, long, so the hands
  // travel round the shoulders to overhead rather than through them.
  const drivePelvis: V3 = [0, STAND - 0.08, -0.05];
  const driveTorso: V3 = [28, 0, 0];
  const drive: Pose = {
    pelvis: drivePelvis,
    torso: driveTorso,
    hands: pair((i, s) => add(shoulderOf(drivePelvis, driveTorso, i), [s * 0.04, 0.22, 0.52])),
    feet: stand.feet,
    kneePole: pair((_, s) => [s * 0.2, 0, 1]),
    toes: flat,
  };
  // And they come down in front on the landing.
  const land: Pose = {
    ...standPose,
    pelvis: [0, STAND - 0.03, 0],
    hands: pair((i, s) => add(shoulderOf([0, STAND - 0.03, 0], stand.torso, i), [s * 0.05, -0.3, 0.45])),
  };
  // A key per part, one reaching down, and one in the air each way between
  // squat and plank.
  const at = (i: number) => i / 10;
  return {
    keys: [standPose, lower, squatPose, air, plankP, air, squatPose, drive, jump, land],
    kind: "loop",
    phases: [
      { name: "squat", to: at(2), time: 0.6, cue: "Squat down", effort: 0.5, breath: "in" },
      { name: "kick back", to: at(4), time: 0.45, cue: "Kick back", effort: 0.8, breath: "out", ease: "explosive" },
      { name: "jump in", to: at(6), time: 0.5, cue: "Jump in", effort: 0.8, breath: "in" },
      { name: "drive", to: at(7), time: 0.6, cue: "Drive", effort: 1, breath: "out", ease: "explosive" },
      { name: "jump", to: at(8), time: 0.5, cue: "Jump", effort: 1, breath: "out" },
      { name: "land", to: at(9), time: 0.5, cue: "Land soft", effort: 0.6, breath: "in" },
      { name: "stand", to: 1, time: 0.95, cue: "Stand tall", effort: 0.2, breath: "in", ease: "smooth" },
    ],
  };
}

function thruster(p: Params): Motion {
  // Feet set for the squat from the start: they don't shuffle between reps.
  const stand = { ...base("standing", -2), feet: stance(0.15), toes: toesOut(14) };
  // Racked 15 cm in front of the chest (authored, F1/F2; was 13): the ISB
  // elbow lengthens the forearm to the grip, and at 13 cm fitted bodies' elbows
  // hit their 150° limit before the hands came in (19 mm short on the drive).
  const rack = (pelvis: V3, torso: V3) => pair((_, s) => local(chestOf(pelvis, torso), frameOf(torso), [s * 0.27, 0.07, 0.15]));
  const overhead: Pose = {
    ...stand,
    hands: pair((_, s) => local(chestOf(stand.pelvis, stand.torso), frameOf(stand.torso), [s * 0.2, 0.58, 0.03])),
    elbowPole: pair((_, s) => pole(frameOf(stand.torso), s, -1, -0.1, 0.9)),
  };
  const standRack: Pose = { ...stand, hands: rack(stand.pelvis, stand.torso), elbowPole: pair((_, s) => pole(frameOf(stand.torso), s, -1, 0.4, 0.6)) };
  const lowPelvis: V3 = [0, 0.52, -0.18];
  const lowTorso: V3 = [24, 0, 0];
  const bottom: Pose = {
    pelvis: lowPelvis,
    torso: lowTorso,
    head: -12,
    hands: rack(lowPelvis, lowTorso),
    elbowPole: pair((_, s) => pole(frameOf(lowTorso), s, -1, 0.4, 0.6)),
    feet: stance(0.15),
    kneePole: pair((_, s) => [s * 0.35, 0, 1]),
    toes: toesOut(14),
  };
  // Path: overhead (0) → rack (0.5) → bottom of the squat (1), and back up.
  const [down, up] = cues(p, ["", ""]);
  return {
    keys: [overhead, standRack, bottom],
    kind: "rep",
    rest: 1,
    positions: { rack: 0.5, bottom: 1, overhead: 0 },
    phases: [
      { name: "lower", to: "rack", time: 0.9, cue: down || "Bar to the rack", effort: 0, breath: "in" },
      { name: "squat", to: "bottom", time: 0.9, cue: down || "Sit into the squat", effort: 0, breath: "in" },
      { name: "hold", time: 0.1, effort: 0, breath: "hold" },
      { name: "drive", to: "rack", time: 0.55, cue: up || "Drive up", effort: 1, breath: "out", ease: "explosive" },
      { name: "press", to: "overhead", time: 0.55, cue: up || "Press", effort: 1, breath: "out" },
      { name: "rest", time: 0.4, effort: 0, breath: "hold" },
    ],
  };
}

/**
 * Walking / running cycle, used for carries and the treadmill: keys on the
 * spot, and how far the body goes forwards each cycle. Each foot stands for
 * a share of the cycle (most of it walking, under half running, with a
 * float between), sliding back at an even pace as the floor would carry it,
 * its heel rising about the toes to push off. The hips rise over the
 * standing leg walking and sink onto it running, sway towards it, and turn
 * against the chest.
 */
function gait(opts: { y0?: number; stride: number; lift: number; run?: boolean; arms?: "swing" | "carry" }): { keys: Pose[]; travel: number } {
  const y0 = opts.y0 ?? 0;
  const run = !!opts.run;
  const n = 40;
  const duty = run ? 0.4 : 0.6;
  const L = 2 * opts.stride;
  // The ankle's place on the floor at the middle of a stance: the foot under the hip.
  const centre = -0.04;
  const push = rad(run ? 40 : 45);
  const out = rad(5);
  /** Toes `pitch` radians down, turned out a little. */
  const toes = (s: number, pitch: number): V3 => [s * Math.sin(out) * Math.cos(pitch), -Math.sin(pitch), Math.cos(out) * Math.cos(pitch)];
  const foot = (i: 0 | 1, s: number, u: number): { at: V3; toe: V3; swing?: number } => {
    const x = s * 0.1;
    const flat = toes(s, 0);
    if (u < duty) {
      // The toes slide back with the floor; late in the stance the heel lifts about them.
      const ankle: V3 = [x, y0 + A, centre + L / 2 - (L * u) / duty];
      const tip = add(ankle, mul(flat, BODY.foot));
      const p = smoothstep(0.55, 1, u / duty) * push;
      const toe = toes(s, p);
      return { at: sub(tip, mul(toe, BODY.foot)), toe };
    }
    // Swung forwards over the floor passing back under the body: still on it
    // as it leaves, and done travelling over it before it is set down.
    const w = (u - duty) / (1 - duty);
    const from = foot(i, s, duty - 1e-9).at;
    const to: V3 = [x, y0 + A, centre + L / 2];
    const v = -(L / duty) * (1 - duty);
    const z = from[2] + v * w + (to[2] - from[2] - v) * ease(Math.min(1, w / 0.75));
    const e = w * w * (3 - 2 * w);
    // Lifted early, as the knee folds, and lowered slowly to land.
    const y = from[1] + (to[1] - from[1]) * e + opts.lift * Math.sin(Math.PI * w ** 0.7) ** 2;
    return { at: [x, y, z], toe: toes(s, push), swing: w };
  };
  const keys = Array.from({ length: n }, (_, k): Pose => {
    const u = k / n;
    // Phase of the left leg's stance middle, where the hips are over it.
    const c = 2 * Math.PI * (u - duty / 2);
    const bob = run ? -0.02 * Math.cos(2 * c) : 0.016 * Math.cos(2 * c);
    const pelvis: V3 = [(run ? 0.008 : 0.018) * Math.cos(c), y0 + STAND - (run ? 0.045 : 0.012) + bob, 0];
    // The left hip leads as the left foot lands, the chest the other way.
    const hips = (run ? 7 : 5) * Math.cos(2 * Math.PI * u);
    const chest = -(run ? 0.6 : 0.4) * hips;
    const torso: V3 = [run ? 8 : 3, chest, 0];
    const f = frameOf(torso);
    const feet = SIDES.map((i) => foot(i, sideSign(i), (u + 0.5 * i) % 1));
    const hands = pair((i, s): V3 => {
      if (opts.arms === "carry") return hang(pelvis, torso, i, 0.26);
      // Each arm swings against its leg: back as that foot lands.
      const sw = rad((run ? 32 : 20) * Math.cos(2 * Math.PI * u) * (i === 0 ? -1 : 1));
      const sh = shoulderOf(pelvis, torso, i);
      return run
        ? add(sh, comb([f.up, -0.3], [f.fwd, 0.12 + Math.sin(sw) * 0.3], [f.left, s * 0.03]))
        : add(sh, mul([s * 0.06, -Math.cos(sw), Math.sin(sw)], ARM * 0.96));
    });
    const pose: Pose = {
      pelvis,
      torso,
      twist: chest - hips,
      hands,
      feet: [feet[0].at, feet[1].at],
      elbowPole: pair((_, s) => [s * 0.2, -0.3, -1]),
      toes: [feet[0].toe, feet[1].toe],
    };
    // A swinging foot hangs from its shin: pointed a little as it leaves the
    // floor, square to the shin by mid-swing, then set level to land.
    const sk = solve(pose);
    const toesNow = SIDES.map((i): V3 => {
      const { toe, swing: w } = feet[i];
      if (w === undefined) return toe;
      const shin = norm(sub(sk.knee[i], sk.ankle[i]));
      const facing = sub(sk.knee[i], mid(sk.hip[i], sk.ankle[i]));
      const square = norm(sub(facing, mul(shin, dot(facing, shin))));
      const a = rad(10) * (1 - smoothstep(0, 0.5, w));
      const hung = sub(mul(square, Math.cos(a)), mul(shin, Math.sin(a)));
      const left = norm(mix(toe, hung, smoothstep(0.1, 0.4, w)));
      return norm(mix(left, toes(sideSign(i), 0), smoothstep(0.5, 0.8, w)));
    });
    // The toes clear the floor they left.
    const lifted = SIDES.map((i): V3 => {
      const { at, swing: w } = feet[i];
      if (w === undefined) return at;
      const short = y0 + A + 0.012 * Math.sin(Math.PI * w) - (at[1] + toesNow[i]![1] * BODY.foot);
      return short > 0 ? [at[0], at[1] + short, at[2]] : at;
    });
    return { ...pose, feet: [lifted[0]!, lifted[1]!], toes: [toesNow[0]!, toesNow[1]!] };
  });
  return { keys, travel: L / duty };
}

function carry(): Motion {
  const { keys, travel } = gait({ stride: 0.26, lift: 0.08, arms: "carry" });
  return loop(keys, 1.15, ["Walk tall", "Walk tall"], { travel, sampled: true });
}

function cardio(p: Params): Motion {
  const machine = str(p, "machine", "treadmill" as "treadmill" | "bike" | "rower" | "elliptical" | "stairs");
  switch (machine) {
    case "bike": {
      const pelvis: V3 = [0, 0.9, -0.05];
      const torso: V3 = [30, 0, 0];
      const keys = Array.from({ length: 12 }, (_, k): Pose => {
        const ph = (k / 12) * Math.PI * 2;
        return {
          pelvis,
          torso,
          head: -25,
          hands: pair((_, s) => [s * 0.2, 1.02, 0.5]),
          feet: pair((i, s) => {
            const a = ph + (i === 0 ? 0 : Math.PI);
            return [s * 0.13, 0.36 + Math.sin(a) * 0.17, 0.33 + Math.cos(a) * 0.17] as V3;
          }),
          kneePole: pair((_, s) => [s * 0.15, 0.3, 1]),
          toes: pair(() => [0, -0.15, 1]),
        };
      });
      return loop(keys, 1, ["Smooth circles", "Smooth circles"]);
    }
    case "rower": {
      const feet = stance(0.12, 0.32, 0.27);
      const toes = pair((): V3 => [0, 0.8, 0.6]);
      const pose = (pz: number, lean: number, arms: "long" | "in"): Pose => {
        const pelvis: V3 = [0, 0.36, pz];
        const torso: V3 = [lean, 0, 0];
        const f = frameOf(torso);
        const chest = chestOf(pelvis, torso);
        const hands = pair((i, s): V3 => {
          if (arms === "in") return local(chest, f, [s * 0.13, -0.27, 0.14]);
          const sh = shoulderOf(pelvis, torso, i);
          return [s * 0.13, sh[1] - 0.12, sh[2] + ARM * 0.95];
        });
        return { pelvis, torso, hands, feet, toes, kneePole: pair((_, s) => [s * 0.15, 1, 0]), elbowPole: pair((_, s) => pole(f, s, -0.5, -1, 0.3)) };
      };
      // The catch (first key) re-tuned (authored) for the ISB knee centre.
      return loop([pose(-0.26, 26, "long"), pose(-0.5, 22, "long"), pose(-0.54, -16, "in"), pose(-0.54, 18, "long"), pose(-0.35, 24, "long")], 2.6, ["Legs, body, arms", "Arms, body, legs"]);
    }
    case "elliptical": {
      const keys = Array.from({ length: 12 }, (_, k): Pose => {
        const ph = (k / 12) * Math.PI * 2;
        return {
          pelvis: [0, 1.22 + Math.sin(ph * 2) * 0.01, -0.05],
          torso: [4, 0, 0],
          hands: pair((i, s) => [s * 0.27, 1.38, 0.24 + 0.1 * Math.sin(ph + (i === 0 ? Math.PI : 0))] as V3),
          feet: pair((i, s) => {
            const a = ph + (i === 0 ? 0 : Math.PI);
            return [s * 0.12, 0.48 + Math.sin(a) * 0.09, 0.1 + Math.cos(a) * 0.18] as V3;
          }),
          toes: pair(() => [0, 0, 1]),
        };
      });
      return loop(keys, 1.3, ["Push and pull", "Push and pull"]);
    }
    case "stairs": {
      const keys = Array.from({ length: 8 }, (_, k): Pose => {
        const ph = (k / 8) * Math.PI * 2;
        const fy = (i: 0 | 1) => 0.42 + 0.11 * Math.sin(ph + (i === 0 ? 0 : Math.PI));
        const py = (fy(0) + fy(1)) / 2 + 0.72;
        return {
          pelvis: [0, py, -0.02],
          torso: [6, 0, 0],
          hands: pair((_, s) => [s * 0.3, py + 0.2, 0.25]),
          feet: pair((i, s) => [s * 0.11, fy(i), 0.16 + 0.06 * Math.cos(ph + (i === 0 ? 0 : Math.PI))] as V3),
          toes: pair(() => [0, 0, 1]),
        };
      });
      return loop(keys, 1.4, ["Steady steps", "Steady steps"]);
    }
    default: {
      const run = bool(p, "run", false);
      return loop(gait({ y0: 0.17, stride: run ? 0.36 : 0.26, lift: run ? 0.2 : 0.08, run }).keys, run ? 0.72 : 1.1, run ? ["Quick, light steps", "Quick, light steps"] : ["Walk tall", "Walk tall"], { sampled: true });
    }
  }
}

/** A rep in one of the DEVICES, fitted to the body (the reference one's kept): the machine leads and the body follows. */
const fitted = new Map<DeviceName, Motion>();
function machine(p: Params, body: Body = BODY): Motion {
  const name = str(p, "device", "legExtension" as DeviceName);
  const device = DEVICES[name] ?? DEVICES.legExtension;
  let m = body === BODY ? fitted.get(name) : undefined;
  if (!m) {
    const { fit: _, ...motion } = deviceMotion(device, body);
    m = motion;
    if (body === BODY) fitted.set(name, m);
  }
  return { ...m, phases: standardPhases("first", cues(p, device.cues), device.tempo) };
}

const PATTERNS: Record<PatternId, (p: Params) => Motion> = {
  squat,
  hinge,
  swing,
  legPress,
  kneeExtension,
  kneeCurl: (p) => kneeExtension({ mode: "curl", ...p }),
  hipAbduction,
  calfRaise,
  kickback,
  hipThrust,
  lunge,
  press,
  overheadPress,
  armArc,
  row,
  pulldown,
  pullUp,
  inverted,
  pushUp,
  elbow,
  dip,
  shrug,
  trunkFlex,
  legRaise,
  twist,
  woodchop,
  plank,
  deadBug,
  mountainClimber,
  burpee,
  thruster,
  carry,
  cardio,
  machine,
};

export const PATTERN_IDS = Object.keys(PATTERNS) as PatternId[];

/** A pattern's motion. Patterns are authored for the reference body; a device fits itself to `body`. */
export function buildMotion(pattern: PatternId, params: Params = {}, body: Body = BODY): Motion {
  return pattern === "machine" ? machine(params, body) : (PATTERNS[pattern] ?? PATTERNS.squat)(params);
}
