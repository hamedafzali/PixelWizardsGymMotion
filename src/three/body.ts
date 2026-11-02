import { MUSCLES } from "../muscles.js";
import type { Body } from "../body.js";
import { BODY, sideSign, solve, type Skeleton } from "../rig.js";
import type { Muscle, Pose, V3 } from "../types.js";
import { add, cross, dist, dot, len, mul, norm, sub } from "../vec.js";
import { field, meshField, primDist, refine, type Prim } from "./sdf.js";

// The body is modelled once, in a relaxed A-pose, as a signed distance field:
// bones, muscle bellies and features are ellipsoids and round cones in each
// bone's own frame, smoothly unioned into one skin. Surface nets turn it into
// a mesh, every vertex is weighted to the bones whose shapes it lies on, and
// helper bones at the big joints (half the rotation) keep elbows, knees,
// shoulders and hips from collapsing when they bend.

// ── Bones ──────────────────────────────────────────────────────────────────

export const BONE = {
  torso: 0,
  neck: 1,
  head: 2,
  upper: [3, 4],
  fore: [5, 6],
  hand: [7, 8],
  thigh: [9, 10],
  shin: [11, 12],
  foot: [13, 14],
  /** The torso's shapes all belong to `torso` (the chest); skinning shares them out down the spine. */
  pelvis: 15,
  lumbar: 16,
  scap: [17, 18],
} as const;
export const MAIN_BONES = 19;

/** Helper bones: [parent, child, joint] with the joint read off the skeleton. */
export const HELPERS: { parent: number; child: number; joint: (sk: Skeleton) => V3 }[] = [0, 1].flatMap((i) => [
  { parent: BONE.scap[i], child: BONE.upper[i], joint: (sk: Skeleton) => sk.shoulder[i] },
  { parent: BONE.upper[i], child: BONE.fore[i], joint: (sk: Skeleton) => sk.elbow[i] },
  { parent: BONE.pelvis, child: BONE.thigh[i], joint: (sk: Skeleton) => sk.hip[i] },
  { parent: BONE.thigh[i], child: BONE.shin[i], joint: (sk: Skeleton) => sk.knee[i] },
]);
export const BONE_COUNT = MAIN_BONES + HELPERS.length;

/** Bones whose skin may blend with each bone. */
const NEIGHBOURS: number[][] = [
  [BONE.neck, ...BONE.upper, ...BONE.thigh],
  [BONE.torso, BONE.head],
  [BONE.neck],
  ...[0, 1].map(() => [BONE.torso]),
  ...[0, 1].map((i) => [BONE.upper[i]]),
  [],
  [],
  ...[0, 1].map((i) => [BONE.torso, BONE.shin[i]]),
  ...[0, 1].map((i) => [BONE.thigh[i], BONE.foot[i]]),
  ...[0, 1].map((i) => [BONE.shin[i]]),
];
NEIGHBOURS[BONE.upper[0]].push(BONE.fore[0]);
NEIGHBOURS[BONE.upper[1]].push(BONE.fore[1]);

/** A bone's frame: origin plus x (lateral / figure's left), y (along the bone), z (front). */
export interface BoneFrame {
  o: V3;
  x: V3;
  y: V3;
  z: V3;
}

const perp = (a: V3, axis: V3): V3 => sub(a, mul(axis, dot(a, axis)));

/** Front direction for a bone: the hint, fading to the torso frame as it degenerates. */
export function frontFor(axis: V3, hint: V3, sk: Skeleton): V3 {
  const h = perp(hint, axis);
  const s = len(h);
  const w = Math.min(1, s / 0.04);
  const fb = perp(sk.frame.fwd, axis);
  const fall = len(fb) > 0.15 ? norm(fb) : norm(perp(sk.frame.up, axis));
  const hn = s > 1e-9 ? mul(h, 1 / s) : fall;
  return norm(add(mul(hn, w), mul(fall, 1 - w)));
}

/** Lateral axis for a limb on side `s` (mirrored, so authored shapes mirror too). */
const lateral = (y: V3, z: V3, s: number): V3 => mul(cross(z, y), s);

/** Every main bone's frame for a solved skeleton. Bind pose and animation share this. */
export function boneFrames(sk: Skeleton): BoneFrame[] {
  const f = sk.frame;
  const out: BoneFrame[] = [];
  out[BONE.torso] = { o: sk.pelvis, x: f.left, y: f.up, z: f.fwd };
  // Spine: the pelvis bone carries the hips and glutes, the lumbar bone sits
  // half-way between pelvis and chest, so the bend spreads along the back.
  const pf = sk.pelvisFrame;
  out[BONE.pelvis] = { o: sk.pelvis, x: pf.left, y: pf.up, z: pf.fwd };
  const ly = norm(add(pf.up, f.up));
  const lz = norm(perp(add(pf.fwd, f.fwd), ly));
  out[BONE.lumbar] = { o: sk.pelvis, x: cross(ly, lz), y: ly, z: lz };
  // Shoulder blades: the chest frame, glided with the arm.
  for (const i of [0, 1] as const) out[BONE.scap[i]] = { o: add(sk.pelvis, sk.scap[i]), x: f.left, y: f.up, z: f.fwd };
  const ny = norm(sub(sk.head, sk.chest));
  const nz = frontFor(ny, sk.headFwd, sk);
  out[BONE.neck] = { o: sk.chest, x: cross(ny, nz), y: ny, z: nz };
  const hy = norm(sub(sk.head, sk.neck));
  const hz = frontFor(hy, sk.headFwd, sk);
  out[BONE.head] = { o: sk.head, x: cross(hy, hz), y: hy, z: hz };

  for (const i of [0, 1] as const) {
    const s = sideSign(i);
    const limb = (o: V3, to: V3, hint: V3): BoneFrame => {
      const y = norm(sub(to, o));
      const z = frontFor(y, hint, sk);
      return { o, x: lateral(y, z, s), y, z };
    };
    out[BONE.upper[i]] = limb(sk.shoulder[i], sk.elbow[i], sub(sk.hand[i], sk.elbow[i]));
    const fore = limb(sk.elbow[i], sk.hand[i], sub(sk.shoulder[i], sk.elbow[i]));
    out[BONE.fore[i]] = fore;
    out[BONE.thigh[i]] = limb(sk.hip[i], sk.knee[i], mul(sub(sk.ankle[i], sk.knee[i]), -1));
    out[BONE.shin[i]] = limb(sk.knee[i], sk.ankle[i], mul(sub(sk.hip[i], sk.knee[i]), -1));
    out[BONE.foot[i]] = limb(sk.ankle[i], sk.toe[i], sub(sk.knee[i], sk.ankle[i]));
    out[BONE.hand[i]] = handFrame(sk, i, fore);
  }
  return out;
}

/**
 * The fist turns about the forearm so its grip runs along the bar: towards
 * the other hand, or the forearm's own lateral axis when the hands are close.
 * The palm faces the inside of the elbow, forwards, or away from the head,
 * whichever fits best, so presses, pulldowns and curls all read naturally.
 */
function handFrame(sk: Skeleton, i: 0 | 1, fore: BoneFrame): BoneFrame {
  const s = sideSign(i);
  const y = fore.y;
  const apart = perp(sub(sk.hand[i], sk.hand[1 - i]), y);
  const w = Math.min(1, Math.max(0, (len(apart) - 0.12) / 0.12));
  let g = norm(add(mul(len(apart) > 1e-9 ? norm(apart) : fore.x, w), mul(fore.x, 1 - w)));
  if (len(g) < 1e-6) g = fore.x;
  // Palm normal for this grip axis, and the side it should face.
  let z = norm(cross(g, y));
  const want = add(add(mul(fore.z, 2), sk.frame.fwd), mul(sk.frame.up, -0.7));
  if (dot(z, want) < 0) z = mul(z, -1);
  return { o: sk.hand[i], x: lateral(y, z, s), y, z };
}

