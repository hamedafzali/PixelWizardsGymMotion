import type { Skeleton } from "../rig.js";
import { bounds, primDist, type Prim } from "../sdf.js";
import type { V3 } from "../types.js";
import { C, E, K, M, P, place, type Part, type Placed } from "./layer.js";
import { MUSCULATURE } from "./muscles.js";
import { SKELETON } from "./skeleton.js";

// The skin: one closed surface over the bones and muscles, as far out as the
// fat beneath it at each place. Built on a voxel grid:
//
//   1. mark the voxels inside a bone or muscle, and which shape each is in;
//   2. a distance transform gives every voxel its distance to the body
//      beneath and the shape nearest it, whose fat it takes (blurred, so the
//      fat runs smoothly from one muscle to the next);
//   3. grow out by the fat plus a closing radius, fill from outside (so the
//      hollows behind sheets of muscle are inside), and shrink back by the
//      closing radius: the grooves between muscles narrower than about twice
//      it fill in, as fascia and fat fill them, while broad shapes keep theirs;
//   4. surface nets on the result, smoothed.
//
// Mesh it once in the bind pose and skin it (`weights`): the voxel steps of a
// whole body take a second or two.

/**
 * Fat under the skin over each muscle and bone, mm, for an average man and an
 * average woman (about 18% and 28% body fat): ultrasound depths at the
 * standard sites (Müller et al. 2016, Störchle et al. 2017, 2018: abdomen,
 * flank, back, triceps, forearm, thighs, calf) and skinfolds halved where
 * ultrasound is missing. Women carry more on the hips, buttocks, thighs and
 * the back of the arm; over bone close to the skin (shin, elbow, knee, wrist)
 * there is little for anyone.
 */
export const FAT: Record<string, [number, number]> = {
  // Head and neck.
  head: [5, 5],
  temporalis: [5, 5],
  masseter: [9, 10],
  neck: [6, 7],
  sternocleidomastoid: [6, 7],
  scalenes: [7, 8],
  "levator scapulae": [6, 7],
  "splenius and semispinalis": [6, 7],
  throat: [6, 7],
  // Trunk.
  torso: [7, 9],
  lumbar: [12, 14],
  trapezius: [7, 9],
  rhomboids: [9, 11],
  "latissimus dorsi": [11, 14],
  "teres major": [9, 12],
  "infraspinatus and teres minor": [9, 11],
  supraspinatus: [7, 8],
  "erector spinae": [12, 14],
  "pectoralis major": [8, 12],
  "pectoralis minor": [8, 12],
  "serratus anterior": [11, 14],
  "rectus abdominis": [16, 19],
  "transversus and internal oblique": [16, 19],
  "external oblique": [17, 20],
  pelvis: [14, 20],
  perineum: [10, 12],
  // Shoulder and arm.
  scap: [7, 9],
  deltoid: [6, 10],
  "posterior deltoid": [7, 11],
  upper: [4, 7],
  "biceps brachii": [4, 7],
  brachialis: [4, 7],
  coracobrachialis: [6, 9],
  "triceps brachii": [7, 14],
  fore: [2.5, 3],
  brachioradialis: [3, 4],
  "pronator teres": [4, 6],
  "wrist extensors": [3, 4],
  "wrist flexors": [3, 5],
  hand: [2.5, 3],
  // Hip and leg.
  "gluteus maximus": [17, 28],
  "gluteus medius": [15, 24],
  "deep hip rotators": [16, 26],
  "tensor fasciae latae": [11, 19],
  iliopsoas: [11, 15],
  pectineus: [11, 16],
  thigh: [6, 10],
  sartorius: [8, 13],
  "rectus femoris": [7, 13],
  "vastus lateralis": [7, 15],
  "vastus medialis": [8, 14],
  "vastus intermedius": [7, 12],
  "adductor longus": [10, 16],
  "adductor magnus": [10, 16],
  gracilis: [9, 15],
  "biceps femoris": [8, 14],
  semitendinosus: [8, 14],
  semimembranosus: [8, 14],
  "patellar ligament": [3, 4],
  "popliteal fat": [6, 10],
  breast: [4, 4],
  shin: [3, 4],
  gastrocnemius: [5, 9],
  soleus: [5, 8],
  "deep calf flexors": [5, 8],
  "tibialis anterior": [3, 5],
  "extensor digitorum longus": [3, 5],
  fibularis: [4, 6],
  foot: [3, 4],
  // The face's soft parts (SOFT), which already are most of their thickness.
  nose: [1, 1],
  lips: [1.5, 1.5],
  eyes: [1, 1],
  cheeks: [4, 5],
  chin: [4, 4],
  ears: [0.5, 0.5],
};

