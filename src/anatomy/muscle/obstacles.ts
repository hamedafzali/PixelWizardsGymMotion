import { bounds, field, type Prim } from "../../sdf.js";
import type { V3 } from "../../types.js";

// What a muscle has to stay outside of: the bones, and the muscles already
// built beneath it. Distances are true up to `reach`; farther than that from
// everything, the answer is `reach` and the gradient is zero, which is all a
// wrap needs to know ("nothing is near").
//
// Measuring from thousands of shapes at every step of a wrap is far too slow,
// so the distance is sampled on a lattice the first time a place is asked
// about and interpolated from then on. Each lattice node remembers how many
// layers (the bones, then each muscle added) it has been measured against, and
// catches up with the newer ones when it is next asked.

class Grid {
  readonly prims: Prim[] = [];
  private readonly cells = new Map<number, number[]>();
  readonly lo: V3 = [Infinity, Infinity, Infinity];
  readonly hi: V3 = [-Infinity, -Infinity, -Infinity];
  constructor(readonly reach: number, readonly cell: number) {}

  private key(i: number, j: number, k: number): number {
    return (i + 512) + 1024 * ((j + 512) + 1024 * (k + 512));
  }

  /** Adds shapes. Order matters as in `field`: a carving shape cuts what came before it. */
  add(prims: readonly Prim[]): void {
    const { cell, reach } = this;
    for (const s of prims) {
      const n = this.prims.push(s) - 1;
      const [lo, hi] = bounds(s);
      for (let c = 0; c < 3; c++) { this.lo[c] = Math.min(this.lo[c], lo[c]); this.hi[c] = Math.max(this.hi[c], hi[c]); }
      const a = lo.map((v) => Math.floor((v - reach) / cell)), b = hi.map((v) => Math.floor((v + reach) / cell));
      for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) {
        const key = this.key(i, j, k);
        const list = this.cells.get(key);
        if (list) list.push(n);
        else this.cells.set(key, [n]);
      }
    }
  }

  /** Whether a point is within reach of the box round the shapes. */
  near(x: number, y: number, z: number): boolean {
    const { lo, hi, reach: r } = this;
    return x > lo[0] - r && x < hi[0] + r && y > lo[1] - r && y < hi[1] + r && z > lo[2] - r && z < hi[2] + r;
  }

  dist(x: number, y: number, z: number): number {
    const { cell } = this;
    const list = this.cells.get(this.key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell)));
    return list ? Math.min(this.reach, field(this.prims, list, x, y, z)) : this.reach;
  }
}

export class Obstacles {
  private readonly layers: Grid[] = [];
  private readonly index = new Map<number, number>();
  // the nodes within 1.5 m of the origin (key below 2^30) in an open-addressing table (keys, node numbers), which reads faster than a Map
  private slotKey = new Int32Array(1 << 16).fill(-1);
  private slotNode = new Int32Array(1 << 16);
  private count = 0;
  private value = new Float32Array(1 << 16);
  private seen = new Uint16Array(1 << 16);

  /** `bones` are the first layer; muscles are added on top with `add`. */
  constructor(bones: readonly Prim[] = [], readonly reach = 0.04, private readonly cell = 0.02, private readonly step = 0.003) {
    if (bones.length) this.add(bones);
  }

  /** Every shape: the bones, then the muscles added. */
  get prims(): Prim[] {
    return this.layers.flatMap((l) => l.prims);
  }

  /** Adds a layer of shapes: a built muscle's. */
  add(prims: readonly Prim[]): void {
    if (!prims.length) return;
    const g = new Grid(this.reach, this.cell);
    g.add(prims);
    this.layers.push(g);
  }

  private bonesView?: Obstacles;
  /** The same obstacles without the muscles added (the first layer only), for what must clear the bones alone. */
  bonesOnly(): Obstacles {
    if (this.layers.length <= 1) return this;
    if (!this.bonesView) { const o = new Obstacles([], this.reach, this.cell, this.step); o.layers.push(this.layers[0]); this.bonesView = o; }
    return this.bonesView;
  }

