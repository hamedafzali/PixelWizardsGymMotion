import type { Skeleton } from "../rig.js";
import { bounds, field, type Prim } from "../sdf.js";
import type { V3 } from "../types.js";
import { SKELETON } from "./skeleton.js";
import { place } from "./layer.js";
import { musclesOf, type MuscleMesh } from "./muscle/mesh.js";

// The fascia surface (DESIGN.md §4.4): the outer boundary of the muscles and
// bones, joined into one closed wrap per body. It is stored as a signed
// distance (negative inside) on a coarse grid, with a triangle mesh taken from
// that grid. It is the deep surface fat sits on (§7) and part of the target S
// the skin is fitted to (§6.2).
//
// How it is made, and what each number is:
//  1. The bones (exact, from their shape field) and the muscle meshes (exact
//     point-to-triangle distance) give the distance `d` to the body beneath,
//     exactly within `BAND` of it and from a distance transform beyond.
//  2. The body is grown by `close`, the part of the space outside it is found
//     by flooding in from the grid's edge (so every void between compartments
//     and inside the muscles is filled), and the grown body is shrunk again by
//     the same amount. Grooves narrower than about twice `close` stay bridged;
//     everything else comes back to the body. This is the existing
//     envelope's closing (envelope.ts, CLOSE) applied to the bare anatomy.
//  3. The result is joined (a union) with the body grown by `margin`, taken
//     from the exact distance. That puts a floor under the wrap: wherever the
//     voxel steps of the closing would cut into a muscle, the wrap is `margin`
//     out from it instead, so nothing is left outside it.

export interface FasciaOptions {
  /** Grid step, metres. Tuned: the coarsest step that holds the 0.5 mm containment bound on the reference, male and female bodies (7 mm fails it on the bones). */
  h?: number;
  /** Grooves narrower than about twice this are bridged, metres. Authored: a few millimetres past the fascial gap of §4.4 step 3 (0.5–1 mm), enough to span the grooves between adjacent compartments. */
  close?: number;
  /** The wrap stands at least this far out from every muscle and bone, metres. Tuned against the 0.5 mm containment bound with the surface nets' own error. */
  margin?: number;
  /** How far inside the wrap surface points are held, as a fraction of `h` (default `TARGET_PER_H`). */
  hold?: number;
  /** The bones' shapes (default: the skeleton layer). */
  bones?: readonly Prim[];
  /** The muscle meshes (default: `musclesOf`, baseline builder). */
  muscles?: readonly Pick<MuscleMesh, "position" | "index">[];
}

export interface Fascia {
  /** The grid: world position of voxel (0, 0, 0), the step, and the voxel counts. */
  origin: V3;
  h: number;
  dims: [number, number, number];
  /** Signed distance, metres, negative inside the wrap; voxel (x, y, z) is at x + nx · (y + ny · z). Accurate (exact to the body) near the surface, an estimate away from it. */
  sd: Float32Array;
  /** Pieces of the wrap that stood apart from the rest and were joined to it by a channel of nodes (specks at the tips of thin muscles). */
  joined: number;
  /** The signed distance at a point, by trilinear interpolation. Outside the grid it grows with the distance from it. */
  sample(p: V3): number;
  /** The wrap as triangles (outward-facing, closed). */
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
}

/** How far inside the wrap the surface points are held by the carving step, as a fraction of the grid step. Tuned against the 0.5 mm containment bound, to leave room for the surface nets' own error (which grows with the step). */
const TARGET_PER_H = 0.3;

const DEFAULTS = { h: 0.006, close: 0.012, margin: 0.001 };