/**
 * How wide a groove the skin bridges, by part, metres (others `close`): fat
 * and fascia smooth the trunk and limbs; the face, the fingers and the ears
 * keep finer creases.
 */
export const CLOSE: Record<string, number> = {
  head: 0.012,
  temporalis: 0.012,
  masseter: 0.012,
  cheeks: 0.012,
  chin: 0.012,
  nose: 0.006,
  lips: 0.005,
  eyes: 0.008,
  ears: 0.003,
  hand: 0.004,
  fore: 0.014,
  // The inner thighs: close enough that the skin would bridge them.
  "adductor longus": 0.01,
  "adductor magnus": 0.01,
  gracilis: 0.008,
  semimembranosus: 0.012,
  foot: 0.008,
};

/**
 * Parts whose own shape shows through the skin, as small and convex as they
 * are (the smoothing that lets the fat even out the muscles elsewhere would
 * round them off).
 */
export const SHARP = new Set(["nose", "lips", "ears", "eyes", "hand", "foot"]);

/** Extra smoothing passes over the soft parts (tuned by eye: the muscles still read, the ripple doesn't). */
const EVEN = 30;

/** The skin itself, over the fat. */
const SKIN = 0.0015;

/** A point `x, y, z` cm from the porion (as the skull is written), in the head frame. */
const po = (x: number, y: number, z: number): V3 => [x / 100, y / 100, z / 100 - 0.012];
/** A size in cm. */
const cm = (x: number, y: number, z: number): V3 => [x / 100, y / 100, z / 100];

/**
 * What fills the body where neither layer reaches the skin: the windpipe and
 * larynx between the strap muscles of the neck, the floor of the pelvis, and
 * the face's soft parts over the skull. Facial soft tissue depths (forensic
 * tables, adult men): nasion 6.5 mm, rhinion 3, subnasale 15, upper and lower
 * lip 12, chin 11, cheek over the zygoma 7, below the orbit 9. The nose
 * projects about 3 cm from its base, 3.5 cm across the wings; the eyes are
 * 24 mm balls 63 mm apart, the cornea about 16 mm before the orbit's outer rim.
 */
