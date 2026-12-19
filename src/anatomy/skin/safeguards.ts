import { quadNormals } from "../template.js";
import { Bvh, trianglesCross } from "./bvh.js";

// The fitting safeguards of DESIGN.md §6.4, as functions of a position array
// against the template: inverted faces (the Jacobian in the tangent frame),
// bounded stretch per region, and self-intersection. The fit calls these
// after every step; none of them is a post-hoc check.

export type Region = "face" | "hand" | "foot" | "genital" | "head" | "neck" | "trunk" | "arm" | "leg";
export const REGION_LIST: readonly Region[] = ["face", "hand", "foot", "genital", "head", "neck", "trunk", "arm", "leg"];

/**
 * Stretch limits per region: area change within [1/area, area] and anisotropy
 * (largest over smallest singular value of the deformation) at most `aniso`.
 * Trunk, limbs, neck and head carry the design's limits (area 2x, 3:1). The
 * design says "tighter" on the face, hands and feet without numbers: the
 * 1.5x and 2:1 below are AUTHORED, to be reviewed. (Genital area shares them:
 * it is neutral template detail like the hands.)
 */
export const STRETCH_LIMITS: Record<Region, { area: number; aniso: number; authored: boolean }> = {
  face: { area: 1.5, aniso: 2, authored: true },
  hand: { area: 1.5, aniso: 2, authored: true },
  foot: { area: 1.5, aniso: 2, authored: true },
  genital: { area: 1.5, aniso: 2, authored: true },
  head: { area: 2, aniso: 3, authored: false },
  neck: { area: 2, aniso: 3, authored: false },
  trunk: { area: 2, aniso: 3, authored: false },
  arm: { area: 2, aniso: 3, authored: false },
  leg: { area: 2, aniso: 3, authored: false },
};

export interface RegionStretch {
  /** Quads with at least one triangle over the region's limits. */
  over: number;
  quads: number;
  /** Largest area change, as a factor >= 1 (growth or shrinkage). */
  maxArea: number;
  maxAniso: number;
}

export interface Distortion {
  /** Quads with a triangle whose tangent-frame determinant is <= `INVERT_BELOW`. */
  inverted: number;
  /** The smallest tangent-frame determinant (area ratio, signed) over all triangles. */
  minDet: number;
  regions: Record<Region, RegionStretch>;
  overTotal: number;
  /** The worst stretch against its limit: max over faces of max(area / area limit, anisotropy / anisotropy limit). 1 or less means nothing is over. */
  worstRatio: number;
  /** Per-quad flag (1 = over a limit or inverted), the heat map's source. */
  flag: Uint8Array;
}

/** A face is inverted when its oriented area in the tangent frame is not above this fraction of the template's. */
export const INVERT_BELOW = 1e-3;

// The four triangles of a quad: both diagonals.
const TRI4 = [[0, 1, 2], [0, 2, 3], [1, 2, 3], [1, 3, 0]] as const;

export class Guard {
  private readonly dm: Float64Array; // per triangle: inverse of the template's 2x2 edge matrix (a, b, c, d)
  private readonly ok: Uint8Array;
  /** Triangles whose orientation can be judged: the template's own vertex normals agree with the face (cos > 0.2). */
  private readonly judged: Uint8Array;
  readonly unjudged: number;
  readonly quadRegion: Uint8Array;
  private readonly baseline: Set<number>;
  private readonly tris: Uint32Array;
  private readonly quadOfTri: Uint32Array;