export function fasciaOf(sk: Skeleton, o: FasciaOptions = {}): Fascia {
  const h = o.h ?? DEFAULTS.h, r = o.close ?? DEFAULTS.close, margin = o.margin ?? DEFAULTS.margin;
  const bones = o.bones ?? place(SKELETON, sk).prims;
  const muscles = o.muscles ?? musclesOf(sk, bones);
  // Exact distances are kept this far out; beyond it the transform takes over.
  const band = 2 * h;

  // ── Grid ──
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const m of muscles) for (let i = 0; i < m.position.length; i += 3) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], m.position[i + k])), (hi[k] = Math.max(hi[k], m.position[i + k]));
  const box = bones.map(bounds);
  bones.forEach((s, i) => {
    if (s.sub) return;
    for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], box[i][0][k])), (hi[k] = Math.max(hi[k], box[i][1][k]));
  });
  const pad = r + band + 3 * h;
  const origin = lo.map((v) => v - pad) as V3;
  const dims = [0, 1, 2].map((k) => Math.ceil((hi[k] + pad - origin[k]) / h) + 1) as [number, number, number];
  const [nx, ny, nz] = dims, N = nx * ny * nz, nxy = nx * ny;
  const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);

  // ── 1. Distance to the body beneath, exact within `band` ──
  const d = new Float32Array(N).fill(1e3);
  const cell = (v: number, k: number) => (v - origin[k]) / h;
  // Cells a muscle surface passes through: its thin parts are held on to below.
  const touched = new Uint8Array(N);
  for (const m of muscles) {
    const p = m.position, ix = m.index;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      const from: number[] = [], to: number[] = [];
      for (let k = 0; k < 3; k++) {
        from.push(Math.max(0, Math.floor(cell(Math.min(p[a + k], p[b + k], p[c + k]) - band, k))));
        to.push(Math.min(dims[k] - 1, Math.ceil(cell(Math.max(p[a + k], p[b + k], p[c + k]) + band, k))));
      }
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let x = from[0]; x <= to[0]; x++) {
            const q = at(x, y, z);
            const dd = triangleDistance(origin[0] + x * h, origin[1] + y * h, origin[2] + z * h, p, a, b, c);
            if (dd < d[q]) d[q] = dd;
          }
      const cl = [0, 1, 2].map((k) => Math.max(0, Math.floor(cell(Math.min(p[a + k], p[b + k], p[c + k]), k)))), ch = [0, 1, 2].map((k) => Math.min(dims[k] - 2, Math.floor(cell(Math.max(p[a + k], p[b + k], p[c + k]), k))));
      for (let z = cl[2]; z <= ch[2]; z++)
        for (let y = cl[1]; y <= ch[1]; y++)
          for (let x = cl[0]; x <= ch[0]; x++)
            if (!touched[at(x, y, z)] && meetsCell(p, a, b, c, origin[0] + (x + 0.5) * h, origin[1] + (y + 0.5) * h, origin[2] + (z + 0.5) * h, h / 2)) touched[at(x, y, z)] = 1;
    }
  }
  const boneSolid = sampleBones(bones, box, d, origin, dims, h, band);

  // Beyond the band: the exact distance of the nearest voxel inside it, plus the way there.
  const sq = new Float32Array(N);
  const near = new Int32Array(N);
  for (let v = 0; v < N; v++) [sq[v], near[v]] = d[v] <= band ? [0, v] : [INF, -1];
  edt(sq, near, dims);
  for (let v = 0; v < N; v++) if (d[v] > band) d[v] = near[v] >= 0 ? d[near[v]] + Math.sqrt(sq[v]) * h : 1e3;

  // ── 2. Grow by `close`, flood in from the edge, shrink by `close` ──
  const outside = new Uint8Array(N);
  const queue = near;
  let [head, tail] = [0, 0];
  const seed = (v: number) => {
    if (!outside[v] && d[v] > r) (outside[v] = 1), (queue[tail++] = v);
  };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) seed(at(x, y, z));
  while (head < tail) {
    const v = queue[head++];
    const x = v % nx, y = Math.floor(v / nx) % ny, z = Math.floor(v / nxy);
    if (x < nx - 1) seed(v + 1);
    if (x > 0) seed(v - 1);
    if (y < ny - 1) seed(v + nx);
    if (y > 0) seed(v - nx);
    if (z < nz - 1) seed(v + nxy);
    if (z > 0) seed(v - nxy);
  }
  for (let v = 0; v < N; v++) [sq[v], near[v]] = outside[v] ? [0, v] : [INF, -1];
  edt(sq, near, dims);
  // Voxel centres are up to a step from the boundary: half a step is the mean.
  // Here `sd` is the grown body shrunk by `close`, as a distance (zero where the depth in the grown body is `close`); the voxel steps go with a light blur.
  const sd = sq;
  for (let v = 0; v < N; v++) sd[v] = outside[v] ? d[v] : r - Math.max(0, Math.sqrt(sq[v]) * h - h / 2);
  for (let axis = 0; axis < 3; axis++) blur(sd, dims, axis, 1);

  // ── 3. The floor: the body grown by `margin` ──
  for (let v = 0; v < N; v++) {
    const closed = sd[v];
    const floor = d[v] - margin;
    sd[v] = Math.min(closed, floor);
  }

  // ── 4. Thin parts ──
  // A muscle thinner than about a cell can fall between the nodes and leave a speck or a break in the wrap.
  // Every cell its surface passes through, that the wrap does not already hold, is taken in whole.
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        if (!touched[at(x, y, z)]) continue;
        let held = false;
        for (let c = 0; c < 8 && !held; c++) held = sd[at(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2))] < 0;
        if (held) continue;
        for (let c = 0; c < 8; c++) sd[at(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2))] = -0.1 * h;
      }

  // ── 5. Containment ──
  // The distance is not linear between nodes, so the wrap can cut a corner of a muscle or bone. Wherever a surface point
  // of either (muscle vertices, edge midpoints and triangle centres; the bones' solid at half steps) is not inside it by
  // `TARGET`, the eight nodes around it are lowered by the shortfall. Lowering only deepens the others, so one pass is enough.
  const TARGET = (o.hold ?? TARGET_PER_H) * h;
  const carve = (qx: number, qy: number, qz: number) => {
    const fx = (qx - origin[0]) / h, fy = (qy - origin[1]) / h, fz = (qz - origin[2]) / h;
    const x0 = Math.min(nx - 2, Math.max(0, Math.floor(fx))), y0 = Math.min(ny - 2, Math.max(0, Math.floor(fy))), z0 = Math.min(nz - 2, Math.max(0, Math.floor(fz)));
    const [tx, ty, tz] = [fx - x0, fy - y0, fz - z0], base = at(x0, y0, z0);
    const w = (i: number) => ((i & 1) ? tx : 1 - tx) * (((i >> 1) & 1) ? ty : 1 - ty) * ((i >> 2) ? tz : 1 - tz);
    let v = 0;
    for (let i = 0; i < 8; i++) v += w(i) * sd[base + (i & 1) + nx * (((i >> 1) & 1) + ny * (i >> 2))];
    if (v <= -TARGET) return;
    const delta = v + TARGET;
    for (let i = 0; i < 8; i++) sd[base + (i & 1) + nx * (((i >> 1) & 1) + ny * (i >> 2))] -= delta;
  };
  for (const m of muscles) {
    const p = m.position, ix = m.index;
    for (let i = 0; i < p.length; i += 3) carve(p[i], p[i + 1], p[i + 2]);
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      carve((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
      carve((p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2, (p[a + 2] + p[b + 2]) / 2);
      carve((p[b] + p[c]) / 2, (p[b + 1] + p[c + 1]) / 2, (p[b + 2] + p[c + 2]) / 2);
      carve((p[c] + p[a]) / 2, (p[c + 1] + p[a + 1]) / 2, (p[c + 2] + p[a + 2]) / 2);
    }
  }
  for (let i = 0; i < boneSolid.length; i += 3) carve(boneSolid[i], boneSolid[i + 1], boneSolid[i + 2]);

  // ── 6. One piece, no pockets ──
  // Where a muscle's tip stands off the rest by more than the closing reaches, the wrap around it is a piece of its own
  // (a speck of a node or two): each such piece is joined to the largest by a one-node channel, straight along the axes.
  // A speck of space enclosed by the wrap (a bubble) is filled. Two nodes inside that touch only across the diagonal of
  // a face make the surface pinch there (an edge of four triangles): the nearer of the other two nodes is taken in.
  // Each step can leave work for the others, and each only lowers nodes, so they go round until nothing changes.
  let joined = 0;
  for (let round = 0; round < 6; round++) {
    const pieces = joinPieces(sd, dims, 0.1 * h), pockets = fillPockets(sd, dims, 0.1 * h), diagonals = joinDiagonals(sd, dims, 0.1 * h);
    joined += pieces;
    if (!pieces && !pockets && !diagonals) break;
  }

  const mesh = surfaceNets(sd, near, dims, origin, h);
  const normal = normals(mesh.position, mesh.index);
  const sample = (p: V3): number => {
    let [fx, fy, fz] = [0, 1, 2].map((k) => (p[k] - origin[k]) / h);
    let excess = 0;
    for (const [k, f] of [fx, fy, fz].entries()) {
      const over = f < 0 ? -f : f > dims[k] - 1 ? f - (dims[k] - 1) : 0;
      excess += over * over;
    }
    fx = Math.min(nx - 1, Math.max(0, fx)); fy = Math.min(ny - 1, Math.max(0, fy)); fz = Math.min(nz - 1, Math.max(0, fz));
    const x0 = Math.min(nx - 2, Math.floor(fx)), y0 = Math.min(ny - 2, Math.floor(fy)), z0 = Math.min(nz - 2, Math.floor(fz));
    const [tx, ty, tz] = [fx - x0, fy - y0, fz - z0];
    const g = (dx: number, dy: number, dz: number) => sd[at(x0 + dx, y0 + dy, z0 + dz)];
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const v = lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), tx), lerp(g(0, 1, 0), g(1, 1, 0), tx), ty), lerp(lerp(g(0, 0, 1), g(1, 0, 1), tx), lerp(g(0, 1, 1), g(1, 1, 1), tx), ty), tz);
    return v + Math.sqrt(excess) * h;
  };
  return { origin, h, dims, sd, joined, sample, position: mesh.position, normal, index: mesh.index };
}

