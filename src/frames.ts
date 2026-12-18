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

/**
 * The limbs' content (the shapes, landmarks and records written in a limb
 * bone's frame) was authored about the rig's earlier joints. The knee and
 * elbow now sit at the ISB joint centres instead: the midpoint of the femoral
 * epicondyles (Wu et al. 2002) and of the humeral epicondyles (Wu et al.
 * 2005). Each limb frame therefore carries a fixed rigid transform of its
 * content, so the bones keep their shape and only the joints move.
 * Tests tie these points to the kneeCentre and elbowCentre landmarks.
 */
export const JOINT_CONTENT = {
  /** Knee centre in the thigh's content, metres on the reference figure. */
  kneeInThigh: [-0.0015, 0.4125, -0.009] as V3,
  /** The same point in the shin's content, at the reference figure's bind pose (measured). */
  kneeInShin: [-0.0015, -0.02418, -0.01589] as V3,
  /** Elbow centre in the upper arm's content. */
  elbowInUpper: [-0.0055, 0.274, -0.005] as V3,
  /** The same point in the forearm's content, at the bind pose (measured). */
  elbowInFore: [-0.0055, -0.01601, 0.00498] as V3,
  /** The earlier joints in the content: the knee down the thigh, the elbow down the upper arm, the ankle down the shin, the grip down the forearm; and the radial styloid's level down the forearm. */
  knee: 0.44,
  elbow: 0.29,
  ankle: 0.43,
  grip: 0.3,
  wrist: 0.222,
} as const;

/** How the forearm's bone (elbow to wrist) stretches along its length: the hand past the wrist keeps its own size. */
export function foreStretch(body: Body): number {
  const C = JOINT_CONTENT;
  const bone = C.wrist + (BODY.forearm - C.grip);
  return (body.forearm - (C.grip - C.wrist) * body.scale) / bone;
}

/** Applies the rotation taking unit `u` onto unit `t` to `w` (Rodrigues). */
function turn(u: V3, t: V3, w: V3): V3 {
  const v = cross(u, t);
  const c = dot(u, t);
  return add(add(mul(w, c), cross(v, w)), mul(v, dot(v, w) / (1 + c)));
}

/**
 * A limb's content frame from its joint frame: the content is slid `d` along
 * the bone, then turned about the point `pivot` along the bone so that the
 * joint centre `c` (content, stretched) lies on the bone's axis, towards `dir`.
 * Local coordinates in the result are content coordinates.
 */
function content(f: BoneFrame, c: V3, d: number, pivot: number, dir: 1 | -1): BoneFrame {
  const P: V3 = [0, pivot, 0];
  const u = norm(sub(add(c, [0, d, 0]), P));
  const t: V3 = [0, dir, 0];
  const R = (w: V3) => turn(u, t, w);
  const world = (l: V3) => add(add(mul(f.x, l[0]), mul(f.y, l[1])), mul(f.z, l[2]));
  const off = add(sub(P, R(P)), R([0, d, 0]));
  return { o: add(f.o, world(off)), x: world(R([1, 0, 0])), y: world(R([0, 1, 0])), z: world(R([0, 0, 1])) };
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

  // Limb content: stretched to this body as the layers stretch it, then set on the ISB joint centres.
  const { body } = sk;
  const g = body.scale;
  const C = JOINT_CONTENT;
  const at = (p: V3, k: number): V3 => [p[0] * g, p[1] * k, p[2] * g];
  const kUpper = body.upperArm / BODY.upperArm;
  const kFore = foreStretch(body);
  const kThigh = body.thigh / BODY.thigh;
  const kShin = body.shin / BODY.shin;
  for (const i of [0, 1] as const) {
    const s = sideSign(i);
    const limb = (o: V3, to: V3, hint: V3): BoneFrame => {
      const y = norm(sub(to, o));
      const z = frontFor(y, hint, sk);
      return { o, x: lateral(y, z, s), y, z };
    };
    out[BONE.upper[i]] = content(limb(sk.shoulder[i], sk.elbow[i], sub(sk.hand[i], sk.elbow[i])), at(C.elbowInUpper, kUpper), 0, 0, 1);
    const fore = limb(sk.elbow[i], sk.hand[i], sub(sk.shoulder[i], sk.elbow[i]));
    out[BONE.fore[i]] = content(fore, at(C.elbowInFore, kFore), (BODY.forearm - C.grip) * kFore, body.forearm, -1);
    out[BONE.thigh[i]] = content(limb(sk.hip[i], sk.knee[i], mul(sub(sk.ankle[i], sk.knee[i]), -1)), at(C.kneeInThigh, kThigh), 0, 0, 1);
    const shin = limb(sk.knee[i], sk.ankle[i], mul(sub(sk.hip[i], sk.knee[i]), -1));
    out[BONE.shin[i]] = content(shin, at(C.kneeInShin, kShin), (BODY.shin - C.ankle) * kShin, body.shin, -1);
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