/** Relaxed A-pose the body is modelled in, for any body: the reference figure's, scaled to its lengths. */
export function bindPose(body: Body = BODY): Pose {
  const sc = body.scale;
  const hips = body.ankle + body.shin + body.thigh + 0.012 * sc;
  const sy = hips + body.torso - 0.03 * sc;
  const a = (40 * Math.PI) / 180;
  const reach = body.upperArm + body.forearm - 0.03 * sc;
  const hand = (s: number): V3 => [s * (body.shoulderHalf + reach * Math.sin(a)), sy - reach * Math.cos(a), 0.06 * sc];
  // Feet a little wider than the hip joints.
  const foot = (s: number): V3 => [(s * 0.12 * body.hipHalf) / BODY.hipHalf, body.ankle, 0];
  return {
    pelvis: [0, hips, 0],
    torso: [0, 0, 0],
    hands: [hand(1), hand(-1)],
    feet: [foot(1), foot(-1)],
    toes: [
      [0.1, 0, 1],
      [-0.1, 0, 1],
    ],
  };
}

// ── Anatomy ────────────────────────────────────────────────────────────────

/** What a shape paints when it is the nearest one. */
export type Paint = "skin" | "hair" | "shoe" | "sole" | "sock" | "shorts" | "eye" | "iris" | "lips" | "brow" | "flush" | "stubble";
export const PAINTS: Paint[] = ["skin", "hair", "shoe", "sole", "sock", "shorts", "eye", "iris", "lips", "brow", "flush", "stubble"];
export const PAINT_COUNT = PAINTS.length;
const SOCK = PAINTS.indexOf("sock");
const SHORTS = PAINTS.indexOf("shorts");
const SOLE = PAINTS.indexOf("sole");
const HAIR = PAINTS.indexOf("hair");
const BROW = PAINTS.indexOf("brow");
const FLUSH = PAINTS.indexOf("flush");
const STUBBLE = PAINTS.indexOf("stubble");
/**
 * Paints that sit inside other shapes and override the rest: the eye behind
 * its lids wins on its own surface; brows win wherever the skin lies within
 * them (they are buried under the brow ridge).
 */
const INSET: [paint: number, inside: boolean][] = [
  [PAINTS.indexOf("eye"), false],
  [PAINTS.indexOf("iris"), false],
  [PAINTS.indexOf("brow"), true],
];

interface Shape {
  /** Ellipsoid [centre, radii], round cone [a, b, ra, rb] or rounded box [centre, half, round]. */
  e?: [V3, V3];
  c?: [V3, V3, number, number];
  box?: [V3, V3, number];
  k?: number;
  sub?: boolean;
  muscle?: Muscle;
  paint?: Paint;
  /** Torso and head only: also add the mirror image (x → -x). */
  mirror?: boolean;
}

const E = (c: V3, r: V3, o: Omit<Shape, "e"> = {}): Shape => ({ e: [c, r], ...o });
const C = (a: V3, b: V3, ra: number, rb: number, o: Omit<Shape, "c"> = {}): Shape => ({ c: [a, b, ra, rb], ...o });
const M = (s: Shape): Shape => ({ ...s, mirror: true });

// Torso: x = figure's left, y = up from the pelvis centre, z = front.
const TORSO: Shape[] = [
  E([0, 0.0, -0.012], [0.152, 0.1, 0.1], { k: 0.03 }), // pelvis
  E([0, 0.15, 0.0], [0.124, 0.13, 0.086], { k: 0.05 }), // waist
  E([0, 0.33, -0.006], [0.146, 0.172, 0.1], { k: 0.05 }), // ribcage
  C([0.14, 0.44, -0.012], [-0.14, 0.44, -0.012], 0.064, 0.064, { k: 0.04 }), // shoulder girdle
  M(C([0.02, 0.478, 0.058], [0.16, 0.466, 0.02], 0.012, 0.012, { k: 0.016 })), // collarbone
  M(E([0.072, 0.385, 0.07], [0.076, 0.06, 0.042], { k: 0.02, muscle: "chest" })),
  M(C([0.09, 0.405, 0.064], [0.165, 0.43, 0.035], 0.04, 0.028, { k: 0.02, muscle: "chest" })),
  // Rectus abdominis: a flat sheet, three tendinous rows above the navel and
  // a smooth lower belly that tucks into the waistband.
  E([0, 0.2, 0.058], [0.064, 0.14, 0.03], { k: 0.025, muscle: "abs" }),
  E([0, 0.105, 0.064], [0.052, 0.05, 0.022], { k: 0.025, muscle: "abs" }),
  ...[0.168, 0.228, 0.284].map((y, i) =>
    M(E([0.029, y, 0.079 - i * 0.002], [0.028, 0.028 - i * 0.002, 0.011], { k: 0.018, muscle: "abs" })),
  ),
  E([0, 0.118, 0.088], [0.0055, 0.0065, 0.008], { k: 0.007, sub: true }), // navel
  // Serratus: fingers of muscle along the ribs under the armpit.
  ...[0.255, 0.29, 0.325].map((y) => M(C([0.112, y - 0.012, 0.036], [0.13, y + 0.006, 0.0], 0.011, 0.009, { k: 0.016, muscle: "obliques" }))),
  M(E([0.098, 0.17, 0.022], [0.036, 0.095, 0.05], { k: 0.05, muscle: "obliques" })),
  M(E([0.116, 0.315, -0.04], [0.05, 0.13, 0.066], { k: 0.03, muscle: "lats" })),
  M(E([0.075, 0.37, -0.074], [0.075, 0.075, 0.036], { k: 0.025, muscle: "upper back" })),
  M(C([0.012, 0.32, -0.074], [0.1, 0.468, -0.036], 0.034, 0.028, { k: 0.03, muscle: "traps" })),
  M(C([0.035, 0.53, -0.03], [0.14, 0.47, -0.014], 0.03, 0.027, { k: 0.026, muscle: "traps" })),
  M(C([0.032, 0.03, -0.064], [0.032, 0.27, -0.072], 0.03, 0.022, { k: 0.035, muscle: "lower back" })),
  M(E([0.075, -0.055, -0.068], [0.086, 0.092, 0.072], { k: 0.03, muscle: "glutes" })),
  M(E([0.13, 0.0, -0.012], [0.042, 0.07, 0.062], { k: 0.03, muscle: "abductors" })),
  // Spine: a groove between the erectors low down, shallower between the
  // shoulder blades, following the curve of the back.
  ...([
    [0.02, -0.12],
    [0.12, -0.103],
    [0.22, -0.107],
    [0.3, -0.111],
    [0.38, -0.122],
    [0.44, -0.1],
  ] as const)
    .slice(1)
    .map(([y, z], i, a) => {
      const [y0, z0] = i ? a[i - 1] : [0.02, -0.12];
      return C([0, y0, z0], [0, y, z], 0.008, 0.008, { k: 0.012, sub: true });
    }),
];