/** The bones' own field (smooth union of their shapes), where it is within `band` of the surface. Blocks of voxels, each with the shapes that can reach it, as `meshField` does. */
function sampleBones(prims: readonly Prim[], box: [V3, V3][], d: Float32Array, origin: V3, dims: [number, number, number], h: number, band: number): number[] {
  // Also returned: points of the bones' solid and its skin (within 0.5 mm) at half steps between the nodes, to check the wrap against.
  const solid: number[] = [];
  const BLOCK = 8, [nx, ny] = dims;
  // A shape's reach is its own blend or the widest blend of any later shape near it (smooth unions don't commute).
  const kk = prims.map((s) => s.k);
  for (let j = prims.length - 1; j > 0; j--) {
    const [a, b] = box[j], k = prims[j].k;
    for (let i = 0; i < j; i++) {
      if (kk[i] >= k) continue;
      const [c, e] = box[i];
      if (c[0] < b[0] + k && e[0] > a[0] - k && c[1] < b[1] + k && e[1] > a[1] - k && c[2] < b[2] + k && e[2] > a[2] - k) kk[i] = k;
    }
  }
  const nb = dims.map((n) => Math.ceil(n / BLOCK));
  const lists = new Map<number, number[]>();
  prims.forEach((_, i) => {
    const pad = kk[i] + band + 2 * h;
    const from = [0, 1, 2].map((k) => Math.max(0, Math.floor((box[i][0][k] - pad - origin[k]) / (h * BLOCK))));
    const to = [0, 1, 2].map((k) => Math.min(nb[k] - 1, Math.floor((box[i][1][k] + pad - origin[k]) / (h * BLOCK))));
    for (let bz = from[2]; bz <= to[2]; bz++)
      for (let by = from[1]; by <= to[1]; by++)
        for (let bx = from[0]; bx <= to[0]; bx++) {
          const id = bx + nb[0] * (by + nb[1] * bz);
          (lists.get(id) ?? lists.set(id, []).get(id)!).push(i);
        }
  });
  const half = (BLOCK * h * Math.sqrt(3)) / 2;
  for (const [id, list] of lists) {
    const bx = id % nb[0], by = Math.floor(id / nb[0]) % nb[1], bz = Math.floor(id / (nb[0] * nb[1]));
    const [x0, y0, z0] = [bx * BLOCK, by * BLOCK, bz * BLOCK];
    // The block is skipped if its centre is too far from the shapes for any of it to be in the band (the field is nearly 1-Lipschitz; the slack is a blend radius).
    const fc = field(prims, list, origin[0] + (x0 + BLOCK / 2) * h, origin[1] + (y0 + BLOCK / 2) * h, origin[2] + (z0 + BLOCK / 2) * h);
    if (fc > half + band + 0.01) continue;
    for (let z = z0; z < Math.min(dims[2], z0 + BLOCK); z++)
      for (let y = y0; y < Math.min(ny, y0 + BLOCK); y++)
        for (let x = x0; x < Math.min(nx, x0 + BLOCK); x++) {
          const f = field(prims, list, origin[0] + x * h, origin[1] + y * h, origin[2] + z * h);
          const v = x + nx * (y + ny * z);
          const u = f < 0 ? 0 : f;
          if (u < d[v]) d[v] = u;
          if (f > 0.87 * h) continue;
          for (let o = 1; o < 8; o++) {
            const [ox, oy, oz] = [(o & 1) * 0.5, ((o >> 1) & 1) * 0.5, (o >> 2) * 0.5];
            const [qx, qy, qz] = [origin[0] + (x + ox) * h, origin[1] + (y + oy) * h, origin[2] + (z + oz) * h];
            if (field(prims, list, qx, qy, qz) <= 0.0005) solid.push(qx, qy, qz);
          }
        }
  }
  return solid;
}

