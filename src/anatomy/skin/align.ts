import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { landmarkPositions } from "../reference/landmarks.js";
import { quadNeighbours, type Template } from "../template.js";

// Step 1 of DESIGN.md §6.2: skeletal alignment. The template is bound to its
// own joint centres; each template bone is mapped to the body's by a similarity
// (rotation, translation, scale along the bone) and the skin follows by dual-
// quaternion skinning.

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));

export interface FitBone {
  name: string;
  parent: number;
  /** Template joints the bone runs between (its axis), and further template points it carries (weights only). */
  tStart: V3;
  tEnd: V3;
  tExtra: V3[];
  /** Where the extras hang from, for the weights. */
  fan: V3;
  /** The body's counterparts of tStart and tEnd. */
  bStart: V3;
  bEnd: V3;
  /** Direction both skeletons agree on, to fix the twist about the axis (template, body). */
  hint: V3;
  /** Scale across the bone, when it is known (a foot grows as a whole); else AlignOptions.cross. */
  cross?: number;
}

const J = (t: Template, n: string): V3 => {
  const v = t.header.joints[n];
  if (!v) throw new Error(`template joint ${n} missing`);
  return v;
};

/**
 * The template's bones and their counterparts on a body. The body's points
 * are the rig's joints in the stance given (sk), and the head's top is its
 * vertex landmark. Hands ride the forearm and toes the foot (they have no
 * bones of their own on our skeleton).
 */