// Neck: y = chest → head, z = front.
const NECK: Shape[] = [
  C([0, -0.02, -0.006], [0, 0.11, 0.004], 0.053, 0.048, { k: 0.03 }),
  M(C([0.024, 0.0, 0.042], [0.05, 0.12, -0.004], 0.013, 0.012, { k: 0.016 })), // sternocleidomastoid
  E([0, 0.03, -0.034], [0.06, 0.05, 0.03], { k: 0.03, muscle: "traps" }),
  // The muscles up the back of the neck that fill in under the skull.
  M(E([0.018, 0.1, -0.032], [0.026, 0.06, 0.03], { k: 0.03 })),
];

// Head: origin at the centre of the skull, y up, z = face. Built as a skull
// first (vault, brow, cheekbones, jaw), then the soft features on it.
const HEAD: Shape[] = [
  E([0, 0.026, -0.014], [0.0735, 0.09, 0.094], { k: 0.02 }), // vault
  E([0, 0.046, 0.024], [0.06, 0.066, 0.064], { k: 0.03 }), // forehead
  M(E([0.05, 0.004, -0.002], [0.02, 0.03, 0.04], { k: 0.03 })), // temples over the jaw muscle
  // Brow ridge: a bar over both eyes, strongest above the inner corners.
  M(C([0.006, 0.025, 0.085], [0.05, 0.026, 0.068], 0.0075, 0.005, { k: 0.015 })),
  // Cheekbones: the arch from the ear to the prominence under the eye.
  M(C([0.066, -0.004, -0.004], [0.05, -0.012, 0.05], 0.009, 0.011, { k: 0.02 })),
  M(E([0.042, -0.016, 0.062], [0.022, 0.016, 0.018], { k: 0.025 })),
  // Midface and the muzzle of the mouth over the dental arch.
  E([0, -0.026, 0.056], [0.038, 0.032, 0.036], { k: 0.03 }),
  E([0, -0.05, 0.062], [0.029, 0.021, 0.027], { k: 0.02 }),
  // Flesh over the cheeks and under the eyes, so the face is full between its bones.
  M(E([0.032, -0.042, 0.053], [0.018, 0.021, 0.024], { k: 0.025 })),
  E([0, -0.04, 0.077], [0.024, 0.011, 0.019], { k: 0.015 }), // upper lip over the teeth
  M(E([0.033, -0.015, 0.064], [0.019, 0.009, 0.014], { k: 0.02 })),
  // Jaw: ramus down from below the ear to the angle, body forward to the chin.
  M(C([0.05, -0.03, -0.014], [0.047, -0.068, -0.01], 0.009, 0.01, { k: 0.015 })),
  M(C([0.047, -0.068, -0.01], [0.018, -0.091, 0.072], 0.01, 0.011, { k: 0.018 })),
  M(E([0.043, -0.048, 0.008], [0.012, 0.026, 0.024], { k: 0.018 })), // masseter
  E([0, -0.066, 0.03], [0.036, 0.03, 0.045], { k: 0.025 }), // floor of the mouth
  E([0, -0.086, 0.08], [0.02, 0.016, 0.016], { k: 0.015 }), // chin
  M(E([0.009, -0.09, 0.083], [0.01, 0.009, 0.009], { k: 0.01 })), // chin mounds
  // Eyes: a socket carved under the brow, a lid shell with an almond opening
  // cut through it, and the eyeball and iris showing behind.
  M(E([0.032, 0.009, 0.09], [0.017, 0.01, 0.011], { k: 0.012, sub: true })),
  M(E([0.032, 0.0035, 0.0705], [0.0138, 0.0135, 0.0136], { k: 0.005 })), // lids
  M(C([0.019, 0.0105, 0.0835], [0.044, 0.0115, 0.0775], 0.0011, 0.0009, { k: 0.002, sub: true })), // upper lid crease
  M(E([0.032, 0.0028, 0.079], [0.0138, 0.0046, 0.0115], { k: 0.0018, sub: true })), // opening
  M(E([0.032, 0.0035, 0.0705], [0.0124, 0.0124, 0.0124], { k: 0.0012, paint: "eye" })), // eyeball
  M(E([0.0315, 0.003, 0.0818], [0.0058, 0.0058, 0.0016], { k: 0.0006, paint: "iris" })),
  // Brows: hair along the ridge, rising to a peak two thirds out.
  M(C([0.011, 0.0255, 0.0912], [0.034, 0.0315, 0.0892], 0.0032, 0.0026, { k: 0.003, paint: "brow" })),
  M(C([0.034, 0.0315, 0.0892], [0.051, 0.0282, 0.0778], 0.0026, 0.0015, { k: 0.003, paint: "brow" })),
  // Nose: bridge, tip, wings, nostrils.
  C([0, 0.01, 0.087], [0, -0.02, 0.109], 0.0052, 0.0066, { k: 0.008 }),
  E([0, -0.006, 0.093], [0.0115, 0.019, 0.008], { k: 0.012 }), // nose sides
  E([0, -0.025, 0.107], [0.0085, 0.0082, 0.0088], { k: 0.007 }), // tip
  M(E([0.0122, -0.029, 0.0955], [0.0068, 0.0066, 0.0074], { k: 0.006 })), // wings
  E([0, -0.031, 0.104], [0.0036, 0.0045, 0.0055], { k: 0.005 }), // columella
  M(E([0.006, -0.0345, 0.1], [0.0024, 0.0012, 0.0032], { k: 0.003, sub: true })), // nostrils
  // Mouth: philtrum ridges, lips, and the line between them.
  M(C([0.0042, -0.035, 0.0985], [0.0052, -0.0455, 0.098], 0.0016, 0.0018, { k: 0.004 })),
  M(C([0, -0.0474, 0.0962], [0.0215, -0.053, 0.0858], 0.0036, 0.002, { k: 0.006, paint: "lips" })), // upper lip
  M(E([0.0068, -0.0582, 0.0895], [0.011, 0.0044, 0.0045], { k: 0.006, paint: "lips" })), // lower lip
  M(C([0, -0.0522, 0.1005], [0.0205, -0.0531, 0.0885], 0.0011, 0.0006, { k: 0.003, sub: true })), // mouth line
  E([0, -0.0705, 0.0915], [0.015, 0.0026, 0.005], { k: 0.006, sub: true }), // fold under the lip
  // Ears: a shell with a rolled rim and a hollow, tilted back a little.
  M(E([0.0745, -0.004, -0.012], [0.0075, 0.029, 0.017], { k: 0.006 })),
  M(C([0.08, 0.018, -0.002], [0.082, 0.025, -0.015], 0.0033, 0.0035, { k: 0.003 })),
  M(C([0.082, 0.025, -0.015], [0.082, 0.008, -0.029], 0.0035, 0.0035, { k: 0.003 })),
  M(C([0.082, 0.008, -0.029], [0.08, -0.016, -0.024], 0.0035, 0.0035, { k: 0.003 })),
  M(C([0.08, -0.016, -0.024], [0.077, -0.03, -0.013], 0.0035, 0.0058, { k: 0.004 })), // lobe
  M(E([0.081, -0.004, -0.011], [0.0042, 0.012, 0.008], { k: 0.003, sub: true })), // hollow
  // Short hair: a few millimetres over the sides, more on top. Its colour
  // follows HAIRLINE, not this shape.
  E([0, 0.04, -0.017], [0.0775, 0.087, 0.096], { k: 0.012 }),
  E([0, 0.094, 0.03], [0.055, 0.03, 0.044], { k: 0.02 }),
];

/**
 * Where the hair starts on the head, by angle round it (0 = front, 90 = the
 * side, 180 = the back) in degrees → head-local height: across the forehead,
 * back at the temples, down the sideburn, up over the ear, down to the nape.
 */