const INF = 1e20;

/** Squared Euclidean distance transform (Felzenszwalb and Huttenlocher), in voxels, in place: `sq` is 0 at the seeds and INF elsewhere, `near` holds the seeds' indices; afterwards each voxel has its squared distance to, and the index of, the nearest seed. */
function edt(sq: Float32Array, near: Int32Array, [nx, ny, nz]: number[]): void {
  const n = Math.max(nx, ny, nz);
  const f = new Float64Array(n), fe = new Int32Array(n), v = new Int32Array(n), zz = new Float64Array(n + 1);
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
  const dims = [nx, ny, nz], strides = [1, nx, nx * ny];
  const stride = strides[axis], len = dims[axis];
  const tmp = new Float32Array(len);
  const [a, b] = [0, 1, 2].filter((i) => i !== axis);
  for (let j = 0; j < dims[b]; j++)
    for (let i = 0; i < dims[a]; i++) {
      const start = i * strides[a] + j * strides[b];
      let sum = 0;
      for (let q = -r; q <= r; q++) sum += g[start + Math.min(len - 1, Math.max(0, q)) * stride];
      for (let q = 0; q < len; q++) {
        tmp[q] = sum / (2 * r + 1);
        sum += g[start + Math.min(len - 1, q + r + 1) * stride] - g[start + Math.max(0, q - r) * stride];
      }
      for (let q = 0; q < len; q++) g[start + q * stride] = tmp[q];
    }
}