export const SOFT: Part[] = [
  { bone: "torso", name: "throat", shapes: [C([0, 0.49, 0.045], { bone: "head", p: [0, -0.088, 0.032] }, 0.017, 0.019)] },
  {
    bone: "pelvis",
    name: "perineum",
    shapes: [
      E([0, -0.078, 0.012], [0.032, 0.026, 0.05]),
      E([0, -0.024, 0.066], [0.05, 0.032, 0.016]), // the fat pad over the pubic bone
      E([0, -0.07, 0.058], [0.028, 0.042, 0.026]), // the groin between the thighs, as a mannequin's: one smooth form
    ],
  },
  // The fat of the popliteal fossa: the hollow behind the knee between the hamstrings, up to where they part.
  { bone: "thigh", name: "popliteal fat", shapes: [C([0.0, 0.23, -0.047], [0.0, 0.33, -0.041], 0.013, 0.021), C([0.0, 0.33, -0.041], [0.0, 0.42, -0.027], 0.021, 0.017)] },
  {
    bone: "head",
    name: "nose",
    shapes: [
      C(po(0, 2.0, 9.8), po(0, -1.6, 11.6), 0.0045, 0.0062), // the bridge, from between the eyes down the nasal bones and the cartilage beyond
      E(po(0, -2.2, 11.7), cm(0.8, 0.72, 0.7)), // the tip
      M(E(po(1.2, -2.65, 10.55), cm(0.62, 0.55, 0.8), { rot: [0, 25, 0] })), // the wings round the nostrils
      C(po(0, -2.6, 11.6), po(0, -3.25, 10.6), 0.0035, 0.004), // the columella, down to the lip
      M(P(po(0.5, 1.6, 9.5), po(1.0, -1.8, 9.9), [0.75, 0, 0.66], 0.006, 0.003)), // the nose's sides, onto the cheeks
    ],
  },
  {
    bone: "head",
    name: "lips",
    shapes: [
      // Each along the curve of the teeth, fullest at the middle, thinning into the corners.
      K([po(-2.4, -5.35, 8.6), po(-1.3, -4.95, 9.85), po(0, -4.8, 10.35), po(1.3, -4.95, 9.85), po(2.4, -5.35, 8.6)], 0.0035, 0.0035),
      E(po(0, -4.75, 9.9), cm(1.5, 0.75, 0.45)),
      K([po(-2.3, -5.55, 8.55), po(-1.2, -5.9, 9.6), po(0, -6.0, 10.0), po(1.2, -5.9, 9.6), po(2.3, -5.55, 8.55)], 0.0035, 0.0035),
      E(po(0, -6.0, 9.6), cm(1.4, 0.65, 0.5)),
      E(po(0, -4.0, 9.8), cm(1.0, 0.75, 0.55)), // the philtrum, between nose and lip
    ],
  },
  { bone: "head", name: "eyes", shapes: [M(E(po(3.15, 1.5, 7.2), cm(1.2, 1.2, 1.2)))] },
  {
    bone: "head",
    name: "cheeks",
    shapes: [
      M(E(po(3.9, -1.6, 7.7), cm(1.5, 1.3, 0.8), { rot: [0, 30, 0] })), // the fat over the cheekbone
      M(E(po(3.4, -4.4, 7.4), cm(1.1, 1.4, 0.9), { rot: [0, 35, 0] })), // the buccal pad, beside the mouth
    ],
  },
  { bone: "head", name: "chin", shapes: [E(po(0, -8.6, 9.4), cm(1.6, 1.1, 0.7))] },
  {
    bone: "head",
    name: "jaw floor",
    // Under the chin: the floor of the mouth (mylohyoid, digastrics) and the submandibular glands, from the chin back to the hyoid.
    shapes: [E(po(0, -8.5, 5.6), cm(3.2, 1.5, 3.4)), M(E(po(3.3, -7.9, 2.8), cm(1.4, 1.4, 1.9)))],
  },
  {
    bone: "head",
    name: "ears",
    // The outer ear: a shell 6 cm tall, 3.3 across, round the ear canal and leaning back, its rim rolled.
    shapes: [
      M(P(po(6.9, -2.2, 0.3), po(7.1, 3.4, -1.0), [1, 0, -0.25], 0.0155, 0.0025)),
      M(K([po(7.3, -2.0, 0.2), po(7.6, -0.5, -1.6), po(7.7, 1.8, -2.0), po(7.5, 3.4, -1.1), po(7.0, 3.0, 0.4)], 0.003, 0.0035)),
      M(E(po(6.9, -2.4, 0.2), cm(0.7, 0.9, 0.5))), // the lobe
    ],
  },
];

/** A woman's breasts: gland and fat over the pectoral, an average size (AUTHORED, by eye). */
export const BREASTS: Part[] = [
  { bone: "torso", name: "breast", shapes: [M(E([0.079, 0.292, 0.094], [0.05, 0.05, 0.036], { rot: [12, 18, 0] })), M(E([0.092, 0.335, 0.078], [0.04, 0.055, 0.022], { rot: [-18, 24, 0] }))] },
];