const HAIRLINE: [deg: number, y: number][] = [
  [0, 0.08],
  [22, 0.077],
  [34, 0.07],
  [46, 0.056],
  [56, 0.038],
  [63, 0.012],
  [69, -0.016],
  [74, -0.016],
  [79, 0.024],
  [88, 0.038],
  [104, 0.038],
  [116, 0.014],
  [128, -0.034],
  [146, -0.06],
  [180, -0.068],
];

/** Where a shaved beard's shadow ends at the top, the same way: from the upper lip, below the cheeks, up to the sideburn. */
const BEARDLINE: [deg: number, y: number][] = [
  [0, -0.035],
  [14, -0.038],
  [24, -0.052],
  [44, -0.046],
  [60, -0.03],
  [72, -0.016],
  [90, -0.03],
  [110, -0.07],
];

function curve(line: [number, number][], deg: number): number {
  for (let i = 1; i < line.length; i++) {
    const [d1, y1] = line[i];
    if (deg <= d1) {
      const [d0, y0] = line[i - 1];
      const t = (deg - d0) / (d1 - d0);
      return y0 + (y1 - y0) * t * t * (3 - 2 * t);
    }
  }
  return line[line.length - 1][1];
}

/** 1 inside the ellipsoid (centre c, radii r), fading to 0 at twice its size. */
function blob(p: V3, c: V3, r: V3): number {
  const q = Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]);
  return 1 - smooth(1, 2, q);
}

// Limbs: y = along the bone from the proximal joint, z = front, x = lateral.
const UPPER_ARM: Shape[] = [
  C([0, 0.0, 0], [0, 0.27, -0.005], 0.05, 0.036, { k: 0.02 }),
  E([0.0, 0.035, 0.022], [0.048, 0.08, 0.042], { k: 0.02, muscle: "shoulders" }),
  E([0.026, 0.04, 0.0], [0.038, 0.085, 0.046], { k: 0.02, muscle: "shoulders" }),
  E([0.0, 0.035, -0.026], [0.045, 0.075, 0.04], { k: 0.02, muscle: "rear delts" }),
  E([0, 0.155, 0.026], [0.034, 0.085, 0.034], { k: 0.02, muscle: "biceps" }),
  E([0.005, 0.13, -0.028], [0.038, 0.1, 0.035], { k: 0.02, muscle: "triceps" }),
  E([0, 0.285, -0.02], [0.028, 0.03, 0.022], { k: 0.02 }), // elbow
];

/** Forearm-local y where the hand takes over (a round section, so twist is invisible). */
export const WRIST = 0.225;

const FOREARM: Shape[] = [
  C([0, 0.0, 0], [0, 0.205, 0], 0.04, 0.027, { k: 0.02 }),
  E([0.0, 0.075, 0.012], [0.04, 0.085, 0.034], { k: 0.02, muscle: "forearms" }),
  E([0.022, 0.06, 0.0], [0.03, 0.08, 0.035], { k: 0.02, muscle: "forearms" }),
  C([0, 0.195, 0], [0, 0.25, 0], 0.0265, 0.0265, { k: 0.01 }), // wrist
];

// Hand: origin at the grip point, y along the forearm, x along the bar, z = palm.
const HAND: Shape[] = (() => {
  const r = 0.026; // finger centreline radius around the bar
  const arc = (deg: number): [number, number] => {
    const t = (deg * Math.PI) / 180;
    return [r * Math.sin(t), -r * Math.cos(t)]; // [y, z]
  };
  const finger = (x: number, reach: number, rad: number): Shape[] => {
    const pts = [0, 70, 150, 150 + reach].map(arc);
    const p = pts.map(([y, z]) => [x, y, z] as V3);
    return [
      E(p[0], [0.0108, 0.0105, 0.011], { k: 0.008 }), // knuckle
      C(p[0], p[1], rad, rad * 0.98, { k: 0.008 }),
      C(p[1], p[2], rad * 0.98, rad * 0.94, { k: 0.008 }),
      C(p[2], p[3], rad * 0.94, rad * 0.84, { k: 0.007 }),
    ];
  };
  return [
    C([0, -0.088, 0], [0, -0.06, -0.008], 0.0265, 0.025, { k: 0.016 }),
    { box: [[0, -0.034, -0.028], [0.031, 0.03, 0.003], 0.011], k: 0.016 },
    E([0.002, -0.036, -0.032], [0.04, 0.038, 0.013], { k: 0.012 }), // domed back of the hand
    E([-0.03, -0.045, -0.018], [0.02, 0.03, 0.016], { k: 0.015 }), // thumb pad
    // Fingers packed side by side, as in a real grip: no gaps between them.
    ...finger(-0.03, 62, 0.0104),
    ...finger(-0.01, 72, 0.0108),
    ...finger(0.01, 66, 0.0105),
    ...finger(0.029, 50, 0.0095),
    // Flesh between the curled fingers, so the joints meet without pockets.
    // Straight phalanges sag inside the arc between joints; pad each span
    // back out to it so the wrap reads as round flesh, not a polygon.
    ...[35, 110].map((deg) => {
      const [y, z] = arc(deg);
      return C([-0.029, y, z], [0.028, y, z], 0.0094, 0.0086, { k: 0.008 });
    }),
    C([-0.04, -0.05, -0.024], [-0.048, -0.014, 0.0], 0.013, 0.011, { k: 0.012 }), // thumb
    C([-0.048, -0.014, 0.0], [-0.028, 0.002, 0.03], 0.011, 0.0095, { k: 0.01 }),
  ];
})();

const THIGH: Shape[] = [
  C([0.005, -0.01, -0.005], [0, 0.42, 0.0], 0.08, 0.053, { k: 0.025 }),
  E([0.0, 0.2, 0.04], [0.05, 0.16, 0.045], { k: 0.025, muscle: "quads" }),
  E([0.04, 0.21, 0.01], [0.048, 0.17, 0.05], { k: 0.025, muscle: "quads" }),
  E([-0.03, 0.33, 0.028], [0.03, 0.058, 0.032], { k: 0.02, muscle: "quads" }),
  E([0.0, 0.2, -0.04], [0.058, 0.16, 0.048], { k: 0.025, muscle: "hamstrings" }),
  E([-0.036, 0.15, 0.0], [0.045, 0.15, 0.052], { k: 0.025, muscle: "adductors" }),
  E([0.06, 0.04, 0.02], [0.03, 0.07, 0.04], { k: 0.025, muscle: "abductors" }),
  C([0, 0.4, -0.006], [0, 0.47, -0.006], 0.043, 0.041, { k: 0.025 }), // knee
  E([0, 0.432, 0.036], [0.024, 0.028, 0.016], { k: 0.018 }), // kneecap
];

const SHIN: Shape[] = [
  C([0, 0.0, -0.005], [0, 0.4, -0.004], 0.048, 0.028, { k: 0.02 }),
  E([-0.02, 0.13, -0.035], [0.033, 0.085, 0.036], { k: 0.02, muscle: "calves" }),
  E([0.02, 0.11, -0.03], [0.03, 0.075, 0.032], { k: 0.02, muscle: "calves" }),
  E([0, 0.22, -0.02], [0.042, 0.1, 0.03], { k: 0.025, muscle: "calves" }),
  E([0.015, 0.15, 0.025], [0.022, 0.1, 0.02], { k: 0.02 }), // tibialis
  E([0.022, 0.41, 0], [0.011, 0.014, 0.011], { k: 0.012 }), // ankle bones
  E([-0.024, 0.4, 0], [0.014, 0.016, 0.014], { k: 0.012 }),
];

