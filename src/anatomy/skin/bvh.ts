// A bounding-volume hierarchy over a triangle soup, for the skin fit's two
// jobs (DESIGN.md §6.2, §6.4): the closest point on a target surface, and the
// triangle-triangle self-intersection test. Pure, no dependencies.

export interface Tris {
  /** xyz per vertex. */
  pos: ArrayLike<number>;
  /** Three vertex ids per triangle. */
  idx: ArrayLike<number>;
}

export class Bvh {
  readonly n: number;
  /** Per node: min xyz, max xyz. */
  readonly box: Float64Array;
  /** Per node: first child (node) or, for a leaf, -1 - (first slot in `order`). */
  readonly left: Int32Array;
  readonly right: Int32Array;
  /** Per node: triangle count for a leaf, 0 for an inner node. */
  readonly count: Int32Array;
  readonly order: Int32Array;
  nodes = 0;

  constructor(readonly t: Tris, leaf = 4) {
    this.n = t.idx.length / 3;
    const cap = Math.max(1, 2 * Math.ceil(this.n / Math.max(1, leaf / 2)));
    this.box = new Float64Array(6 * cap);
    this.left = new Int32Array(cap);
    this.right = new Int32Array(cap);
    this.count = new Int32Array(cap);
    this.order = Int32Array.from({ length: this.n }, (_, i) => i);
    const cen = new Float64Array(3 * this.n);
    const lo = new Float64Array(3 * this.n), hi = new Float64Array(3 * this.n);
    for (let f = 0; f < this.n; f++)
      for (let c = 0; c < 3; c++) {
        let a = Infinity, b = -Infinity;
        for (let k = 0; k < 3; k++) { const v = t.pos[3 * t.idx[3 * f + k] + c]; if (v < a) a = v; if (v > b) b = v; }
        lo[3 * f + c] = a; hi[3 * f + c] = b; cen[3 * f + c] = (a + b) / 2;
      }
    const build = (s: number, e: number): number => {
      const node = this.nodes++;
      const bx = this.box, o = 6 * node;
      for (let c = 0; c < 3; c++) { bx[o + c] = Infinity; bx[o + 3 + c] = -Infinity; }
      for (let i = s; i < e; i++) {
        const f = this.order[i];
        for (let c = 0; c < 3; c++) { if (lo[3 * f + c] < bx[o + c]) bx[o + c] = lo[3 * f + c]; if (hi[3 * f + c] > bx[o + 3 + c]) bx[o + 3 + c] = hi[3 * f + c]; }
      }
      if (e - s <= leaf) { this.left[node] = -1 - s; this.count[node] = e - s; return node; }
      let ax = 0, best = -1;
      for (let c = 0; c < 3; c++) { const w = bx[o + 3 + c] - bx[o + c]; if (w > best) { best = w; ax = c; } }
      const sub = Array.from(this.order.subarray(s, e)).sort((p, q) => cen[3 * p + ax] - cen[3 * q + ax]);
      this.order.set(sub, s);
      const m = (s + e) >> 1;
      this.left[node] = build(s, m);
      this.right[node] = build(m, e);
      this.count[node] = 0;
      return node;
    };
    if (this.n) build(0, this.n);
  }

  /** Visit every pair of triangles (a < b) whose boxes overlap, within the same tree. */
  selfPairs(visit: (a: number, b: number) => void): void {
    const bx = this.box;
    const over = (p: number, q: number) => {
      for (let c = 0; c < 3; c++) if (bx[6 * p + c] > bx[6 * q + 3 + c] || bx[6 * q + c] > bx[6 * p + 3 + c]) return false;
      return true;
    };
    const rec = (p: number, q: number) => {
      if (p !== q && !over(p, q)) return;
      const lp = this.count[p] > 0, lq = this.count[q] > 0;
      if (lp && lq) {
        const sp = -1 - this.left[p], sq = -1 - this.left[q];
        for (let i = 0; i < this.count[p]; i++)
          for (let j = p === q ? i + 1 : 0; j < this.count[q]; j++) {
            const a = this.order[sp + i], b = this.order[sq + j];
            if (p === q || a < b) visit(a, b); else visit(b, a);
          }
        return;
      }
      if (p === q) { rec(this.left[p], this.left[p]); rec(this.right[p], this.right[p]); rec(this.left[p], this.right[p]); return; }
      if (lp) { rec(p, this.left[q]); rec(p, this.right[q]); return; }
      if (lq) { rec(this.left[p], q); rec(this.right[p], q); return; }
      // Split the larger.
      let vp = 0, vq = 0;
      for (let c = 0; c < 3; c++) { vp += bx[6 * p + 3 + c] - bx[6 * p + c]; vq += bx[6 * q + 3 + c] - bx[6 * q + c]; }
      if (vp >= vq) { rec(this.left[p], q); rec(this.right[p], q); } else { rec(p, this.left[q]); rec(p, this.right[q]); }
    };
    if (this.n) rec(0, 0);
  }