export interface EnvelopeOptions {
  /** The muscles beneath (default MUSCULATURE; see `builtLike`). */
  muscles?: readonly Part[];
  /** Grid step, metres. */
  h?: number;
  /** Fat against the average: 0.5 lean, 2 heavy. */
  fat?: number;
  /** 0 the average man's fat, 1 the average woman's. */
  female?: number;
  /** Grooves narrower than about twice this fill in, metres. */
  close?: number;
}

export interface Envelope {
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  /** Fat under each vertex, metres. */
  fat: Float32Array;
  /** Four bone frames per vertex and their weights (as `skinOf`), blended across the joints. */
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
}

/** The skin over the bones and muscles of a solved skeleton (best the bind pose). */
export function envelopeOf(sk: Skeleton, o: EnvelopeOptions = {}): Envelope {
  const h = o.h ?? 0.005;
  const r = o.close ?? 0.025;
  const female = o.female ?? 0;
  const layers = [place(SKELETON, sk), place(o.muscles ?? MUSCULATURE, sk), place(female > 0.5 ? [...SOFT, ...BREASTS] : SOFT, sk)];
  // Every solid shape, its fat and the frame it follows.
  const prims: Prim[] = [];
  const fatOf: number[] = [];
  const closeOf: number[] = [];
  const sharpOf: number[] = [];
  const follows: number[] = [];
  for (const layer of layers as Placed[])
    layer.prims.forEach((p, i) => {
      if (p.sub) return;
      const name = layer.parts[layer.part[i]].name;
      const [m, w] = FAT[name] ?? [8, 10];
      prims.push(p);
      closeOf.push(Math.min(CLOSE[name] ?? r, r));
      sharpOf.push(SHARP.has(name) ? 1 : 0);
      fatOf.push(((m + (w - m) * female) / 1000) * (o.fat ?? 1) + SKIN);
      follows.push(layer.follows[i]);
    });
  const reach = Math.max(...fatOf) + r + 3 * h;

  // ── 1. The grid, and which shape each voxel is inside ──
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const box = prims.map(bounds);
  for (const [a, b] of box)
    for (let i = 0; i < 3; i++) [lo[i], hi[i]] = [Math.min(lo[i], a[i] - reach), Math.max(hi[i], b[i] + reach)];
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const N = nx * ny * nz;
  const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const depth = new Float32Array(N);
  const label = new Int32Array(N).fill(-1);
  prims.forEach((p, j) => {
    const [a, b] = box[j];
    const [x0, y0, z0] = [0, 1, 2].map((i) => Math.max(0, Math.floor((a[i] - lo[i]) / h)));
    const [x1, y1, z1] = [0, 1, 2].map((i, k) => Math.min([nx, ny, nz][k] - 1, Math.ceil((b[i] - lo[i]) / h)));
    for (let z = z0; z <= z1; z++)
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const d = primDist(p, lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
          const v = at(x, y, z);
          if (d < depth[v]) [depth[v], label[v]] = [d, j];
        }
  });

  // ── 2. Distance to the body beneath, and the fat there ──
  const sq = new Float32Array(N);
  const near = new Int32Array(N);
  for (let v = 0; v < N; v++) [sq[v], near[v]] = label[v] >= 0 ? [0, v] : [INF, -1];
  edt(sq, near, [nx, ny, nz]);
  // Fat, and the closing radius, from the nearest shape, blurred so both run smoothly from part to part.
  const fat = new Float32Array(N);
  const close = new Float32Array(N);
  const sharp = new Float32Array(N);
  for (let v = 0; v < N; v++) [fat[v], close[v], sharp[v]] = near[v] >= 0 ? [fatOf[label[near[v]]], closeOf[label[near[v]]], sharpOf[label[near[v]]]] : [0, r, 0];
  for (let k = 0; k < 2; k++)
    for (let axis = 0; axis < 3; axis++)
      blur(fat, [nx, ny, nz], axis, Math.round(0.02 / h)), blur(close, [nx, ny, nz], axis, Math.round(0.012 / h)), blur(sharp, [nx, ny, nz], axis, Math.round(0.006 / h));
  // From here each voxel keeps the shape nearest it (seeds point at themselves, so this is safe in place).
  for (let v = 0; v < N; v++) label[v] = near[v] >= 0 ? label[near[v]] : -1;
  // The body grown by its fat, exactly where the skin could be (by the nearest shape's own distance), roughly elsewhere.
  const exact = new Float32Array(N);
  const band = Math.max(...fatOf) + 3 * h;
  for (let z = 0, v = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++, v++) {
        const d = Math.sqrt(sq[v]) * h;
        exact[v] = (d === 0 ? depth[v] : d < band && label[v] >= 0 ? primDist(prims[label[v]], lo[0] + x * h, lo[1] + y * h, lo[2] + z * h) : d) - fat[v];
      }

  // ── 3. Grow, fill from outside, shrink ──
  // Voxel centres inside a shape sit about half a step in from its surface.
  const grown = (v: number) => Math.sqrt(sq[v]) * h < fat[v] + close[v] + h / 2;
  const outside = new Uint8Array(N);
  const queue = near;
  let [head, tail] = [0, 0];
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++)
        if ((x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) && !grown(at(x, y, z))) (outside[at(x, y, z)] = 1), (queue[tail++] = at(x, y, z));
  const steps = [1, -1, nx, -nx, nx * ny, -nx * ny];
  while (head < tail) {
    const v = queue[head++];
    const [x, y, z] = [v % nx, Math.floor(v / nx) % ny, Math.floor(v / (nx * ny))];
    for (let s = 0; s < 6; s++) {
      if ((s === 0 && x === nx - 1) || (s === 1 && x === 0) || (s === 2 && y === ny - 1) || (s === 3 && y === 0) || (s === 4 && z === nz - 1) || (s === 5 && z === 0)) continue;
      const u = v + steps[s];
      if (!outside[u] && !grown(u)) (outside[u] = 1), (queue[tail++] = u);
    }
  }
  for (let v = 0; v < N; v++) [sq[v], near[v]] = outside[v] ? [0, v] : [INF, -1];
  edt(sq, near, [nx, ny, nz]);
  // Signed: negative inside the skin, a distance within `r` of it.
  const s = depth;
  for (let v = 0; v < N; v++) s[v] = close[v] - Math.sqrt(sq[v]) * h;
  // The distances are to voxel centres, so the surface steps by up to half a voxel: smooth them out.
  for (let k = 0; k < 2; k++) for (let axis = 0; axis < 3; axis++) blur(s, [nx, ny, nz], axis, 2);
  // On the trunk and limbs that smoothing is the fat's own: it evens out the muscles beneath. It would
  // round off a nose or a finger too, so on the SHARP parts the exact surface joins the closed one by a
  // soft minimum, and wins where it is convex. The closed one
  // sits out from the exact by a bias the voxel steps leave: measure it where the two agree, and take it back.
  const gap: number[] = [];
  for (let v = 0; v < N; v += 7) if (Math.abs(exact[v]) < h && Math.abs(s[v] - exact[v]) < h) gap.push(s[v] - exact[v]);
  gap.sort((a, b) => a - b);
  const bias = gap.length ? gap[gap.length >> 1] : 0;
  const k = 0.004;
  for (let v = 0; v < N; v++) {
    const [a, b] = [exact[v], s[v] - bias];
    if (sharp[v] === 0) {
      s[v] = b;
      continue;
    }
    const t = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
    s[v] = b + ((a - b) * t - k * t * (1 - t)) * Math.min(1, 2 * sharp[v]);
  }

  // ── 4. Surface ──
  const m = surfaceNets(s, near, [nx, ny, nz], lo, h);
  taubin(m.position, m.index, 6);
  // Fat evens out what it covers, so away from the SHARP parts the skin is smoothed further (this also takes out the ripple of the voxel steps).
  const soft = new Float32Array(m.position.length / 3);
  for (let i = 0; i < soft.length; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.min([nx, ny, nz][k] - 1, Math.max(0, Math.round((m.position[i * 3 + k] - lo[k]) / h))));
    soft[i] = Math.max(0, 1 - 2 * sharp[at(x, y, z)]);
  }
  taubin(m.position, m.index, EVEN, soft);
  const n = m.position.length / 3;
  const normal = normals(m.position, m.index);

  // Fat and frames per vertex, from the voxel it is in.
  const vfat = new Float32Array(n);
  const frames = Math.max(...follows) + 1;
  let w = new Float32Array(n * frames);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.min([nx, ny, nz][k] - 1, Math.max(0, Math.round((m.position[i * 3 + k] - lo[k]) / h))));
    const v = at(x, y, z);
    vfat[i] = fat[v];
    const j = label[v];
    w[i * frames + (j >= 0 ? follows[j] : 0)] = 1;
  }
  // Across a joint the skin turns with both bones: blend the frames over a few centimetres.
  const ring = rings(n, m.index);
  for (let k = 0; k < 10; k++) {
    const next = new Float32Array(w.length);
    for (let i = 0; i < n; i++) {
      const nb = ring[i];
      for (let f = 0; f < frames; f++) {
        let sum = w[i * frames + f];
        for (const u of nb) sum += w[u * frames + f];
        next[i * frames + f] = sum / (nb.length + 1);
      }
    }
    w = next;
  }
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const top = [...w.subarray(i * frames, (i + 1) * frames).entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((t, [, x]) => t + x, 0) || 1;
    top.forEach(([f, x], k) => ((skinIndex[i * 4 + k] = f), (skinWeight[i * 4 + k] = x / total)));
  }
  return { position: m.position, normal, index: m.index, fat: vfat, skinIndex, skinWeight };
}