export function bonesOf(t: Template, sk: Skeleton, landmarks: Record<string, number>): FitBone[] {
  const L = landmarkPositions(sk, sk.body);
  const tv = (n: string): V3 => {
    const v = landmarks[n];
    if (v === undefined) throw new Error(`template landmark ${n} missing`);
    return [t.positions[3 * v], t.positions[3 * v + 1], t.positions[3 * v + 2]];
  };
  const bv = (n: string): V3 => {
    if (!L[n]) throw new Error(`body landmark ${n} missing`);
    return L[n];
  };
  const mid = (a: V3, b: V3): V3 => mul(add(a, b), 0.5);
  // The elbow, wrist and ankle on both skeletons are midpoints of the same surface landmarks: the template's own joint helpers sit differently (hm08's wrist is 5 cm up the forearm from our hand point).
  const pair = (side: string, a: string, b: string): [V3, V3] => [mid(tv(a + "Skin" + side), tv(b + "Skin" + side)), mid(bv(a + "Skin" + side), bv(b + "Skin" + side))];
  const up: V3 = [0, 1, 0], fwd: V3 = [0, 0, 1];
  // The head's top on the template is its vertex landmark. The neck/head joint is put at the same fraction of the chest-to-top height on both.
  const tTop = tv("vertexSkin"), bTop = bv("vertexSkin");
  const tChest = J(t, "neck"), tHeadJoint = J(t, "head");
  const f = (tHeadJoint[1] - tChest[1]) / (tTop[1] - tChest[1]);
  const bHeadJoint = add(sk.chest, mul(sub(bTop, sk.chest), f));
  const out: FitBone[] = [];
  const add_ = (b: FitBone) => (out.push(b), out.length - 1);
  const torso = add_({ name: "torso", parent: -1, tStart: J(t, "pelvis"), tEnd: tChest, tExtra: [J(t, "l-upper-leg"), J(t, "r-upper-leg"), J(t, "l-clavicle"), J(t, "r-clavicle")], fan: J(t, "pelvis"), bStart: sk.pelvis, bEnd: sk.chest, hint: fwd });
  const neck = add_({ name: "neck", parent: torso, tStart: tChest, tEnd: tHeadJoint, tExtra: [], fan: tChest, bStart: sk.chest, bEnd: bHeadJoint, hint: fwd });
  add_({ name: "head", parent: neck, tStart: tHeadJoint, tEnd: tTop, tExtra: [J(t, "jaw"), J(t, "head-2")], fan: tHeadJoint, bStart: bHeadJoint, bEnd: bTop, hint: fwd });
  for (const i of [0, 1] as const) {
    const s = i === 0 ? "l" : "r", S = i === 0 ? "L" : "R";
    const [tElbow, bElbow] = pair(S, "lateralEpicondyle", "medialEpicondyle");
    const [tWrist, bWrist] = pair(S, "radialStyloid", "ulnarStyloid");
    const [tAnkle, bAnkle] = pair(S, "lateralMalleolus", "medialMalleolus");
    const upper = add_({ name: `upper${s}`, parent: torso, tStart: J(t, `${s}-shoulder`), tEnd: tElbow, tExtra: [], fan: J(t, `${s}-shoulder`), bStart: sk.shoulder[i], bEnd: bElbow, hint: fwd });
    add_({ name: `fore${s}`, parent: upper, tStart: tElbow, tEnd: tWrist, tExtra: [J(t, `${s}-finger-3-4`), J(t, `${s}-finger-1-4`), J(t, `${s}-finger-5-4`)], fan: tWrist, bStart: bElbow, bEnd: bWrist, hint: fwd });
    const thigh = add_({ name: `thigh${s}`, parent: torso, tStart: J(t, `${s}-upper-leg`), tEnd: J(t, `${s}-knee`), tExtra: [], fan: J(t, `${s}-upper-leg`), bStart: sk.hip[i], bEnd: sk.knee[i], hint: fwd });
    const shin = add_({ name: `shin${s}`, parent: thigh, tStart: J(t, `${s}-knee`), tEnd: tAnkle, tExtra: [], fan: J(t, `${s}-knee`), bStart: sk.knee[i], bEnd: bAnkle, hint: fwd });
    // The foot keeps the template's pitch, so its sole stays on the floor (the rig's toe is a point level with the ankle), turns the way the rig's foot points,
    // and is scaled as a whole by heel to ball. The fit is made standing, which is what makes the pitch the template's.
    const tToe = J(t, `${s}-foot-2`), ball = (h: V3, m: V3) => Math.hypot(h[0] - m[0], h[2] - m[2]);
    const grow = ball(bv("heelSkin" + S), bv("firstMetatarsalHeadSkin" + S)) / ball(tv("heelSkin" + S), tv("firstMetatarsalHeadSkin" + S));
    const h = sub(sk.toe[i], sk.ankle[i]), hl = Math.hypot(h[0], h[2]) || 1, run = grow * Math.hypot(tToe[0] - tAnkle[0], tToe[2] - tAnkle[2]);
    const bToe: V3 = [bAnkle[0] + (h[0] / hl) * run, bAnkle[1] + grow * (tToe[1] - tAnkle[1]), bAnkle[2] + (h[2] / hl) * run];
    add_({ name: `foot${s}`, parent: shin, tStart: tAnkle, tEnd: tToe, tExtra: [J(t, `${s}-toe-1-3`), J(t, `${s}-toe-5-4`)], fan: tToe, bStart: bAnkle, bEnd: bToe, hint: up, cross: grow });
  }
  return out;
}

/** The part of the template each bone moves: a weight per vertex per bone. Replaceable by the shared field of §6.3. */
export interface BoneWeights {
  /** Bone count and, per vertex, `k` (bone, weight) slots; unused slots have weight 0. */
  bones: number;
  k: number;
  index: Uint16Array;
  weight: Float32Array;
}

/** Anything that gives the template's vertices their bone weights, given the bones. The shared weight field (skin/weights.ts) will implement this. */
export type WeightSource = (t: Template, bones: readonly FitBone[]) => BoneWeights;

function segDist(p: V3, a: V3, b: V3): number {
  const ab = sub(b, a), l2 = dot(ab, ab) || 1e-12;
  const s = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return len(sub(p, add(a, mul(ab, s))));
}

/**
 * PLACEHOLDER weights (to be replaced by the shared field, §6.3): a Gaussian
 * of each vertex's distance to each template bone segment beyond the nearest
 * one (width TAU, authored), smoothed over the quad neighbours, four bones a
 * vertex. Not bounded-biharmonic and not volumetric: it knows nothing of the
 * body inside the surface.
 */