  constructor(readonly template: Float32Array, readonly quads: Uint16Array, readonly region: Uint8Array) {
    const nq = quads.length / 4;
    this.dm = new Float64Array(4 * 4 * nq);
    this.ok = new Uint8Array(4 * nq);
    this.judged = new Uint8Array(4 * nq);
    const nT = quadNormals(template, quads);
    this.quadRegion = new Uint8Array(nq);
    for (let q = 0; q < nq; q++) {
      this.quadRegion[q] = region[quads[4 * q]];
      for (let t = 0; t < 4; t++) {
        const [i, j, k] = TRI4[t].map((c) => quads[4 * q + c]);
        const P = (v: number, c: number) => template[3 * v + c];
        const e1 = [0, 1, 2].map((c) => P(j, c) - P(i, c)), e2 = [0, 1, 2].map((c) => P(k, c) - P(i, c));
        const l1 = Math.hypot(e1[0], e1[1], e1[2]);
        const cx = (e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2]) / (l1 || 1);
        const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const cy = Math.hypot(cr[0], cr[1], cr[2]) / (l1 || 1);
        // Tangent coordinates: B = (l1, 0), C = (cx, cy). Dm = [[l1, cx], [0, cy]].
        const o = 4 * (4 * q + t);
        if (l1 < 1e-7 || cy < 1e-7) continue;
        this.ok[4 * q + t] = 1;
        {
          // Is the template's own orientation, by this test, clear? (Creases at lips and lids average opposed normals.)
          const nn = [cr[0] / (l1 * cy), cr[1] / (l1 * cy), cr[2] / (l1 * cy)];
          const mx = nT[3 * i] + nT[3 * j] + nT[3 * k], my = nT[3 * i + 1] + nT[3 * j + 1] + nT[3 * k + 1], mz = nT[3 * i + 2] + nT[3 * j + 2] + nT[3 * k + 2];
          const ml = Math.hypot(mx, my, mz) || 1;
          if ((nn[0] * mx + nn[1] * my + nn[2] * mz) / ml > 0.2) this.judged[4 * q + t] = 1;
        }
        // The inverse of [[l1, cx], [0, cy]] is [[1/l1, -cx/(l1 cy)], [0, 1/cy]].
        this.dm[o] = 1 / l1; this.dm[o + 1] = -cx / (l1 * cy); this.dm[o + 2] = 0; this.dm[o + 3] = 1 / cy;
      }
    }
    this.unjudged = this.judged.reduce((a, v) => a + (v ? 0 : 1), 0);
    // Triangles for the self-intersection test: two per quad.
    this.tris = new Uint32Array(6 * nq);
    this.quadOfTri = new Uint32Array(2 * nq);
    for (let q = 0; q < nq; q++) {
      this.tris.set([quads[4 * q], quads[4 * q + 1], quads[4 * q + 2], quads[4 * q], quads[4 * q + 2], quads[4 * q + 3]], 6 * q);
      this.quadOfTri[2 * q] = q; this.quadOfTri[2 * q + 1] = q;
    }
    this.baseline = this.crossings(template).keys;
  }

  /** Inverted faces and stretch against the template. */
  distortion(x: ArrayLike<number>): Distortion {
    const nq = this.quads.length / 4;
    const n = quadNormals(x as Float32Array, this.quads);
    const regions = Object.fromEntries(REGION_LIST.map((r) => [r, { over: 0, quads: 0, maxArea: 1, maxAniso: 1 }])) as Record<Region, RegionStretch>;
    const flag = new Uint8Array(nq);
    let inverted = 0, minDet = Infinity, overTotal = 0, worstRatio = 0;
    for (let q = 0; q < nq; q++) {
      const reg = REGION_LIST[this.quadRegion[q]];
      const lim = STRETCH_LIMITS[reg], rs = regions[reg];
      rs.quads++;
      let inv = false, over = false;
      for (let t = 0; t < 4; t++) {
        if (!this.ok[4 * q + t]) continue;
        const [i, j, k] = TRI4[t].map((c) => this.quads[4 * q + c]);
        const o = 4 * (4 * q + t);
        // Edge vectors of the fitted triangle (3x2), then F = E Dm^-1: its two columns are the images of the template's tangent basis.
        const e1x = x[3 * j] - x[3 * i], e1y = x[3 * j + 1] - x[3 * i + 1], e1z = x[3 * j + 2] - x[3 * i + 2];
        const e2x = x[3 * k] - x[3 * i], e2y = x[3 * k + 1] - x[3 * i + 1], e2z = x[3 * k + 2] - x[3 * i + 2];
        const m0 = this.dm[o], m1 = this.dm[o + 1], m3 = this.dm[o + 3];
        const fxx = e1x * m0, fxy = e1y * m0, fxz = e1z * m0;
        const fyx = e1x * m1 + e2x * m3, fyy = e1y * m1 + e2y * m3, fyz = e1z * m1 + e2z * m3;
        const g11 = fxx * fxx + fxy * fxy + fxz * fxz, g22 = fyx * fyx + fyy * fyy + fyz * fyz, g12 = fxx * fyx + fxy * fyy + fxz * fyz;
        const cx = fxy * fyz - fxz * fyy, cy = fxz * fyx - fxx * fyz, cz = fxx * fyy - fxy * fyx;
        const area = Math.hypot(cx, cy, cz);
        // Orientation: the fitted triangle's normal against the mean fitted vertex normal there.
        const nx = n[3 * i] + n[3 * j] + n[3 * k], ny = n[3 * i + 1] + n[3 * j + 1] + n[3 * k + 1], nz = n[3 * i + 2] + n[3 * j + 2] + n[3 * k + 2];
        const nl = Math.hypot(nx, ny, nz) || 1;
        const det = (cx * nx + cy * ny + cz * nz) / nl;
        if (this.judged[4 * q + t]) {
          if (det < minDet) minDet = det;
          if (det <= INVERT_BELOW) inv = true;
        }
        const tr = g11 + g22, dt = g11 * g22 - g12 * g12;
        const disc = Math.sqrt(Math.max(0, tr * tr / 4 - dt));
        const l1 = tr / 2 + disc, l2 = Math.max(tr / 2 - disc, 1e-30);
        const aniso = Math.sqrt(l1 / l2);
        const grow = Math.max(area, 1 / Math.max(area, 1e-9));
        if (grow > rs.maxArea) rs.maxArea = grow;
        if (aniso > rs.maxAniso) rs.maxAniso = aniso;
        if (grow > lim.area || aniso > lim.aniso) over = true;
        worstRatio = Math.max(worstRatio, grow / lim.area, aniso / lim.aniso);
      }
      if (inv) inverted++;
      if (over) { rs.over++; overTotal++; }
      flag[q] = inv || over ? 1 : 0;
    }
    return { inverted, minDet, regions, overTotal, worstRatio, flag };
  }

  /** Triangle pairs that cross, ignoring pairs that share a vertex. Keys are a * triangles + b. */
  crossings(x: ArrayLike<number>): { keys: Set<number>; pairs: [number, number][] } {
    const nt = this.tris.length / 3;
    const bvh = new Bvh({ pos: x, idx: this.tris });
    const keys = new Set<number>(), pairs: [number, number][] = [];
    const T = this.tris;
    bvh.selfPairs((a, b) => {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (T[3 * a + i] === T[3 * b + j]) return;
      if (trianglesCross(x, T, a, b)) { keys.add(a * nt + b); pairs.push([a, b]); }
    });
    return { keys, pairs };
  }

  /** Crossings the template does not already have, with the regions they touch. */
  intersections(x: ArrayLike<number>): { total: number; added: number; regions: Partial<Record<Region, number>>; pairs: [number, number][] } {
    const c = this.crossings(x);
    const nt = this.tris.length / 3;
    const fresh = c.pairs.filter(([a, b]) => !this.baseline.has(a * nt + b));
    const regions: Partial<Record<Region, number>> = {};
    for (const [a, b] of fresh) {
      const r = REGION_LIST[this.quadRegion[this.quadOfTri[a]]], s = REGION_LIST[this.quadRegion[this.quadOfTri[b]]];
      for (const k of r === s ? [r] : [r, s]) regions[k] = (regions[k] ?? 0) + 1;
    }
    return { total: c.pairs.length, added: fresh.length, regions, pairs: fresh };
  }

  get templateCrossings(): number { return this.baseline.size; }
}
