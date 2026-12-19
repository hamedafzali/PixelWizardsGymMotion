import type { Skeleton } from "../../rig.js";
import { bounds, primDist, type Prim } from "../../sdf.js";
import type { V3 } from "../../types.js";
import { place } from "../layer.js";
import { MUSCULATURE } from "../muscles.js";
import { SKELETON } from "../skeleton.js";
import { SOFT } from "../envelope.js";

// DESIGN.md §6.3: one weight field for every layer. The weights are solved
// once per body, on a voxel grid round the skeleton, and every layer (muscle
// attachments, fascia, fat, skin) samples the same field, so two layers can
// never disagree about which bone moves a point.
//
// The method is harmonic weights, not bounded biharmonic ones (a deliberate,
// simpler choice; see the justification below). The domain is the body's
// own volume: every voxel within `margin` of a bone, a muscle or a soft
// shape of the placed layers (the same shapes the skin is grown on). A bone's
// voxels are held at weight 1 for that bone's frame and 0 for every other;
// everywhere else each frame's weight w_k solves Laplace's equation, with the
// domain's outer boundary free (zero normal derivative). Then:
//
//   - 0 <= w_k <= 1 everywhere, by the maximum principle (a harmonic function
//     takes its extremes on the boundary, and the Dirichlet data are 0 and 1);
//   - sum_k w_k = 1 everywhere, because the Dirichlet data sum to 1 and the
//     solve is linear, so the sum is the harmonic function that is 1 on every
//     bone: the constant 1;
//   - a limb's flesh round a bone takes that bone's frame: with the outer
//     surface free, the weight has no reason to leave a bone's cross-section
//     except along the bone, so it only changes towards the next bone, and
//     across a joint it falls from 1 to 0 over a distance of the order of the
//     limb's radius, which is the blend a joint should have.
//
// Bounded biharmonic weights (Jacobson et al. 2011) add smoothness at the
// handles (zero gradient there) at the price of a constrained quadratic
// program; the maximum principle already gives the bounds here, and the
// field is continuous with a finite gradient everywhere (reported by the
// tests). The one thing harmonic weights do not have, a flat start at the
// bone, does not matter for skinning, since a bone's own voxels are 1.
//
// Solved by preconditioned conjugate gradients on the voxel graph (the 7-point
// Laplacian restricted to the domain), one right-hand side per frame, in-repo.
// Samples are read back trilinearly, so the field is continuous between grid
// points; the four largest weights are kept, renormalised.

export interface WeightFieldOptions {
  /** Voxel size, metres. */
  h?: number;
  /** How far past the shapes of the bones, muscles and soft parts the domain reaches, metres. */
  margin?: number;
  /** How far from a bone's surface a voxel centre may be and still be held to that bone, in voxels (default one voxel: a thin bone is held where the grid can see it, and its flesh stays its own; half a voxel is the harmonic solution on the bone alone). */
  seedReach?: number;
  /** Passes of neighbour averaging over the solved weights, bones' own voxels included: softens the cliff where two bones lie within a voxel of each other (default 1; 0 leaves the harmonic solution as solved). */
  relax?: number;
  /** Conjugate-gradient stop: the residual's norm over the right-hand side's. */
  tol?: number;
}

/** A sample: up to four bone-frame indices (as `boneFrames`, `skinOf`) and their weights, summing to 1. */
export interface WeightSample {
  index: [number, number, number, number];
  weight: [number, number, number, number];
}

export interface WeightField {
  /** Frames the field has weights for (`boneFrames` indices 0 .. frames-1). */
  frames: number;
  h: number;
  /** Grid origin and size in voxels. */
  lo: V3;
  dims: [number, number, number];
  /** Voxels in the domain, and Dirichlet (bone) voxels among them. */
  active: number;
  seeds: number;
  /** Conjugate-gradient iterations per frame, and the worst final residual. */
  iterations: number[];
  residual: number;
  /** Bytes held by the grid. */
  bytes: number;
  /** The four largest weights at `p`, renormalised. */
  sample(p: V3): WeightSample;
  /** The same, written to `index[4 * at ..]` and `weight[4 * at ..]` with no allocation. */
  sampleInto(x: number, y: number, z: number, index: Uint16Array, weight: Float32Array, at: number): void;
  /** Whether all eight voxels round `p` are in the domain (otherwise the sample is extended from the nearest ones). */
  covered(p: V3): boolean;
  /** Every frame's weight at `p`, before truncation (length `frames`). */
  full(p: V3): Float64Array;
}