export const TAU = 0.04;
export const SMOOTH_ROUNDS = 10;
export const distanceWeights: WeightSource = (t, bones) => {
  const nv = t.header.vertices, nb = bones.length;
  const segs = bones.map((b) => {
    const s: [V3, V3][] = [[b.tStart, b.tEnd]];
    for (const e of b.tExtra) s.push([b.fan, e]);
    return s;
  });
  let w = new Float64Array(nv * nb);
  for (let v = 0; v < nv; v++) {
    const p: V3 = [t.positions[3 * v], t.positions[3 * v + 1], t.positions[3 * v + 2]];
    const d = segs.map((ss) => Math.min(...ss.map(([a, b]) => segDist(p, a, b))));
    const m = Math.min(...d);
    let s = 0;
    for (let b = 0; b < nb; b++) { const e = Math.exp(-((d[b] - m) ** 2) / (2 * TAU * TAU)); w[v * nb + b] = e; s += e; }
    for (let b = 0; b < nb; b++) w[v * nb + b] /= s;
  }
  const nbr = quadNeighbours(nv, t.quads);
  for (let r = 0; r < SMOOTH_ROUNDS; r++) {
    const n = new Float64Array(nv * nb);
    for (let v = 0; v < nv; v++) {
      for (let b = 0; b < nb; b++) {
        let s = 0;
        for (const u of nbr[v]) s += w[u * nb + b];
        n[v * nb + b] = 0.5 * w[v * nb + b] + 0.5 * (s / nbr[v].length);
      }
    }
    w = n;
  }
  const k = 4, index = new Uint16Array(nv * k), weight = new Float32Array(nv * k);
  for (let v = 0; v < nv; v++) {
    const order = Array.from({ length: nb }, (_, b) => b).sort((a, b) => w[v * nb + b] - w[v * nb + a]).slice(0, k);
    const s = order.reduce((a, b) => a + w[v * nb + b], 0);
    order.forEach((b, i) => { index[v * k + i] = b; weight[v * k + i] = w[v * nb + b] / s; });
  }
  return { bones: nb, k, index, weight };
};

/**
 * The shared weight field (skin/weights.ts, DESIGN §6.3) as the fit's weights. The field lives in the body's
 * space, so each template vertex is sampled where `probe` (body-space positions, 3 per vertex, e.g. an earlier
 * alignment of the template) puts it. The field's 19 frames fold onto the fit's 13 bones: pelvis, lumbar and
 * scapulae ride the torso, the hand rides the forearm (the template has no hand bone, see bonesOf).
 */
export function fieldWeights(field: { frames: number; sampleInto(x: number, y: number, z: number, index: Uint16Array, weight: Float32Array, at: number): void }, probe: ArrayLike<number>): WeightSource {
  return (t, bones) => {
    const nv = t.header.vertices, nb = bones.length, K = 4;
    const byName = new Map(bones.map((b, i) => [b.name, i]));
    const at = (n: string): number => { const i = byName.get(n); if (i === undefined) throw new Error(`fit bone ${n} missing`); return i; };
    // Frame order of BONE (frames.ts): torso neck head upper[2] fore[2] hand[2] thigh[2] shin[2] foot[2] pelvis lumbar scap[2]; index 0 is the figure's left.
    const names = ["torso", "neck", "head", "upperl", "upperr", "forel", "forer", "forel", "forer", "thighl", "thighr", "shinl", "shinr", "footl", "footr", "torso", "torso", "torso", "torso"];
    const frameBone = names.map(at);
    const fi = new Uint16Array(4), fw = new Float32Array(4);
    const index = new Uint16Array(nv * K), weight = new Float32Array(nv * K);
    for (let v = 0; v < nv; v++) {
      field.sampleInto(probe[3 * v], probe[3 * v + 1], probe[3 * v + 2], fi, fw, 0);
      const acc = new Map<number, number>();
      for (let s = 0; s < 4; s++) if (fw[s] > 0) acc.set(frameBone[fi[s]], (acc.get(frameBone[fi[s]]) ?? 0) + fw[s]);
      const top = [...acc.entries()].sort((a, b) => b[1] - a[1]);
      const sum = top.reduce((a, [, x]) => a + x, 0) || 1;
      for (let s = 0; s < K; s++) { index[v * K + s] = top[s]?.[0] ?? top[0]?.[0] ?? 0; weight[v * K + s] = top[s] ? top[s][1] / sum : 0; }
      if (!top.length) weight[v * K] = 1;
    }
    return { bones: nb, k: K, index, weight };
  };
}