const INF = 1e20;

/**
 * Squared Euclidean distance transform (Felzenszwalb & Huttenlocher), in
 * voxels, in place: `sq` holds 0 at the seeds and INF elsewhere, `near` the
 * seeds' own indices; afterwards each voxel has its squared distance to the
 * nearest seed and that seed's index.
 */
function edt(sq: Float32Array, near: Int32Array, [nx, ny, nz]: number[]): void {
  const n = Math.max(nx, ny, nz);
  const f = new Float64Array(n);
  const fe = new Int32Array(n);
  const v = new Int32Array(n);
  const zz = new Float64Array(n + 1);
  const line = (start: number, stride: number, len: number) => {
    let k = -1;
    for (let q = 0; q < len; q++) {
      f[q] = sq[start + q * stride];
      fe[q] = near[start + q * stride];
      if (f[q] >= INF) continue;
      if (k < 0) {
        [k, v[0], zz[0], zz[1]] = [0, q, -Infinity, Infinity];
        continue;
      }
      // Drop the parabolas this one lies under everywhere it matters (zz[0] is -∞, so k stays ≥ 0).
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= zz[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      [v[k], zz[k], zz[k + 1]] = [q, s, Infinity];
    }
    if (k < 0) return;
    k = 0;
    for (let q = 0; q < len; q++) {
      while (zz[k + 1] < q) k++;
      const p = v[k];
      sq[start + q * stride] = (q - p) * (q - p) + f[p];
      near[start + q * stride] = fe[p];
    }
  };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) line(nx * (y + ny * z), 1, nx);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) line(x + nx * ny * z, nx, ny);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) line(x + nx * y, nx * ny, nz);
}