/** Naive surface nets on a sampled field (negative inside): a vertex per cell the surface crosses, a quad per crossed edge, facing out. `vert` is scratch, one per voxel. */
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
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const inside = s[at(x, y, z)] < 0;
        for (let axis = 0; axis < 3; axis++) {
          const [dx, dy, dz] = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
          if (x + dx >= nx || y + dy >= ny || z + dz >= nz) continue;
          if (inside === s[at(x + dx, y + dy, z + dz)] < 0) continue;
          const [u, w] = axis === 0 ? [[0, 1, 0], [0, 0, 1]] : axis === 1 ? [[0, 0, 1], [1, 0, 0]] : [[1, 0, 0], [0, 1, 0]];
          const c = (i: number, j: number) => vert[at(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)];
          const [a, b, cc, e] = [c(1, 1), c(0, 1), c(0, 0), c(1, 0)];
          if (a < 0 || b < 0 || cc < 0 || e < 0) continue;
          if (inside) index.push(a, b, cc, a, cc, e);
          else index.push(a, cc, b, a, e, cc);
        }
      }
  return { position: new Float32Array(pos), index: new Uint32Array(index) };
}

/** Area-weighted vertex normals. */
function normals(pos: Float32Array, index: Uint32Array): Float32Array {
  const out = new Float32Array(pos.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const [ux, uy, uz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const [vx, vy, vz] = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) out[i + k] += n[k];
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    for (let k = 0; k < 3; k++) out[i + k] /= l;
  }
  return out;
}