/** The three layers' shapes on a solved skeleton: every solid one, and which of them are bone, with each one's bone frame. */
function shapesOf(sk: Skeleton): { prims: Prim[]; follows: number[]; bone: boolean[] } {
  const prims: Prim[] = [];
  const follows: number[] = [];
  const bone: boolean[] = [];
  for (const [parts, isBone] of [[SKELETON, true], [MUSCULATURE, false], [SOFT, false]] as const) {
    const layer = place(parts, sk);
    layer.prims.forEach((p, i) => {
      if (p.sub) return;
      prims.push(p);
      follows.push(layer.follows[i]);
      bone.push(isBone);
    });
  }
  return { prims, follows, bone };
}

/** Smooth bone weights for a solved skeleton (best the bind pose), solved once. */
export function weightFieldOf(sk: Skeleton, o: WeightFieldOptions = {}): WeightField {
  const h = o.h ?? 0.02;
  const margin = o.margin ?? 0.04;
  const tol = o.tol ?? 1e-5;
  const { prims, follows, bone } = shapesOf(sk);
  const K = Math.max(...follows) + 1;

  // ── 1. The grid, the domain, and the bones' voxels ──
  const lo: V3 = [Infinity, Infinity, Infinity];
  const hi: V3 = [-Infinity, -Infinity, -Infinity];
  const box = prims.map(bounds);
  for (const [a, b] of box) for (let i = 0; i < 3; i++) [lo[i], hi[i]] = [Math.min(lo[i], a[i] - margin - h), Math.max(hi[i], b[i] + margin + h)];
  const dims = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1) as [number, number, number];
  const [nx, ny, nz] = dims;
  const N = nx * ny * nz;
  const near = new Float32Array(N).fill(Infinity);
  const nearBone = new Float32Array(N).fill(Infinity);
  const label = new Int16Array(N).fill(-1);
  prims.forEach((p, j) => {
    const [a, b] = box[j];
    const reach = margin + h;
    const [x0, y0, z0] = [0, 1, 2].map((i) => Math.max(0, Math.floor((a[i] - reach - lo[i]) / h)));
    const [x1, y1, z1] = [0, 1, 2].map((i, k) => Math.min(dims[k] - 1, Math.ceil((b[i] + reach - lo[i]) / h)));
    for (let z = z0; z <= z1; z++)
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const d = primDist(p, lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
          const v = x + nx * (y + ny * z);
          if (d < near[v]) near[v] = d;
          if (bone[j] && d < nearBone[v]) [nearBone[v], label[v]] = [d, follows[j]];
        }
  });
  // A bone's voxel: its centre within about half a voxel of the surface, so thin bones are not missed.
  const seedReach = (o.seedReach ?? 1) * h;
  const slot = new Int32Array(N).fill(-1);
  let active = 0;
  for (let v = 0; v < N; v++) if (near[v] <= margin) slot[v] = active++;
  const cell = new Int32Array(active); // voxel of each slot
  for (let v = 0; v < N; v++) if (slot[v] >= 0) cell[slot[v]] = v;
  const seedOf = new Int16Array(active).fill(-1); // frame held at 1, or -1 for a free voxel
  let seeds = 0;
  for (let s = 0; s < active; s++) if (nearBone[cell[s]] <= seedReach) (seedOf[s] = label[cell[s]]), seeds++;

  // The domain's graph: six neighbours each, -1 where outside (free boundary).
  const nb = new Int32Array(active * 6).fill(-1);
  const steps = [1, -1, nx, -nx, nx * ny, -nx * ny];
  for (let s = 0; s < active; s++) {
    const v = cell[s];
    const [x, y, z] = [v % nx, Math.floor(v / nx) % ny, Math.floor(v / (nx * ny))];
    for (let k = 0; k < 6; k++) {
      if ((k === 0 && x === nx - 1) || (k === 1 && x === 0) || (k === 2 && y === ny - 1) || (k === 3 && y === 0) || (k === 4 && z === nz - 1) || (k === 5 && z === 0)) continue;
      nb[s * 6 + k] = slot[v + steps[k]];
    }
  }
  const deg = new Float64Array(active);
  for (let s = 0; s < active; s++) for (let k = 0; k < 6; k++) if (nb[s * 6 + k] >= 0) deg[s]++;

  // ── 2. One conjugate-gradient solve per frame ──
  // Free rows: deg_i w_i - sum over free neighbours w_j = sum over bone neighbours of their value.
  const free: number[] = [];
  for (let s = 0; s < active; s++) if (seedOf[s] < 0) free.push(s);
  const nf = free.length;
  const row = new Int32Array(active).fill(-1);
  free.forEach((s, i) => (row[s] = i));
  const w = new Float32Array(active * K);
  const iterations: number[] = [];
  let worst = 0;
  const x = new Float64Array(nf), r = new Float64Array(nf), z = new Float64Array(nf), p = new Float64Array(nf), q = new Float64Array(nf), b = new Float64Array(nf);
  const mul = (src: Float64Array, dst: Float64Array) => {
    for (let i = 0; i < nf; i++) {
      const s = free[i];
      let acc = deg[s] * src[i];
      for (let k = 0; k < 6; k++) {
        const j = nb[s * 6 + k];
        if (j >= 0 && row[j] >= 0) acc -= src[row[j]];
      }
      dst[i] = acc;
    }
  };
  for (let f = 0; f < K; f++) {
    let bnorm = 0;
    for (let i = 0; i < nf; i++) {
      const s = free[i];
      let acc = 0;
      for (let k = 0; k < 6; k++) {
        const j = nb[s * 6 + k];
        if (j >= 0 && seedOf[j] === f) acc++;
      }
      b[i] = acc;
      bnorm += acc * acc;
    }
    if (bnorm === 0) {
      iterations.push(0);
      for (let s = 0; s < active; s++) w[s * K + f] = seedOf[s] === f ? 1 : 0;
      continue;
    }
    bnorm = Math.sqrt(bnorm);
    x.fill(0);
    r.set(b);
    for (let i = 0; i < nf; i++) z[i] = r[i] / deg[free[i]];
    p.set(z);
    let rz = 0;
    for (let i = 0; i < nf; i++) rz += r[i] * z[i];
    let it = 0;
    let rn = bnorm;
    while (it < 2000 && rn > tol * bnorm) {
      mul(p, q);
      let pq = 0;
      for (let i = 0; i < nf; i++) pq += p[i] * q[i];
      const alpha = rz / pq;
      rn = 0;
      for (let i = 0; i < nf; i++) {
        x[i] += alpha * p[i];
        r[i] -= alpha * q[i];
        rn += r[i] * r[i];
      }
      rn = Math.sqrt(rn);
      let rzNew = 0;
      for (let i = 0; i < nf; i++) {
        z[i] = r[i] / deg[free[i]];
        rzNew += r[i] * z[i];
      }
      const beta = rzNew / rz;
      rz = rzNew;
      for (let i = 0; i < nf; i++) p[i] = z[i] + beta * p[i];
      it++;
    }
    iterations.push(it);
    worst = Math.max(worst, rn / bnorm);
    for (let s = 0; s < active; s++) w[s * K + f] = seedOf[s] === f ? 1 : seedOf[s] >= 0 ? 0 : x[row[s]];
  }
  // Numerical noise: keep every voxel non-negative and summing to 1 (a domain piece no bone reaches takes the torso).
  for (let s = 0; s < active; s++) {
    let sum = 0;
    for (let f = 0; f < K; f++) sum += w[s * K + f] = Math.max(0, w[s * K + f]);
    if (sum < 1e-9) w[s * K] = 1;
    else for (let f = 0; f < K; f++) w[s * K + f] /= sum;
  }

  // Averaging with the neighbours keeps every weight in [0, 1] and every sum at 1 (a convex combination of such vectors).
  const passes = o.relax ?? 1;
  if (passes > 0) {
    let cur = w;
    let nxt = new Float32Array(w.length);
    for (let it = 0; it < passes; it++) {
      for (let s = 0; s < active; s++) {
        let n = 0;
        for (let f = 0; f < K; f++) nxt[s * K + f] = cur[s * K + f];
        for (let k = 0; k < 6; k++) {
          const j = nb[s * 6 + k];
          if (j < 0) continue;
          n++;
          for (let f = 0; f < K; f++) nxt[s * K + f] += cur[j * K + f];
        }
        for (let f = 0; f < K; f++) nxt[s * K + f] /= n + 1;
      }
      [cur, nxt] = [nxt, cur];
    }
    if (cur !== w) w.set(cur);
  }

  // ── 3. Reading it back ──
  const acc = new Float64Array(K);
  const gather = (px: number, py: number, pz: number): number => {
    // Trilinear over the voxels in the domain (renormalised over the ones that are), growing outward when none is.
    const gx = (px - lo[0]) / h, gy = (py - lo[1]) / h, gz = (pz - lo[2]) / h;
    let ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    let fx = gx - ix, fy = gy - iy, fz = gz - iz;
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx - 1 || iy >= ny - 1 || iz >= nz - 1) {
      [ix, iy, iz] = [Math.min(nx - 2, Math.max(0, ix)), Math.min(ny - 2, Math.max(0, iy)), Math.min(nz - 2, Math.max(0, iz))];
      [fx, fy, fz] = [Math.min(1, Math.max(0, gx - ix)), Math.min(1, Math.max(0, gy - iy)), Math.min(1, Math.max(0, gz - iz))];
    }
    acc.fill(0);
    let total = 0;
    for (let c = 0; c < 8; c++) {
      const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
      const s = slot[ix + dx + nx * (iy + dy + ny * (iz + dz))];
      if (s < 0) continue;
      const t = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
      if (t <= 0) continue;
      total += t;
      for (let f = 0; f < K; f++) acc[f] += t * w[s * K + f];
    }
    if (total > 0) return total;
    // None of the eight: the nearest domain voxel within a few steps, by shells.
    for (let R = 2; R <= 12; R++) {
      let best = -1, bd = Infinity;
      for (let dz = -R; dz <= R + 1; dz++)
        for (let dy = -R; dy <= R + 1; dy++)
          for (let dx = -R; dx <= R + 1; dx++) {
            const X = ix + dx, Y = iy + dy, Z = iz + dz;
            if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
            const s = slot[X + nx * (Y + ny * Z)];
            if (s < 0) continue;
            const d = (X - gx) ** 2 + (Y - gy) ** 2 + (Z - gz) ** 2;
            if (d < bd) [bd, best] = [d, s];
          }
      if (best >= 0) {
        for (let f = 0; f < K; f++) acc[f] = w[best * K + f];
        return 1;
      }
    }
    acc.fill(0);
    acc[0] = 1;
    return 1;
  };
  const top = [0, 0, 0, 0];
  const ids = [-1, -1, -1, -1];
  const vals = [-1, -1, -1, -1];
  const sampleInto = (px: number, py: number, pz: number, index: Uint16Array, weight: Float32Array, at: number): void => {
    const total = gather(px, py, pz);
    // The four largest, by insertion.
    ids[0] = ids[1] = ids[2] = ids[3] = -1;
    vals[0] = vals[1] = vals[2] = vals[3] = -1;
    for (let f = 0; f < K; f++) {
      const v = acc[f];
      if (v <= vals[3]) continue;
      let k = 3;
      while (k > 0 && v > vals[k - 1]) [ids[k], vals[k], k] = [ids[k - 1], vals[k - 1], k - 1];
      [ids[k], vals[k]] = [f, v];
    }
    for (let k = 0; k < 4; k++) top[k] = Math.max(0, vals[k]);
    const sum = top[0] + top[1] + top[2] + top[3] || total;
    for (let k = 0; k < 4; k++) {
      index[at * 4 + k] = ids[k] < 0 ? 0 : ids[k];
      weight[at * 4 + k] = ids[k] < 0 ? 0 : top[k] / sum;
    }
  };
  const index1 = new Uint16Array(4), weight1 = new Float32Array(4);
  return {
    frames: K,
    h,
    lo,
    dims,
    active,
    seeds,
    iterations,
    residual: worst,
    bytes: N * 4 + active * (4 + 6 * 4 + 2 + 8 * 2) + w.byteLength,
    sample(pt) {
      sampleInto(pt[0], pt[1], pt[2], index1, weight1, 0);
      return { index: [index1[0], index1[1], index1[2], index1[3]], weight: [weight1[0], weight1[1], weight1[2], weight1[3]] };
    },
    sampleInto,
    covered(pt) {
      const gx = (pt[0] - lo[0]) / h, gy = (pt[1] - lo[1]) / h, gz = (pt[2] - lo[2]) / h;
      const [ix, iy, iz] = [Math.floor(gx), Math.floor(gy), Math.floor(gz)];
      if (ix < 0 || iy < 0 || iz < 0 || ix >= nx - 1 || iy >= ny - 1 || iz >= nz - 1) return false;
      for (let c = 0; c < 8; c++) if (slot[ix + (c & 1) + nx * (iy + ((c >> 1) & 1) + ny * (iz + ((c >> 2) & 1)))] < 0) return false;
      return true;
    },
    full(pt) {
      const total = gather(pt[0], pt[1], pt[2]);
      return Float64Array.from(acc, (v) => v / total);
    },
  };
}