/** Box blur along one axis, radius `r` voxels, in place. */
function blur(g: Float32Array, [nx, ny, nz]: number[], axis: number, r: number): void {
  const dims = [nx, ny, nz];
  const stride = [1, nx, nx * ny][axis];
  const len = dims[axis];
  const tmp = new Float32Array(len);
  const [a, b] = [0, 1, 2].filter((i) => i !== axis);
  for (let j = 0; j < dims[b]; j++)
    for (let i = 0; i < dims[a]; i++) {
      const start = i * [1, nx, nx * ny][a] + j * [1, nx, nx * ny][b];
      let sum = 0;
      for (let q = -r; q <= r; q++) sum += g[start + Math.min(len - 1, Math.max(0, q)) * stride];
      for (let q = 0; q < len; q++) {
        tmp[q] = sum / (2 * r + 1);
        sum += g[start + Math.min(len - 1, q + r + 1) * stride] - g[start + Math.max(0, q - r) * stride];
      }
      for (let q = 0; q < len; q++) g[start + q * stride] = tmp[q];
    }
}

/** Naive surface nets on a sampled field: a vertex per cell the surface crosses, a quad per crossed edge (`vert` is scratch, one per voxel). */
function surfaceNets(s: Float32Array, vert: Int32Array, [nx, ny, nz]: number[], lo: number[], h: number): { position: Float32Array; index: Uint32Array } {
  const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  vert.fill(-1);
  const pos: number[] = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Float64Array(8);
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          val[c] = s[at(x + corners[c][0], y + corners[c][1], z + corners[c][2])];
          if (val[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let [px, py, pz, k] = [0, 0, 0, 0];
        for (const [a, b] of edges) {
          if (val[a] < 0 === val[b] < 0) continue;
          const t = val[a] / (val[a] - val[b]);
          px += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
          py += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
          pz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
          k++;
        }
        vert[at(x, y, z)] = pos.length / 3;
        pos.push(lo[0] + (x + px / k) * h, lo[1] + (y + py / k) * h, lo[2] + (z + pz / k) * h);
      }
  const index: number[] = [];
  // Each grid edge the surface crosses is shared by four cells: their vertices make a quad, facing out (toward +s).
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const inside = s[at(x, y, z)] < 0;
        for (let axis = 0; axis < 3; axis++) {
          const [dx, dy, dz] = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
          if (x + dx >= nx || y + dy >= ny || z + dz >= nz) continue;
          if (inside === s[at(x + dx, y + dy, z + dz)] < 0) continue;
          // The two axes across the edge, in right-handed order.
          const [u, w] = axis === 0 ? [[0, 1, 0], [0, 0, 1]] : axis === 1 ? [[0, 0, 1], [1, 0, 0]] : [[1, 0, 0], [0, 1, 0]];
          const c = (i: number, j: number) => vert[at(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)];
          const [a, b, cc, d] = [c(1, 1), c(0, 1), c(0, 0), c(1, 0)];
          if (a < 0 || b < 0 || cc < 0 || d < 0) continue;
          if (inside) index.push(a, b, cc, a, cc, d);
          else index.push(a, cc, b, a, d, cc);
        }
      }
  return { position: new Float32Array(pos), index: new Uint32Array(index) };
}