// Foot: y = heel → toe, z = up from the ankle, x = lateral. The sole is at z = -0.08.
const FOOT: Shape[] = [
  E([0, -0.035, -0.04], [0.037, 0.046, 0.042], { k: 0.02, paint: "shoe" }), // heel
  C([0, 0.0, -0.025], [-0.005, 0.15, -0.05], 0.042, 0.027, { k: 0.025, paint: "shoe" }),
  E([-0.006, 0.155, -0.056], [0.043, 0.056, 0.025], { k: 0.02, paint: "shoe" }), // toe box
  C([0, -0.012, -0.02], [0, 0.0, 0.018], 0.04, 0.035, { k: 0.02, paint: "shoe" }), // collar
  // Sole: a thick heel and thinner forefoot following the upper's outline,
  // rounded at both ends, with a little toe spring. Painted by height (SOLE_TOP).
  { box: [[0, -0.025, -0.071], [0.026, 0.04, 0.002], 0.009], k: 0.015, paint: "shoe" },
  { box: [[-0.005, 0.08, -0.074], [0.031, 0.1, 0.0], 0.008], k: 0.015, paint: "shoe" },
  E([0, -0.05, -0.07], [0.035, 0.03, 0.011], { k: 0.015, paint: "shoe" }), // heel
  E([-0.006, 0.178, -0.07], [0.039, 0.034, 0.009], { k: 0.015, paint: "shoe" }), // toe
  // Tongue; the laces are painted across it (LACES).
  C([0, 0.018, 0.02], [-0.003, 0.085, -0.002], 0.016, 0.014, { k: 0.012, paint: "shoe" }),
];

// ── Building ───────────────────────────────────────────────────────────────

interface Meta {
  bone: number;
  muscle: number; // index into MUSCLES, or -1
  paint: number; // index into PAINTS
}

function place(f: BoneFrame, p: V3, flip = 1): V3 {
  return add(f.o, add(add(mul(f.x, p[0] * flip), mul(f.y, p[1])), mul(f.z, p[2])));
}

function toPrims(shapes: Shape[], bone: number, f: BoneFrame, prims: Prim[], meta: Meta[]) {
  for (const s of shapes)
    for (const flip of s.mirror ? [1, -1] : [1]) {
      const m: Meta = {
        bone,
        muscle: s.muscle ? MUSCLES.indexOf(s.muscle) : -1,
        paint: PAINTS.indexOf(s.paint ?? "skin"),
      };
      const k = s.k ?? 0.02;
      const tag = meta.length;
      const ax: [V3, V3, V3] = [mul(f.x, flip), f.y, f.z];
      if (s.e) prims.push({ kind: 0, c: place(f, s.e[0], flip), r: s.e[1], ax, k, sub: s.sub, tag });
      else if (s.c)
        prims.push({ kind: 1, a: place(f, s.c[0], flip), b: place(f, s.c[1], flip), ra: s.c[2], rb: s.c[3], k, sub: s.sub, tag });
      else if (s.box) prims.push({ kind: 2, c: place(f, s.box[0], flip), h: s.box[1], ax, round: s.box[2], k, sub: s.sub, tag });
      meta.push(m);
    }
}

/** Local coordinates of world point `p` in frame `f`. */
const toLocal = (f: BoneFrame, p: V3): V3 => {
  const d = sub(p, f.o);
  return [dot(d, f.x), dot(d, f.y), dot(d, f.z)];
};

export interface BodyMesh {
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  /** Per vertex, how much of each of PAINTS shows (PAINT_COUNT weights summing to 1). */
  paints: Float32Array;
  /** Up to two muscles per vertex: [muscle index or 255, weight] × 2. */
  muscleA: Uint8Array;
  weightA: Float32Array;
  muscleB: Uint8Array;
  weightB: Float32Array;
  /**
   * Muscle flex, baked: per vertex up to two channels (FLEX_CHANNELS, or 255)
   * and for each the offset of the flexed surface along the normal (w) plus
   * the change in normal (xyz). The figure scales them by each channel's
   * activation every frame.
   */
  flexChannel: Uint8Array;
  flexA: Float32Array;
  flexB: Float32Array;
  bind: BoneFrame[];
  bindSkeleton: Skeleton;
}

/** One flex channel per muscle and side: `muscle * 2 + side` (side 0 = the figure's left, +x). */
export const FLEX_CHANNELS = MUSCLES.length * 2;

const SIGMA = 0.02;

/** Where the cloth ends, in bone-local y: torso (waistband), thigh (shorts), shin (sock cuff). */
const HEM = { waist: 0.07, thigh: 0.17, sock: 0.355 };
/** Height in the foot frame where the sole's sidewall meets the upper. */
const SOLE_TOP = -0.062;
/** Laces across the tongue in the foot frame: rows along y, half-width in x, and the band's half-thickness. */
const LACES = { rows: [0.03, 0.047, 0.064, 0.081], half: 0.017, band: 0.0028 };