  /** A new node's number (its value starts at the reach). */
  private add1(): number {
    const n = this.count++;
    if (n >= this.value.length) {
      const v = new Float32Array(n * 2), s = new Uint16Array(n * 2);
      v.set(this.value);
      s.set(this.seen);
      this.value = v;
      this.seen = s;
    }
    this.value[n] = this.reach;
    return n;
  }

  private regrow(): void {
    const keys = this.slotKey, nodes = this.slotNode, size = keys.length * 2, mask = size - 1;
    this.slotKey = new Int32Array(size).fill(-1);
    this.slotNode = new Int32Array(size);
    for (let q = 0; q < keys.length; q++) if (keys[q] !== -1) {
      const x = Math.imul(keys[q], 0x9e3779b1);
      let h = (x ^ (x >>> 15)) & mask;
      while (this.slotKey[h] !== -1) h = (h + 1) & mask;
      this.slotKey[h] = keys[q];
      this.slotNode[h] = nodes[q];
    }
  }

  private node(i: number, j: number, k: number): number {
    // Within 1.5 m of the origin the key is a small integer (a fast Map key); beyond it, a negative one.
    const a = i + 512, b = j + 512, c = k + 512;
    let n: number | undefined;
    if ((a | b | c) >>> 10 === 0) {
      const key = a + 1024 * (b + 1024 * c), mask = this.slotKey.length - 1;
      let x = Math.imul(key, 0x9e3779b1), h = (x ^ (x >>> 15)) & mask;
      while (this.slotKey[h] !== -1 && this.slotKey[h] !== key) h = (h + 1) & mask;
      if (this.slotKey[h] === key) n = this.slotNode[h];
      else {
        n = this.add1();
        this.slotKey[h] = key;
        this.slotNode[h] = n;
        if (2 * this.count > this.slotKey.length) this.regrow();
      }
    } else {
      const key = -1 - ((i + 2048) + 4096 * ((j + 2048) + 4096 * (k + 2048)));
      n = this.index.get(key);
      if (n === undefined) { n = this.add1(); this.index.set(key, n); }
    }
    if (this.seen[n] < this.layers.length) {
      const x = i * this.step, y = j * this.step, z = k * this.step;
      let d = this.value[n];
      for (let l = this.seen[n]; l < this.layers.length; l++) if (this.layers[l].near(x, y, z)) d = Math.min(d, this.layers[l].dist(x, y, z));
      this.value[n] = d;
      this.seen[n] = this.layers.length;
    }
    return this.value[n];
  }

  /** Signed distance to the nearest shape, capped at `reach`: interpolated on the lattice, good to a fraction of a millimetre. */
  dist(x: number, y: number, z: number): number {
    const h = this.step, fx = x / h, fy = y / h, fz = z / h;
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), a = fx - i, b = fy - j, c = fz - k;
    const x00 = this.node(i, j, k) * (1 - a) + this.node(i + 1, j, k) * a, x10 = this.node(i, j + 1, k) * (1 - a) + this.node(i + 1, j + 1, k) * a;
    const x01 = this.node(i, j, k + 1) * (1 - a) + this.node(i + 1, j, k + 1) * a, x11 = this.node(i, j + 1, k + 1) * (1 - a) + this.node(i + 1, j + 1, k + 1) * a;
    return (x00 * (1 - b) + x10 * b) * (1 - c) + (x01 * (1 - b) + x11 * b) * c;
  }

  /** The same, measured from the shapes themselves. */
  exact(x: number, y: number, z: number): number {
    let d = this.reach;
    for (const l of this.layers) if (l.near(x, y, z)) d = Math.min(d, l.dist(x, y, z));
    return d;
  }

  /** The direction away from the nearest shape (unit), or zero when nothing is within reach. */
  away(p: V3, e = 1e-3): V3 {
    // Four samples at a tetrahedron's corners.
    const a = this.dist(p[0] + e, p[1] - e, p[2] - e), b = this.dist(p[0] - e, p[1] - e, p[2] + e), c = this.dist(p[0] - e, p[1] + e, p[2] - e), d = this.dist(p[0] + e, p[1] + e, p[2] + e);
    const g: V3 = [a - b - c + d, -a - b + c + d, -a + b - c + d];
    const l = Math.hypot(g[0], g[1], g[2]);
    return l < 1e-9 ? [0, 0, 0] : [g[0] / l, g[1] / l, g[2] / l];
  }
}