/**
 * Keep each listed vertex's weights on its allowed bones only (renormalised; a vertex with none of its weight
 * on an allowed bone goes wholly to the first allowed one). Used so a field that is a smooth volume does not
 * hand a fingertip held beside the thigh to the thigh.
 */
export function restrictWeights(w: BoneWeights, rules: { vertices: readonly number[]; allowed: readonly number[] }[]): BoneWeights {
  const K = w.k, index = Uint16Array.from(w.index), weight = Float32Array.from(w.weight);
  for (const { vertices, allowed } of rules) {
    const ok = new Set(allowed);
    for (const v of vertices) {
      const acc = new Map<number, number>();
      for (let s = 0; s < K; s++) if (ok.has(w.index[v * K + s]) && w.weight[v * K + s] > 0) acc.set(w.index[v * K + s], (acc.get(w.index[v * K + s]) ?? 0) + w.weight[v * K + s]);
      if (!acc.size) acc.set(allowed[0], 1);
      const top = [...acc.entries()].sort((a, b) => b[1] - a[1]);
      const sum = top.reduce((a, [, x]) => a + x, 0);
      for (let s = 0; s < K; s++) { index[v * K + s] = top[s]?.[0] ?? top[0][0]; weight[v * K + s] = top[s] ? top[s][1] / sum : 0; }
    }
  }
  return { bones: w.bones, k: K, index, weight };
}

/** (1 - t) a + t b, top-k kept and renormalised (a convex blend, so weights stay in [0,1] and sum to 1). */
export function mixWeights(a: BoneWeights, b: BoneWeights, t: number): BoneWeights {
  const K = a.k, nv = a.index.length / K, index = new Uint16Array(nv * K), weight = new Float32Array(nv * K);
  for (let v = 0; v < nv; v++) {
    const acc = new Map<number, number>();
    for (let s = 0; s < K; s++) { acc.set(a.index[v * K + s], (acc.get(a.index[v * K + s]) ?? 0) + (1 - t) * a.weight[v * K + s]); acc.set(b.index[v * K + s], (acc.get(b.index[v * K + s]) ?? 0) + t * b.weight[v * K + s]); }
    const top = [...acc.entries()].sort((x, y) => y[1] - x[1]).slice(0, K);
    const sum = top.reduce((q, [, x]) => q + x, 0) || 1;
    for (let s = 0; s < K; s++) { index[v * K + s] = top[s]?.[0] ?? top[0][0]; weight[v * K + s] = top[s] ? top[s][1] / sum : 0; }
  }
  return { bones: a.bones, k: K, index, weight };
}