/** Each vertex's neighbours along the mesh's edges. */
function rings(n: number, index: Uint32Array): number[][] {
  const nb = Array.from({ length: n }, () => new Set<number>());
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) nb[index[t + e]].add(index[t + ((e + 1) % 3)]).add(index[t + ((e + 2) % 3)]);
  return nb.map((s) => [...s]);
}

/** Taubin smoothing (shrink-free): the voxel steps go, the shape stays. */
function taubin(pos: Float32Array, index: Uint32Array, passes: number, weight?: Float32Array): void {
  const n = pos.length / 3;
  const ring = rings(n, index);
  const tmp = new Float32Array(pos.length);
  for (let k = 0; k < passes * 2; k++) {
    const fk = k % 2 ? -0.53 : 0.5;
    for (let i = 0; i < n; i++) {
      const f = weight ? fk * weight[i] : fk;
      const nb = ring[i];
      if (!nb.length) continue;
      for (let a = 0; a < 3; a++) {
        let m = 0;
        for (const u of nb) m += pos[u * 3 + a];
        tmp[i * 3 + a] = pos[i * 3 + a] + f * (m / nb.length - pos[i * 3 + a]);
      }
    }
    pos.set(tmp);
  }
}

/** Area-weighted vertex normals. */
function normals(pos: Float32Array, index: Uint32Array): Float32Array {
  const out = new Float32Array(pos.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const [ux, uy, uz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const [vx, vy, vz] = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) (out[i] += nx), (out[i + 1] += ny), (out[i + 2] += nz);
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    (out[i] /= l), (out[i + 1] /= l), (out[i + 2] /= l);
  }
  return out;
}