/** Models, meshes and weights the body. Takes a few hundred milliseconds; cache the result. */
export function buildBody(cell = 0.0065): BodyMesh {
  const bindSkeleton = solve(bindPose());
  const bind = boneFrames(bindSkeleton);
  const prims: Prim[] = [];
  const meta: Meta[] = [];
  toPrims(TORSO, BONE.torso, bind[BONE.torso], prims, meta);
  toPrims(NECK, BONE.neck, bind[BONE.neck], prims, meta);
  toPrims(HEAD, BONE.head, bind[BONE.head], prims, meta);
  for (const i of [0, 1] as const) {
    toPrims(UPPER_ARM, BONE.upper[i], bind[BONE.upper[i]], prims, meta);
    toPrims(FOREARM, BONE.fore[i], bind[BONE.fore[i]], prims, meta);
    toPrims(HAND, BONE.hand[i], bind[BONE.hand[i]], prims, meta);
    toPrims(THIGH, BONE.thigh[i], bind[BONE.thigh[i]], prims, meta);
    toPrims(SHIN, BONE.shin[i], bind[BONE.shin[i]], prims, meta);
    toPrims(FOOT, BONE.foot[i], bind[BONE.foot[i]], prims, meta);
  }

  // The face and hands carry features of a few millimetres, finer than the
  // grid; split the triangles there and pull the new points onto the surface.
  const head = bind[BONE.head];
  const hands = [0, 1].map((i) => bind[BONE.hand[i]]);
  const detail = (x: number, y: number, z: number) => {
    const p: V3 = [x, y, z];
    const h = toLocal(head, p);
    if (Math.hypot(h[0], h[1] - 0.0, h[2] + 0.01) < 0.13) {
      const face = h[2] > 0.035 && h[1] < 0.045 && h[1] > -0.112;
      const ear = Math.abs(h[0]) > 0.06 && h[1] < 0.035 && h[2] < 0.01;
      return face || ear ? 0.0016 : 0.0035;
    }
    for (const f of hands) if (Math.hypot(...toLocal(f, p)) < 0.1) return 0.0028;
    // Feet: laces across the instep, and the sole's top edge.
    for (const i of [0, 1] as const) {
      const l = toLocal(bind[BONE.foot[i]], p);
      if (l[2] > -0.02 && Math.abs(l[0]) < LACES.half + 0.004 && LACES.rows.some((y) => Math.abs(l[1] - y) < LACES.band + 0.003)) return 0.0022;
      if (Math.abs(l[2] - SOLE_TOP) < 0.004 && l[1] > -0.1 && l[1] < 0.23) return 0.0032;
    }
    // Hems: fine enough for the cloth edge to be a clean line with a lip.
    const t = toLocal(bind[BONE.torso], p);
    if (Math.abs(t[1] - HEM.waist) < 0.018 && Math.hypot(t[0], t[2]) < 0.2) return 0.0022;
    for (const i of [0, 1] as const) {
      const l = toLocal(bind[BONE.thigh[i]], p);
      if (Math.abs(l[1] - HEM.thigh) < 0.016 && Math.hypot(l[0], l[2]) < 0.12) return 0.0022;
      const c = toLocal(bind[BONE.shin[i]], p);
      if (Math.abs(c[1] - HEM.sock) < 0.014 && Math.hypot(c[0], c[2]) < 0.08) return 0.0022;
    }
    return Infinity;
  };
  const m = refine(prims, meshField(prims, cell), detail, 3);
  const nv = m.position.length / 3;
  const skinIndex = new Uint16Array(nv * 4);
  const skinWeight = new Float32Array(nv * 4);
  const paints = new Float32Array(nv * PAINT_COUNT);
  const paintDist = new Float64Array(PAINT_COUNT);
  const insetDist = new Float64Array(INSET.length);
  const muscleA = new Uint8Array(nv).fill(255);
  const muscleB = new Uint8Array(nv).fill(255);
  const weightA = new Float32Array(nv);
  const weightB = new Float32Array(nv);
  const boneDist = new Float64Array(MAIN_BONES);
  const muscleW = new Float64Array(MUSCLES.length);
  const helperOf = new Map(HELPERS.map((h, i) => [h.parent * 100 + h.child, MAIN_BONES + i]));

  const hem: number[] = [];
  for (let v = 0; v < nv; v++) {
    const p: V3 = [m.position[v * 3], m.position[v * 3 + 1], m.position[v * 3 + 2]];
    boneDist.fill(Infinity);
    paintDist.fill(Infinity);
    insetDist.fill(Infinity);
    muscleW.fill(0);
    let best = Infinity;
    let owner = 0;
    for (const i of m.near(v)) {
      const s = prims[i];
      if (s.sub) continue;
      const d = primDist(s, p[0], p[1], p[2]);
      const mt = meta[s.tag];
      if (d < boneDist[mt.bone]) boneDist[mt.bone] = d;
      if (d < paintDist[mt.paint]) paintDist[mt.paint] = d;
      const ins = INSET.findIndex(([j]) => j === mt.paint);
      if (ins >= 0) {
        const e = INSET[ins][1] ? Math.max(d, 0) : Math.abs(d);
        if (e < insetDist[ins]) insetDist[ins] = e;
      }
      if (d < best) {
        best = d;
        owner = s.tag;
      }
      if (mt.muscle >= 0) {
        const w = 1 - smooth(0.002, 0.016, d);
        if (w > muscleW[mt.muscle]) muscleW[mt.muscle] = w;
      }
    }
    const om = meta[owner];
    let ob = om.bone;

    // The hand takes over at the wrist, a hard cut on a round section.
    for (const i of [0, 1] as const)
      if (ob === BONE.fore[i] || ob === BONE.hand[i]) ob = toLocal(bind[BONE.fore[i]], p)[1] > WRIST ? BONE.hand[i] : BONE.fore[i];

    // Gaussian falloff on how far the vertex is from each candidate bone's own shapes.
    const cands = [ob, ...NEIGHBOURS[ob]];
    const dmin = Math.min(...cands.map((b) => boneDist[b]));
    let ws: [number, number][] = cands
      .map((b) => [b, Math.exp(-(((boneDist[b] - dmin) / SIGMA) ** 2))] as [number, number])
      .filter(([, w]) => w > 1e-3);
    if (!ws.length) ws = [[ob, 1]];

    // The torso's share goes down the spine by height (pelvis → lower back →
    // rib cage), and round each shoulder to its blade.
    const ti = ws.findIndex(([b]) => b === BONE.torso);
    if (ti >= 0) {
      const w = ws[ti][1];
      ws.splice(ti, 1);
      const y = toLocal(bind[BONE.torso], p)[1];
      const wp = 1 - smooth(-0.01, 0.14, y);
      const wc = smooth(0.15, 0.3, y);
      let chest = w * wc;
      for (const i of [0, 1] as const) {
        const ws_ = chest * (1 - smooth(0.07, 0.18, dist(p, bindSkeleton.shoulder[i])));
        if (ws_ > 1e-3) ws.push([BONE.scap[i], ws_]);
        chest -= ws_;
      }
      for (const [b, x] of [
        [BONE.pelvis, w * wp],
        [BONE.lumbar, w * (1 - wp - wc)],
        [BONE.torso, chest],
      ] as const)
        if (x > 1e-3) ws.push([b, x]);
    }

    // Split parent/child pairs across their helper: (1-s)², 2s(1-s), s².
    for (const [key, hb] of helperOf) {
      const pa = ws.find(([b]) => b === Math.floor(key / 100));
      const ch = ws.find(([b]) => b === key % 100);
      if (!pa || !ch) continue;
      const t = pa[1] + ch[1];
      const s = ch[1] / t;
      pa[1] = t * (1 - s) ** 2;
      ch[1] = t * s * s;
      ws.push([hb, t * 2 * s * (1 - s)]);
    }
    ws.sort((a, b) => b[1] - a[1]);
    ws = ws.slice(0, 4);
    const total = ws.reduce((a, [, w]) => a + w, 0);
    ws.forEach(([b, w], j) => {
      skinIndex[v * 4 + j] = b;
      skinWeight[v * 4 + j] = w / total;
    });

    // Paint: a soft-min over the nearest shapes of each paint, so edges
    // between skin, hair, shoe and sole blend over a millimetre or two rather
    // than following the meshing grid. Shorts and socks then cover the skin
    // share by region.
    const pw = paints.subarray(v * PAINT_COUNT, (v + 1) * PAINT_COUNT);
    // Inset paints show only through their own rule below, so the white of
    // the eye never bleeds onto the lids a millimetre over it.
    for (const [j] of INSET) if (j !== BROW) paintDist[j] = Infinity;
    const shoeDist = paintDist[PAINTS.indexOf("shoe")];
    const dm = Math.min(...paintDist);
    let sum = 0;
    for (let j = 0; j < PAINT_COUNT; j++) sum += pw[j] = paintDist[j] < Infinity ? Math.exp(-(paintDist[j] - dm) / 0.0012) : 0;
    for (let j = 0; j < PAINT_COUNT; j++) pw[j] /= sum;
    INSET.forEach(([j], i) => {
      const w = 1 - smooth(0.0001, 0.0004, insetDist[i]);
      for (let k = 0; k < PAINT_COUNT; k++) pw[k] *= 1 - w;
      pw[j] += w;
    });
    // Head: hair above the hairline, with a soft edge; a flush over the
    // cheeks, nose and ears; a shaved beard's shadow below the beard line,
    // fading down the throat.
    if (ob === BONE.head || ob === BONE.neck) {
      const h = toLocal(bind[BONE.head], p);
      const ax: V3 = [Math.abs(h[0]), h[1], h[2]];
      const deg = (Math.atan2(ax[0], h[2]) * 180) / Math.PI;
      const tone = (j: number, w: number) => {
        pw[j] += pw[0] * w;
        pw[0] *= 1 - w;
      };
      tone(HAIR, smooth(-0.0025, 0.0025, h[1] - curve(HAIRLINE, deg)));
      tone(STUBBLE, 0.45 * smooth(-0.008, 0.008, curve(BEARDLINE, deg) - h[1]) * smooth(-0.15, -0.115, h[1]) * (1 - smooth(100, 115, deg)));
      tone(FLUSH, 0.3 * Math.max(blob(ax, [0.042, -0.022, 0.066], [0.02, 0.014, 0.02]), blob(ax, [0, -0.024, 0.104], [0.012, 0.01, 0.01]), blob(ax, [0.08, -0.004, -0.012], [0.008, 0.026, 0.018])));
    }
    // Shorts: below the waistband, and above the hem on whichever thigh is
    // near. Socks: below their cuff. Both are cloth over the skin, so they
    // stand a little proud of it and end in a small lip.
    let rw = 0;
    let rp = SHORTS;
    const below = 1 - smooth(HEM.waist - 0.0015, HEM.waist + 0.0015, toLocal(bind[BONE.torso], p)[1]);
    // One hem per side, picked by which leg the point sits over, so the
    // hemline never steps where vertex ownership changes.
    let legs = 0;
    if (ob === BONE.torso || ob === BONE.thigh[0] || ob === BONE.thigh[1]) {
      const side = Math.abs(p[0] - bind[BONE.thigh[0]].o[0]) <= Math.abs(p[0] - bind[BONE.thigh[1]].o[0]) ? 0 : 1;
      legs = 1 - smooth(HEM.thigh - 0.0015, HEM.thigh + 0.0015, toLocal(bind[BONE.thigh[side]], p)[1]);
    }
    rw = below * legs;
    for (const i of [0, 1] as const)
      if (ob === BONE.shin[i] || ob === BONE.foot[i]) {
        const sock = smooth(HEM.sock - 0.0015, HEM.sock + 0.0015, toLocal(bind[BONE.shin[i]], p)[1]);
        if (sock > rw) {
          rw = sock;
          rp = SOCK;
        }
      }
    // Skin that lies on the shoe's surface (where the collar and tongue meet
    // the ankle) is shoe, not sock.
    const onShoe = 1 - smooth(0.0008, 0.0025, shoeDist);
    pw[PAINTS.indexOf("shoe")] += pw[0] * onShoe;
    pw[0] *= 1 - onShoe;
    pw[rp] += pw[0] * rw;
    pw[0] *= 1 - rw;
    for (const i of [0, 1] as const)
      if (ob === BONE.foot[i]) {
        const SHOE = PAINTS.indexOf("shoe");
        const w = 1 - smooth(SOLE_TOP - 0.0008, SOLE_TOP + 0.0008, toLocal(bind[BONE.foot[i]], p)[2]);
        pw[SOLE] += pw[SHOE] * w;
        pw[SHOE] *= 1 - w;
        // Laces: crossed bands over the tongue, white like the sole.
        const l = toLocal(bind[BONE.foot[i]], p);
        if (l[2] > -0.02 && Math.abs(l[0] + 0.002) < LACES.half + 0.002) {
          let d = Infinity;
          for (const y of LACES.rows) d = Math.min(d, Math.abs(l[1] - y));
          const lw = (1 - smooth(LACES.band - 0.0007, LACES.band + 0.0007, d)) * (1 - smooth(LACES.half - 0.002, LACES.half, Math.abs(l[0] + 0.002)));
          pw[SOLE] += pw[SHOE] * lw;
          pw[SHOE] *= 1 - lw;
        }
      }
    const lift = pw[SHORTS] * 0.0028 + pw[SOCK] * 0.0012;
    for (let j = 0; j < 3; j++) m.position[v * 3 + j] += m.normal[v * 3 + j] * lift;
    if (rw > 0 && rw < 1) hem.push(v);


    // The two strongest muscles under this vertex.
    let a = -1;
    let b = -1;
    for (let j = 0; j < muscleW.length; j++) {
      if (muscleW[j] <= 0) continue;
      if (a < 0 || muscleW[j] > muscleW[a]) {
        b = a;
        a = j;
      } else if (b < 0 || muscleW[j] > muscleW[b]) b = j;
    }
    if (a >= 0) {
      muscleA[v] = a;
      weightA[v] = muscleW[a];
    }
    if (b >= 0) {
      muscleB[v] = b;
      weightB[v] = muscleW[b];
    }
  }

  // The lip at each hem is a real step now; shade it from the geometry.
  hemNormals(m.position, m.normal, m.index, hem);
  const flex = bakeFlex(prims, meta, m.position, m.normal, (v) => m.near(v));

  return {
    position: m.position,
    normal: m.normal,
    index: m.index,
    skinIndex,
    skinWeight,
    paints,
    muscleA,
    weightA,
    muscleB,
    weightB,
    ...flex,
    bind,
    bindSkeleton,
  };
}

