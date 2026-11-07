import type { Body } from "./body.js";
import { BODY, sideSign, type Skeleton } from "./rig.js";
import type { Pose, V3 } from "./types.js";
import { add, cross, dot, len, mul, norm, sub } from "./vec.js";

// The skeleton's bones as frames: where each bone is and which way it faces,
// for a solved skeleton. The anatomy layers are authored in these frames and
// the renderer skins the mesh to them.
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