/** Labels the connected nodes inside (6-neighbours) and joins every piece but the largest to it by a channel of nodes set to `-depth`. Returns the number of pieces joined. */
function joinPieces(s: Float32Array, dims: [number, number, number], depth: number): number {
  const [nx, ny, nz] = dims, N = nx * ny * nz, nxy = nx * ny;
  const label = new Int32Array(N), queue = new Int32Array(N);
  const sizes: number[] = [0], first: number[] = [0];
  for (let v0 = 0; v0 < N; v0++) {
    if (s[v0] >= 0 || label[v0]) continue;
    const id = sizes.length;
    let [head, tail] = [0, 0];
    label[v0] = id;
    queue[tail++] = v0;
    while (head < tail) {
      const v = queue[head++];
      const x = v % nx, y = Math.floor(v / nx) % ny, z = Math.floor(v / nxy);
      const visit = (u: number) => {
        if (s[u] < 0 && !label[u]) (label[u] = id), (queue[tail++] = u);
      };
      if (x < nx - 1) visit(v + 1);
      if (x > 0) visit(v - 1);
      if (y < ny - 1) visit(v + nx);
      if (y > 0) visit(v - nx);
      if (z < nz - 1) visit(v + nxy);
      if (z > 0) visit(v - nxy);
    }
    sizes.push(tail);
    first.push(v0);
  }
  if (sizes.length <= 2) return 0;
  let main = 1;
  for (let i = 2; i < sizes.length; i++) if (sizes[i] > sizes[main]) main = i;
  // Distance to the main piece from everywhere, and which node of it is nearest.
  const sq = new Float32Array(N), near = queue;
  for (let v = 0; v < N; v++) [sq[v], near[v]] = label[v] === main ? [0, v] : [INF, -1];
  edt(sq, near, dims);
  const best = new Float64Array(sizes.length).fill(Infinity), at = new Int32Array(sizes.length).fill(-1);
  for (let v = 0; v < N; v++) {
    const l = label[v];
    if (l && l !== main && sq[v] < best[l]) [best[l], at[l]] = [sq[v], v];
  }
  let joined = 0;
  for (let l = 1; l < sizes.length; l++) {
    if (l === main || at[l] < 0) continue;
    const from = at[l], to = near[from];
    let [x, y, z] = [from % nx, Math.floor(from / nx) % ny, Math.floor(from / nxy)];
    const [tx, ty, tz] = [to % nx, Math.floor(to / nx) % ny, Math.floor(to / nxy)];
    const lower = () => {
      const v = x + nx * (y + ny * z);
      if (s[v] >= 0) s[v] = -depth;
    };
    while (x !== tx) (x += Math.sign(tx - x)), lower();
    while (y !== ty) (y += Math.sign(ty - y)), lower();
    while (z !== tz) (z += Math.sign(tz - z)), lower();
    joined++;
  }
  return joined;
}