/**
 * A working muscle shortens and thickens: its bellies grow across the bone
 * (by up to 16%, capped in millimetres for the big ones) and shrink along it.
 * For every vertex near a muscle this finds where the skin moves to with that
 * muscle flexed, and how its normal turns, so the shader only has to scale
 * the offsets.
 */
function flexed(s: Prim): Prim {
  const grow = (r: number) => r + Math.min(r * 0.16, 0.0065);
  if (s.kind === 0) return { ...s, r: [grow(s.r[0]), s.r[1] * 0.9, grow(s.r[2])] };
  if (s.kind === 1) return { ...s, ra: grow(s.ra), rb: grow(s.rb) };
  return s;
}

function bakeFlex(
  prims: Prim[],
  meta: Meta[],
  pos: Float32Array,
  nor: Float32Array,
  near: (v: number) => readonly number[],
): Pick<BodyMesh, "flexChannel" | "flexA" | "flexB"> {
  const nv = pos.length / 3;
  const P = prims.length;
  const all = [...prims, ...prims.map((s, i) => (meta[s.tag].muscle >= 0 && !s.sub ? flexed(s) : prims[i]))];
  const flexChannel = new Uint8Array(nv * 2).fill(255);
  const flexA = new Float32Array(nv * 4);
  const flexB = new Float32Array(nv * 4);
  const e = 0.0015;
  const found: number[] = [];
  const list: number[] = [];
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3];
    const y = pos[v * 3 + 1];
    const z = pos[v * 3 + 2];
    const ids = near(v);
    found.length = 0;
    for (const i of ids) {
      const mu = meta[prims[i].tag].muscle;
      if (mu >= 0 && !prims[i].sub && !found.includes(mu) && primDist(prims[i], x, y, z) < 0.03) found.push(mu);
    }
    if (!found.length) continue;
    const d0 = field(prims, ids, x, y, z);
    const nx = nor[v * 3];
    const ny = nor[v * 3 + 1];
    const nz = nor[v * 3 + 2];
    const side = x >= 0 ? 0 : 1;
    let best: [number, number, number, number, number][] = [];
    for (const mu of found) {
      list.length = 0;
      for (const i of ids) list.push(meta[prims[i].tag].muscle === mu ? i + P : i);
      const f = (a: number, b: number, c: number) => field(all, list, a, b, c);
      // Two Newton steps along the normal onto the flexed surface.
      let t = d0 - f(x, y, z);
      t -= f(x + nx * t, y + ny * t, z + nz * t) - d0;
      t = Math.min(0.009, Math.max(-0.003, t));
      if (Math.abs(t) < 1e-4) continue;
      const px = x + nx * t;
      const py = y + ny * t;
      const pz = z + nz * t;
      const a = f(px + e, py - e, pz - e);
      const b = f(px - e, py - e, pz + e);
      const c = f(px - e, py + e, pz - e);
      const d = f(px + e, py + e, pz + e);
      let gx = a - b - c + d;
      let gy = -a - b + c + d;
      let gz = -a + b - c + d;
      const gl = Math.hypot(gx, gy, gz) || 1;
      gx /= gl;
      gy /= gl;
      gz /= gl;
      best.push([mu * 2 + side, gx - nx, gy - ny, gz - nz, t]);
    }
    best = best.sort((p, q) => Math.abs(q[4]) - Math.abs(p[4])).slice(0, 2);
    best.forEach(([ch, ...o], j) => {
      flexChannel[v * 2 + j] = ch;
      (j ? flexB : flexA).set(o, v * 4);
    });
  }
  return { flexChannel, flexA, flexB };
}