  /** The triangle nearest `p`: its id, closest point and barycentric (b0 b1 b2). Prunes beyond `max` (metres). */
  nearest(px: number, py: number, pz: number, max = Infinity): { tri: number; q: [number, number, number]; bary: [number, number, number]; d2: number } | null {
    const { pos, idx } = this.t;
    const bx = this.box;
    let best = max * max, bt = -1;
    const bq: [number, number, number] = [0, 0, 0], bb: [number, number, number] = [0, 0, 0];
    const stack: number[] = [0];
    const boxD2 = (nd: number) => {
      let s = 0;
      const p = [px, py, pz];
      for (let c = 0; c < 3; c++) { const v = p[c], a = bx[6 * nd + c], b = bx[6 * nd + 3 + c]; const d = v < a ? a - v : v > b ? v - b : 0; s += d * d; }
      return s;
    };
    const out: [number, number, number] = [0, 0, 0], br: [number, number, number] = [0, 0, 0];
    while (stack.length) {
      const nd = stack.pop()!;
      if (boxD2(nd) >= best) continue;
      if (this.count[nd] > 0) {
        const s = -1 - this.left[nd];
        for (let i = 0; i < this.count[nd]; i++) {
          const f = this.order[s + i];
          const d2 = closestOnTri(px, py, pz, pos, idx[3 * f], idx[3 * f + 1], idx[3 * f + 2], out, br);
          if (d2 < best) { best = d2; bt = f; bq[0] = out[0]; bq[1] = out[1]; bq[2] = out[2]; bb[0] = br[0]; bb[1] = br[1]; bb[2] = br[2]; }
        }
      } else {
        const l = this.left[nd], r = this.right[nd];
        const dl = boxD2(l), dr = boxD2(r);
        if (dl < dr) { if (dr < best) stack.push(r); if (dl < best) stack.push(l); } else { if (dl < best) stack.push(l); if (dr < best) stack.push(r); }
      }
    }
    return bt < 0 ? null : { tri: bt, q: bq, bary: bb, d2: best };
  }
}

/** Squared distance from p to triangle (a, b, c); writes the closest point and its barycentric coordinates (Ericson, Real-Time Collision Detection). */
export function closestOnTri(px: number, py: number, pz: number, pos: ArrayLike<number>, a: number, b: number, c: number, q: number[], bary: number[]): number {
  const ax = pos[3 * a], ay = pos[3 * a + 1], az = pos[3 * a + 2];
  const abx = pos[3 * b] - ax, aby = pos[3 * b + 1] - ay, abz = pos[3 * b + 2] - az;
  const acx = pos[3 * c] - ax, acy = pos[3 * c + 1] - ay, acz = pos[3 * c + 2] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let u: number, v: number, w: number;
  const done = (u_: number, v_: number, w_: number) => {
    q[0] = ax + abx * v_ + acx * w_; q[1] = ay + aby * v_ + acy * w_; q[2] = az + abz * v_ + acz * w_;
    bary[0] = u_; bary[1] = v_; bary[2] = w_;
    const dx = px - q[0], dy = py - q[1], dz = pz - q[2];
    return dx * dx + dy * dy + dz * dz;
  };
  if (d1 <= 0 && d2 <= 0) return done(1, 0, 0);
  const bpx = px - pos[3 * b], bpy = py - pos[3 * b + 1], bpz = pz - pos[3 * b + 2];
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return done(0, 1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); return done(1 - v, v, 0); }
  const cpx = px - pos[3 * c], cpy = py - pos[3 * c + 1], cpz = pz - pos[3 * c + 2];
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return done(0, 0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6); return done(1 - w, 0, w); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return done(0, 1 - w, w); }
  const den = 1 / (va + vb + vc);
  v = vb * den; w = vc * den; u = 1 - v - w;
  return done(u, v, w);
}

/**
 * Whether triangles f and g of `t` cross: each one's edges against the
 * other (Möller–Trumbore, segments). Coplanar overlaps count as not crossing.
 */
export function trianglesCross(pos: ArrayLike<number>, idx: ArrayLike<number>, f: number, g: number): boolean {
  return edgesHit(pos, idx, f, g) || edgesHit(pos, idx, g, f);
}

function edgesHit(pos: ArrayLike<number>, idx: ArrayLike<number>, f: number, g: number): boolean {
  const v = (i: number, k: number) => [pos[3 * idx[3 * i + k]], pos[3 * idx[3 * i + k] + 1], pos[3 * idx[3 * i + k] + 2]];
  const a = v(g, 0), b = v(g, 1), c = v(g, 2);
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  for (let k = 0; k < 3; k++) {
    const p = v(f, k), q = v(f, (k + 1) % 3);
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    // Möller–Trumbore with t restricted to [0, 1].
    const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(det) < 1e-18) continue;
    const inv = 1 / det;
    const s = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const u = inv * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]);
    if (u < 0 || u > 1) continue;
    const qv = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const w = inv * (d[0] * qv[0] + d[1] * qv[1] + d[2] * qv[2]);
    if (w < 0 || u + w > 1) continue;
    const t = inv * (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]);
    if (t >= 0 && t <= 1) return true;
  }
  return false;
}
