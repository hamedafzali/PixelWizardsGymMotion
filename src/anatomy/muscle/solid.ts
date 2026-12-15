import type { V3 } from "../../types.js";
import type { MuscleMesh } from "./mesh.js";

// A closed triangle mesh as a solid: inside tests and the nearest point on its
// surface. The muscles are checked (validate) and kept apart (collide) with it,
// so what is kept apart is what is drawn.

/** A closed triangle mesh, ready for inside tests and distances to its surface. */
export class Solid {
  readonly lo: V3 = [Infinity, Infinity, Infinity];
  readonly hi: V3 = [-Infinity, -Infinity, -Infinity];
  /** Triangles binned by their (y, z) footprint, for rays along +x. */
  private readonly bins = new Map<number, number[]>();
  /** Each triangle's bounds (lo x y z, hi x y z), to pass over the far ones when looking for the nearest. */
  private readonly boxes: Float32Array;

  constructor(readonly position: ArrayLike<number>, readonly index: ArrayLike<number>, private readonly cell = 0.004) {
    for (let i = 0; i < position.length; i += 3) for (let k = 0; k < 3; k++) { this.lo[k] = Math.min(this.lo[k], position[i + k]); this.hi[k] = Math.max(this.hi[k], position[i + k]); }
    this.boxes = new Float32Array((index.length / 3) * 6);
    for (let t = 0; t < index.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = position[index[t] * 3 + k], b = position[index[t + 1] * 3 + k], c = position[index[t + 2] * 3 + k];
        this.boxes[(t / 3) * 6 + k] = Math.min(a, b, c);
        this.boxes[(t / 3) * 6 + 3 + k] = Math.max(a, b, c);
      }
      const ys = [0, 1, 2].map((k) => position[index[t + k] * 3 + 1]), zs = [0, 1, 2].map((k) => position[index[t + k] * 3 + 2]);
      const j0 = Math.floor(Math.min(...ys) / cell), j1 = Math.floor(Math.max(...ys) / cell), k0 = Math.floor(Math.min(...zs) / cell), k1 = Math.floor(Math.max(...zs) / cell);
      for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) {
        const key = this.key(j, k);
        (this.bins.get(key) ?? this.bins.set(key, []).get(key)!).push(t);
      }
    }
  }

  static of(m: Pick<MuscleMesh, "position" | "index">): Solid {
    return new Solid(m.position, m.index);
  }

  private key(j: number, k: number): number {
    return (j + 32768) * 65536 + (k + 32768);
  }

  /** Whether a box overlaps this one's bounds. */
  meets(o: Solid, pad = 0): boolean {
    for (let k = 0; k < 3; k++) if (o.lo[k] > this.hi[k] + pad || o.hi[k] < this.lo[k] - pad) return false;
    return true;
  }

  /** Inside, by the parity of crossings of a ray along +x. Nudged off the lattice so a ray never runs through an edge. */
  inside(x: number, y: number, z: number): boolean {
    if (x < this.lo[0] || x > this.hi[0] || y < this.lo[1] || y > this.hi[1] || z < this.lo[2] || z > this.hi[2]) return false;
    y += 1.37e-7;
    z += 0.91e-7;
    const list = this.bins.get(this.key(Math.floor(y / this.cell), Math.floor(z / this.cell)));
    if (!list) return false;
    const p = this.position, ix = this.index;
    let n = 0;
    for (const t of list) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      // Barycentric coordinates of (y, z) in the triangle's (y, z) projection.
      const y0 = p[a + 1], z0 = p[a + 2], y1 = p[b + 1], z1 = p[b + 2], y2 = p[c + 1], z2 = p[c + 2];
      const d = (y1 - y0) * (z2 - z0) - (y2 - y0) * (z1 - z0);
      if (Math.abs(d) < 1e-18) continue;
      const u = ((y - y0) * (z2 - z0) - (y2 - y0) * (z - z0)) / d, v = ((y1 - y0) * (z - z0) - (y - y0) * (z1 - z0)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      if (p[a] + u * (p[b] - p[a]) + v * (p[c] - p[a]) > x) n++;
    }
    return (n & 1) === 1;
  }

  /** Unsigned distance to the surface. */
  surface(x: number, y: number, z: number): number {
    return this.nearest(x, y, z).d;
  }

  /** The nearest point on the surface, how far it is, and the triangle it is on (its first index in `index`). */
  nearest(x: number, y: number, z: number): { d: number; q: V3; tri: number } {
    const p = this.position, ix = this.index, q: V3 = [x, y, z];
    let best = Infinity, tri = -1;
    const box = this.boxes;
    for (let t = 0; t < ix.length; t += 3) {
      const o = (t / 3) * 6;
      const gx = Math.max(box[o] - x, 0, x - box[o + 3]), gy = Math.max(box[o + 1] - y, 0, y - box[o + 4]), gz = Math.max(box[o + 2] - z, 0, z - box[o + 5]);
      if (gx * gx + gy * gy + gz * gz >= best * best) continue;
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      const d = closest(x, y, z, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2], HIT);
      if (d < best) { best = d; tri = t; q[0] = HIT[0]; q[1] = HIT[1]; q[2] = HIT[2]; }
    }
    return { d: best, q, tri };
  }
}

const HIT: V3 = [0, 0, 0];

/** Distance from a point to a triangle, and the nearest point in `out` (Ericson, Real-Time Collision Detection §5.1.5). */
function closest(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, out: V3): number {
  const at = (qx: number, qy: number, qz: number) => { out[0] = qx; out[1] = qy; out[2] = qz; return Math.hypot(px - qx, py - qy, pz - qz); };
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return at(ax, ay, az);
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return at(bx, by, bz);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return at(ax + v * abx, ay + v * aby, az + v * abz); }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return at(cx, cy, cz);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return at(ax + w * acx, ay + w * acy, az + w * acz); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return at(bx + w * (cx - bx), by + w * (cy - by), bz + w * (cz - bz)); }
  const sum = va + vb + vc;
  // A triangle with no area: the nearest of its corners will do (its edges are covered by its neighbours).
  if (!(Math.abs(sum) > 1e-30)) {
    const da = Math.hypot(px - ax, py - ay, pz - az), db = Math.hypot(px - bx, py - by, pz - bz), dc = Math.hypot(px - cx, py - cy, pz - cz);
    return da <= db && da <= dc ? at(ax, ay, az) : db <= dc ? at(bx, by, bz) : at(cx, cy, cz);
  }
  const v = vb / sum, w = vc / sum;
  return at(ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
}