/** Smooth the weights of the masked vertices and `ring` rings of their neighbours: `rounds` rounds of half own, half neighbour mean, on the sparse top-k fields. */
export function smoothWeightsAt(w: BoneWeights, nbr: number[][], mask: Uint8Array, ring: number, rounds: number): BoneWeights {
  const nv = mask.length, K = w.k;
  let m = Uint8Array.from(mask);
  for (let r = 0; r < ring; r++) { const n = Uint8Array.from(m); for (let v = 0; v < nv; v++) if (m[v]) for (const u of nbr[v]) n[u] = 1; m = n; }
  let cur = w;
  for (let r = 0; r < rounds; r++) {
    const index = Uint16Array.from(cur.index), weight = Float32Array.from(cur.weight);
    for (let v = 0; v < nv; v++) {
      if (!m[v]) continue;
      const acc = new Map<number, number>();
      for (let s = 0; s < K; s++) acc.set(cur.index[v * K + s], (acc.get(cur.index[v * K + s]) ?? 0) + 0.5 * cur.weight[v * K + s]);
      for (const u of nbr[v]) for (let s = 0; s < K; s++) acc.set(cur.index[u * K + s], (acc.get(cur.index[u * K + s]) ?? 0) + (0.5 * cur.weight[u * K + s]) / nbr[v].length);
      const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, K);
      const sum = top.reduce((a, [, x]) => a + x, 0) || 1;
      for (let s = 0; s < K; s++) { index[v * K + s] = top[s]?.[0] ?? top[0][0]; weight[v * K + s] = top[s] ? top[s][1] / sum : 0; }
    }
    cur = { bones: w.bones, k: K, index, weight };
  }
  return cur;
}

// Dual quaternions: [qr (w x y z), qd (w x y z)].
type Q4 = [number, number, number, number];
const qmul = (a: Q4, b: Q4): Q4 => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];

function quatOf(R: number[][]): Q4 {
  const tr = R[0][0] + R[1][1] + R[2][2];
  let q: Q4;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [s / 4, (R[2][1] - R[1][2]) / s, (R[0][2] - R[2][0]) / s, (R[1][0] - R[0][1]) / s]; }
  else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { const s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; q = [(R[2][1] - R[1][2]) / s, s / 4, (R[0][1] + R[1][0]) / s, (R[0][2] + R[2][0]) / s]; }
  else if (R[1][1] > R[2][2]) { const s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; q = [(R[0][2] - R[2][0]) / s, (R[0][1] + R[1][0]) / s, s / 4, (R[1][2] + R[2][1]) / s]; }
  else { const s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; q = [(R[1][0] - R[0][1]) / s, (R[0][2] + R[2][0]) / s, (R[1][2] + R[2][1]) / s, s / 4]; }
  return q;
}

/** Rotation taking the frame (a, hint) to (a2, hint2): columns of the frames, R = F2 F1^T. */
function frameRotation(a: V3, h: V3, a2: V3, h2: V3): number[][] {
  const frame = (ax: V3, hh: V3) => {
    const y = norm(ax);
    let z = sub(hh, mul(y, dot(hh, y)));
    if (len(z) < 1e-6) z = sub([1, 0, 0], mul(y, y[0]));
    z = norm(z);
    return [cross(y, z), y, z]; // x y z
  };
  const F1 = frame(a, h), F2 = frame(a2, h2);
  const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) R[i][j] += F2[k][i] * F1[k][j];
  return R;
}

export interface Aligned {
  positions: Float64Array;
  /** Per bone: the scale along it and the rotation, as the similarity found. */
  bones: { name: string; scale: number; rotationDeg: number }[];
}

export interface AlignOptions {
  /** Scale across a bone too (1 = along only, as the design says). */
  cross?: (axialScale: number) => number;
}