/** Sets every node outside the wrap that cannot be reached from the grid's edge through nodes outside it to `-depth`. Returns how many. */
function fillPockets(s: Float32Array, [nx, ny, nz]: number[], depth: number): number {
  const N = nx * ny * nz, nxy = nx * ny;
  const reached = new Uint8Array(N), queue = new Int32Array(N);
  let [head, tail] = [0, 0];
  const visit = (u: number) => {
    if (s[u] >= 0 && !reached[u]) (reached[u] = 1), (queue[tail++] = u);
  };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) visit(x + nx * (y + ny * z));
  while (head < tail) {
    const v = queue[head++];
    const x = v % nx, y = Math.floor(v / nx) % ny, z = Math.floor(v / nxy);
    if (x < nx - 1) visit(v + 1);
    if (x > 0) visit(v - 1);
    if (y < ny - 1) visit(v + nx);
    if (y > 0) visit(v - nx);
    if (z < nz - 1) visit(v + nxy);
    if (z > 0) visit(v - nxy);
  }
  let n = 0;
  for (let v = 0; v < N; v++) if (s[v] >= 0 && !reached[v]) (s[v] = -depth), n++;
  return n;
}

/** One sweep over every grid face: where two diagonal nodes are inside and the other two outside, the outside one nearer the surface goes in. How many nodes it took in. */
function joinDiagonals(s: Float32Array, [nx, ny, nz]: number[], inside: number): number {
  let changed = 0;
  const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const face = (i0: number, i1: number, i2: number, i3: number) => {
    // Corners in order around the face: i0 i1 i2 i3 (i0, i2 diagonal; i1, i3 diagonal).
    const a = s[i0] < 0, b = s[i1] < 0, c = s[i2] < 0, d = s[i3] < 0;
    if (a === c && b === d && a !== b) {
      const out = a ? [i1, i3] : [i0, i2];
      const pick = s[out[0]] <= s[out[1]] ? out[0] : out[1];
      s[pick] = -inside;
      changed++;
    }
  };
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        if (x < nx - 1 && y < ny - 1) face(at(x, y, z), at(x + 1, y, z), at(x + 1, y + 1, z), at(x, y + 1, z));
        if (x < nx - 1 && z < nz - 1) face(at(x, y, z), at(x + 1, y, z), at(x + 1, y, z + 1), at(x, y, z + 1));
        if (y < ny - 1 && z < nz - 1) face(at(x, y, z), at(x, y + 1, z), at(x, y + 1, z + 1), at(x, y, z + 1));
      }
  return changed;
}