// ── Other bodies ─────────────────────────────────────────────────────────────

/** The bones that carry the trunk's shapes; they share the torso's fit. */
const TRUNK: number[] = [BONE.torso, BONE.pelvis, BONE.lumbar, ...BONE.scap];

/**
 * The reference mesh fitted to another body, in that body's own bind pose.
 * Each vertex follows its bones from the reference bind to the body's:
 * stretched along a bone by the ratio of the segment lengths and across it
 * by the body's scale (the trunk widens from the hips' ratio to the
 * shoulders'), so a long-legged or broad-shouldered body gets long legs or
 * broad shoulders rather than a stretched figure. The topology, weights and
 * paints are shared with `base`.
 */
export function fitBody(base: BodyMesh, body: Body): BodyMesh {
  const bindSkeleton = solve(bindPose(body), body);
  const bind = boneFrames(bindSkeleton);
  const r = (k: "torso" | "neck" | "head" | "upperArm" | "forearm" | "thigh" | "shin" | "foot" | "ankle" | "hipHalf" | "shoulderHalf") => body[k] / BODY[k];
  const g = body.scale;
  // Per main bone: scale across (x), along (y) and front-to-back (z) its frame.
  const across: V3[] = [];
  across[BONE.torso] = [g, r("torso"), g];
  across[BONE.neck] = [g, r("neck"), g];
  across[BONE.head] = [r("head"), r("head"), r("head")];
  for (const i of [0, 1]) {
    across[BONE.upper[i]] = [g, r("upperArm"), g];
    across[BONE.fore[i]] = [g, r("forearm"), g];
    across[BONE.hand[i]] = [g, g, g];
    across[BONE.thigh[i]] = [g, r("thigh"), g];
    across[BONE.shin[i]] = [g, r("shin"), g];
    // The foot's z points up its instep: the sole sits the ankle's height below.
    across[BONE.foot[i]] = [g, r("foot"), r("ankle")];
  }
  const from = base.bind;
  const trunk = from[BONE.torso];
  const reach = BODY.torso;
  const [hipW, shoulderW] = [r("hipHalf"), r("shoulderHalf")];
  // Where bone `b` takes reference point `p` (and how it turns normal `n`).
  const move = (b: number, p: V3, n: V3, out: { p: V3; n: V3 }) => {
    const k = TRUNK.includes(b) ? BONE.torso : b;
    const f = k === BONE.torso ? trunk : from[k];
    const t = bind[k];
    const l = toLocal(f, p);
    const s: V3 = [...across[k]];
    if (k === BONE.torso) s[0] = hipW + (shoulderW - hipW) * Math.min(1, Math.max(0, l[1] / reach));
    const ln = [dot(n, f.x) / s[0], dot(n, f.y) / s[1], dot(n, f.z) / s[2]];
    out.p = add(t.o, add(add(mul(t.x, l[0] * s[0]), mul(t.y, l[1] * s[1])), mul(t.z, l[2] * s[2])));
    out.n = add(add(mul(t.x, ln[0]), mul(t.y, ln[1])), mul(t.z, ln[2]));
  };
  const nv = base.position.length / 3;
  const position = new Float32Array(nv * 3);
  const normal = new Float32Array(nv * 3);
  const flexA = base.flexA.slice();
  const flexB = base.flexB.slice();
  const a = { p: [0, 0, 0] as V3, n: [0, 0, 0] as V3 };
  const c = { p: [0, 0, 0] as V3, n: [0, 0, 0] as V3 };
  for (let v = 0; v < nv; v++) {
    const p: V3 = [base.position[v * 3], base.position[v * 3 + 1], base.position[v * 3 + 2]];
    const n: V3 = [base.normal[v * 3], base.normal[v * 3 + 1], base.normal[v * 3 + 2]];
    let q: V3 = [0, 0, 0];
    let m: V3 = [0, 0, 0];
    for (let j = 0; j < 4; j++) {
      const w = base.skinWeight[v * 4 + j];
      if (!w) continue;
      const b = base.skinIndex[v * 4 + j];
      if (b < MAIN_BONES) move(b, p, n, a);
      else {
        // A helper sits half-way between its two bones.
        const h = HELPERS[b - MAIN_BONES];
        move(h.parent, p, n, a);
        move(h.child, p, n, c);
        a.p = mul(add(a.p, c.p), 0.5);
        a.n = add(norm(a.n), norm(c.n));
      }
      q = add(q, mul(a.p, w));
      m = add(m, mul(norm(a.n), w));
    }
    position.set(q, v * 3);
    normal.set(norm(m), v * 3);
    // Flexed muscles bulge in proportion.
    flexA[v * 4 + 3] *= g;
    flexB[v * 4 + 3] *= g;
  }
  return { ...base, position, normal, flexA, flexB, bind, bindSkeleton };
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Recomputes the normals of `verts` (and their neighbours) from the faces around them. */
function hemNormals(pos: Float32Array, nor: Float32Array, index: Uint32Array, verts: number[]) {
  const nv = pos.length / 3;
  const mark = new Uint8Array(nv);
  for (const v of verts) mark[v] = 1;
  for (let t = 0; t < index.length; t += 3)
    if (mark[index[t]] === 1 || mark[index[t + 1]] === 1 || mark[index[t + 2]] === 1)
      for (let j = 0; j < 3; j++) if (!mark[index[t + j]]) mark[index[t + j]] = 2;
  const acc = new Float64Array(nv * 3);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    if (!mark[a] && !mark[b] && !mark[c]) continue;
    const ux = pos[b * 3] - pos[a * 3];
    const uy = pos[b * 3 + 1] - pos[a * 3 + 1];
    const uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const wx = pos[c * 3] - pos[a * 3];
    const wy = pos[c * 3 + 1] - pos[a * 3 + 1];
    const wz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    for (const v of [a, b, c]) for (let j = 0; j < 3; j++) acc[v * 3 + j] += n[j];
  }
  for (let v = 0; v < nv; v++) {
    if (mark[v] !== 1) continue;
    const l = Math.hypot(acc[v * 3], acc[v * 3 + 1], acc[v * 3 + 2]);
    // Keep the winding's sign agreeing with the field normal.
    const s = acc[v * 3] * nor[v * 3] + acc[v * 3 + 1] * nor[v * 3 + 1] + acc[v * 3 + 2] * nor[v * 3 + 2] < 0 ? -1 : 1;
    if (l > 0) for (let j = 0; j < 3; j++) nor[v * 3 + j] = (s * acc[v * 3 + j]) / l;
  }
}