/** Skeletal alignment: every template vertex moved by its bones' similarities, blended as dual quaternions. */
export function align(t: Template, bones: readonly FitBone[], weights: BoneWeights, o: AlignOptions = {}): Aligned {
  const nb = bones.length;
  const axis = bones.map((b) => norm(sub(b.tEnd, b.tStart)));
  const k = bones.map((b) => len(sub(b.bEnd, b.bStart)) / len(sub(b.tEnd, b.tStart)));
  const c = k.map((s, i) => bones[i].cross ?? (o.cross ? o.cross(s) : 1));
  // The scaled template's joints: each bone's start follows its parent's scaling.
  const sStart: V3[] = [];
  const scaleBy = (i: number, v: V3): V3 => {
    const a = axis[i], ax = dot(v, a);
    return add(mul(a, ax * k[i]), mul(sub(v, mul(a, ax)), c[i]));
  };
  for (let i = 0; i < nb; i++) {
    const b = bones[i];
    sStart[i] = b.parent < 0 ? b.tStart : add(sStart[b.parent], scaleBy(b.parent, sub(b.tStart, bones[b.parent].tStart)));
  }
  // Rigid part per bone: rotate the scaled axis onto the body's, then translate its start to the body's.
  const dq: [Q4, Q4][] = [];
  const info: Aligned["bones"] = [];
  for (let i = 0; i < nb; i++) {
    const b = bones[i];
    const sa = norm(scaleBy(i, sub(b.tEnd, b.tStart)));
    const R = frameRotation(sa, b.hint, norm(sub(b.bEnd, b.bStart)), b.hint);
    const qr = quatOf(R);
    const n = Math.hypot(...qr);
    const r: Q4 = [qr[0] / n, qr[1] / n, qr[2] / n, qr[3] / n];
    const Rs = (p: V3): V3 => [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]];
    const tr = sub(b.bStart, Rs(sStart[i]));
    const d = qmul([0, tr[0] / 2, tr[1] / 2, tr[2] / 2], r);
    dq.push([r, d]);
    info.push({ name: b.name, scale: k[i], rotationDeg: (2 * Math.acos(Math.min(1, Math.abs(r[0]))) * 180) / Math.PI });
  }
  const nv = t.header.vertices, K = weights.k;
  const out = new Float64Array(3 * nv);
  for (let v = 0; v < nv; v++) {
    const p: V3 = [t.positions[3 * v], t.positions[3 * v + 1], t.positions[3 * v + 2]];
    // Blend the scalings linearly (a displacement field), then the rigid parts as a dual quaternion.
    let pre: V3 = [0, 0, 0];
    const qr: Q4 = [0, 0, 0, 0], qd: Q4 = [0, 0, 0, 0];
    let ref: Q4 | null = null;
    for (let s = 0; s < K; s++) {
      const w = weights.weight[v * K + s];
      if (w <= 0) continue;
      const b = weights.index[v * K + s];
      pre = add(pre, mul(add(sStart[b], scaleBy(b, sub(p, bones[b].tStart))), w));
      let [r, d] = dq[b];
      if (!ref) ref = r;
      const sg = r[0] * ref[0] + r[1] * ref[1] + r[2] * ref[2] + r[3] * ref[3] < 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) { qr[i] += sg * w * r[i]; qd[i] += sg * w * d[i]; }
    }
    const n = Math.hypot(qr[0], qr[1], qr[2], qr[3]) || 1;
    const r: Q4 = [qr[0] / n, qr[1] / n, qr[2] / n, qr[3] / n], d: Q4 = [qd[0] / n, qd[1] / n, qd[2] / n, qd[3] / n];
    // Make d orthogonal to r (renormalised blend), then t = 2 d r*.
    const dr = r[0] * d[0] + r[1] * d[1] + r[2] * d[2] + r[3] * d[3];
    const d2: Q4 = [d[0] - dr * r[0], d[1] - dr * r[1], d[2] - dr * r[2], d[3] - dr * r[3]];
    const tq = qmul(d2, [r[0], -r[1], -r[2], -r[3]]);
    // p' = R p + t, with R from r.
    const [w, x, y, z] = r;
    const q = pre;
    const rp: V3 = [
      (1 - 2 * (y * y + z * z)) * q[0] + 2 * (x * y - w * z) * q[1] + 2 * (x * z + w * y) * q[2],
      2 * (x * y + w * z) * q[0] + (1 - 2 * (x * x + z * z)) * q[1] + 2 * (y * z - w * x) * q[2],
      2 * (x * z - w * y) * q[0] + 2 * (y * z + w * x) * q[1] + (1 - 2 * (x * x + y * y)) * q[2],
    ];
    out[3 * v] = rp[0] + 2 * tq[1]; out[3 * v + 1] = rp[1] + 2 * tq[2]; out[3 * v + 2] = rp[2] + 2 * tq[3];
  }
  return { positions: out, bones: info };
}