/** Whether the triangle (a, b, c) of a position array meets the cube centred (cx, cy, cz) with half-size `e` (separating axes, Akenine-Möller). */
function meetsCell(p: ArrayLike<number>, a: number, b: number, c: number, cx: number, cy: number, cz: number, e: number): boolean {
  const v = [[p[a] - cx, p[a + 1] - cy, p[a + 2] - cz], [p[b] - cx, p[b + 1] - cy, p[b + 2] - cz], [p[c] - cx, p[c + 1] - cy, p[c + 2] - cz]];
  for (let k = 0; k < 3; k++) if (Math.min(v[0][k], v[1][k], v[2][k]) > e || Math.max(v[0][k], v[1][k], v[2][k]) < -e) return false;
  const f = [[v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], [v[2][0] - v[1][0], v[2][1] - v[1][1], v[2][2] - v[1][2]], [v[0][0] - v[2][0], v[0][1] - v[2][1], v[0][2] - v[2][2]]];
  const n = [f[0][1] * f[1][2] - f[0][2] * f[1][1], f[0][2] * f[1][0] - f[0][0] * f[1][2], f[0][0] * f[1][1] - f[0][1] * f[1][0]];
  if (Math.abs(n[0] * v[0][0] + n[1] * v[0][1] + n[2] * v[0][2]) > e * (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]))) return false;
  for (const fe of f)
    for (let k = 0; k < 3; k++) {
      // The axis is (box axis k) x (edge): its components, and the triangle's extent on it against the box's.
      const ax = k === 0 ? [0, -fe[2], fe[1]] : k === 1 ? [fe[2], 0, -fe[0]] : [-fe[1], fe[0], 0];
      const p0 = ax[0] * v[0][0] + ax[1] * v[0][1] + ax[2] * v[0][2], p1 = ax[0] * v[1][0] + ax[1] * v[1][1] + ax[2] * v[1][2], p2 = ax[0] * v[2][0] + ax[1] * v[2][1] + ax[2] * v[2][2];
      if (Math.min(p0, p1, p2) > e * (Math.abs(ax[0]) + Math.abs(ax[1]) + Math.abs(ax[2])) || Math.max(p0, p1, p2) < -e * (Math.abs(ax[0]) + Math.abs(ax[1]) + Math.abs(ax[2]))) return false;
    }
  return true;
}

/** Distance from a point to the triangle (a, b, c) of a position array (Ericson, Real-Time Collision Detection §5.1.5). */
function triangleDistance(px: number, py: number, pz: number, p: ArrayLike<number>, a: number, b: number, c: number): number {
  const ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2], cx = p[c], cy = p[c + 1], cz = p[c + 2];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return Math.hypot(apx, apy, apz);
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return Math.hypot(bpx, bpy, bpz);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    return Math.hypot(apx - v * abx, apy - v * aby, apz - v * abz);
  }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return Math.hypot(cpx, cpy, cpz);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    return Math.hypot(apx - w * acx, apy - w * acy, apz - w * acz);
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return Math.hypot(bpx - w * (cx - bx), bpy - w * (cy - by), bpz - w * (cz - bz));
  }
  const sum = va + vb + vc;
  // A triangle with no area: its corners will do (its edges are covered by its neighbours).
  if (!(Math.abs(sum) > 1e-30)) return Math.min(Math.hypot(apx, apy, apz), Math.hypot(bpx, bpy, bpz), Math.hypot(cpx, cpy, cpz));
  const v = vb / sum, w = vc / sum;
  return Math.hypot(apx - v * abx - w * acx, apy - v * aby - w * acy, apz - v * abz - w * acz);
}

/** How closed a triangle mesh is: edges by the number of triangles sharing them, and the connected components (by shared vertices). */
export function meshReport(index: ArrayLike<number>): { edges: number; open: number; nonManifold: number; components: number } {
  const count = new Map<number, number>();
  let n = 0;
  for (let i = 0; i < index.length; i++) n = Math.max(n, index[i] + 1);
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = index[t + e], b = index[t + ((e + 1) % 3)];
      const key = Math.min(a, b) * n + Math.max(a, b);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  let open = 0, nonManifold = 0;
  for (const c of count.values()) {
    if (c === 1) open++;
    else if (c > 2) nonManifold++;
  }
  const parent = new Int32Array(n).map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let t = 0; t < index.length; t += 3) for (let e = 1; e < 3; e++) parent[root(index[t + e])] = root(index[t]);
  const used = new Set<number>();
  for (let i = 0; i < index.length; i++) used.add(root(index[i]));
  return { edges: count.size, open, nonManifold, components: used.size };
}
