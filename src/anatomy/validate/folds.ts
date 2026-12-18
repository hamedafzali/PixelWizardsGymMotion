import type { V3 } from "../../types.js";
import type { MuscleMesh } from "../muscle/mesh.js";

// Mesh folds (Phase 3 gate, decision 1 of review 0.17). A muscle mesh is a closed tube of rings (MuscleMesh: stations
// along × points around, two cap centres). Five checks, each naming the stations where it fails:
//
// - self-intersection: two triangles of the same mesh that share no vertex cross each other (an edge of one passes
//   through the other's interior). A surface that bounds a solid never does this; it is the definitive fold test.
// - crossed section: a ring, projected onto the plane square to the muscle there, crosses itself (a folded section).
// - inverted section: a ring winds the other way round the muscle's line from the muscle's own winding.
// - twist: the section's across direction (its first path's edge to its last's) turns by more than TWIST_LIMIT
//   between neighbouring stations.
// - backward step: the surface between two neighbouring rings runs backwards along the muscle by more than
//   BACKWARD_LIMIT (a fold along the length).
//
// Rings smaller than SMALL of the muscle's largest (a tendon's end, where the ring is nearly a line) are left out of
// the ring checks, as in continuity(). The self-intersection test leaves out degenerate triangles (area under
// DEGENERATE) and coplanar overlaps. The limits are authored for this check, not sourced.

/** Share of the largest ring below which a ring is a tendon's end and left out of the ring checks. */
export const SMALL = 0.02;
/** Turn of the across direction between neighbouring stations, degrees, beyond which a section has twisted. */
export const TWIST_LIMIT = 45;
/** How far the surface may step backwards along the muscle between neighbouring rings, m. */
export const BACKWARD_LIMIT = 0.0005;
/** Triangles under this area, m², are degenerate (a tendon's end drawn to a line) and not tested. */
const DEGENERATE = 1e-10;
/** Tolerance of the crossing tests, as a share of an edge or a barycentric coordinate. */
const EPS = 1e-6;

export interface Folds {
  /** Pairs of triangles of the mesh that cross, and the stations they lie at. */
  selfIntersections: number;
  intersectStations: number[];
  /** Stations whose ring crosses itself in the plane square to the muscle. */
  crossedSections: number[];
  /** Stations whose ring winds against the muscle's own winding. */
  invertedSections: number[];
  /** The sharpest turn of the across direction between neighbouring stations, degrees, and the station after it. */
  twist: number;
  twistAt: number;
  /** Stations (the first of the two rings) where the surface steps backwards beyond BACKWARD_LIMIT, and the worst step, m. */
  backward: number[];
  backwardWorst: number;
}

type Mesh = Pick<MuscleMesh, "position" | "index" | "along" | "around">;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** Each ring's centroid, the muscle's line there, its signed area about that line, whether it is big enough to check, and the muscle's own winding. */
function ringFrame(m: Mesh): { cen: V3[]; tan: V3[]; signed: number[]; used: boolean[]; own: number } {
  const { position: p, along, around } = m;
  const V = (v: number): V3 => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
  const cen: V3[] = [];
  for (let s = 0; s < along; s++) {
    const c: V3 = [0, 0, 0];
    for (let i = 0; i < around; i++) for (let k = 0; k < 3; k++) c[k] += p[(s * around + i) * 3 + k] / around;
    cen.push(c);
  }
  const tan: V3[] = cen.map((_, s) => {
    const t = sub(cen[Math.min(along - 1, s + 1)], cen[Math.max(0, s - 1)]), l = len(t) || 1;
    return [t[0] / l, t[1] / l, t[2] / l];
  });
  const signed = cen.map((c, s) => {
    let A = 0;
    for (let i = 0; i < around; i++) A += dot(cross(sub(V(s * around + i), c), sub(V(s * around + ((i + 1) % around)), c)), tan[s]);
    return A / 2;
  });
  const big = Math.max(...signed.map(Math.abs));
  const used = signed.map((a) => Math.abs(a) >= SMALL * big);
  const own = Math.sign(signed.reduce((x, a) => x + a, 0)) || 1;
  return { cen, tan, signed, used, own };
}

/** The stations whose ring winds against the muscle's own winding (the inverted-section check of foldsOf, on its own). */
export function invertedSections(m: Mesh): number[] {
  const { signed, used, own } = ringFrame(m);
  return signed.flatMap((a, s) => (used[s] && Math.sign(a) !== own ? [s] : []));
}

/** The stations whose ring winds against the muscle's own winding, whatever its size: `invertedSections` leaves out the small rings (under SMALL of the biggest), which a collision step could otherwise turn inside out unseen. */
export function flippedSections(m: Mesh): number[] {
  const { signed, own } = ringFrame(m);
  return signed.flatMap((a, s) => (Math.sign(a) !== own && Math.abs(a) > FLIP_MIN ? [s] : []));
}
/** Signed areas, m², below this are zero for `flippedSections` (a tendon's end drawn to a line). */
const FLIP_MIN = 1e-10;

/** Every check, on one mesh. */
export function foldsOf(m: Mesh): Folds {
  const { position: p, along, around } = m;
  const V = (v: number): V3 => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
  const { cen, tan, used, signed, own } = ringFrame(m);

  const out: Folds = { selfIntersections: 0, intersectStations: [], crossedSections: [], invertedSections: [], twist: 0, twistAt: -1, backward: [], backwardWorst: 0 };

  for (let s = 0; s < along; s++) {
    if (!used[s]) continue;
    if (Math.sign(signed[s]) !== own) out.invertedSections.push(s);
    // The ring in the plane square to the line.
    const t = tan[s], e1n = Math.abs(t[0]) < 0.9 ? cross(t, [1, 0, 0]) : cross(t, [0, 1, 0]), l1 = len(e1n);
    const e1: V3 = [e1n[0] / l1, e1n[1] / l1, e1n[2] / l1], e2 = cross(t, e1);
    const ring = Array.from({ length: around }, (_, i) => { const d = sub(V(s * around + i), cen[s]); return [dot(d, e1), dot(d, e2)] as [number, number]; });
    if (ringCrosses(ring)) out.crossedSections.push(s);
  }

  // Twist: the across direction, square to the line, from station to station.
  const half = around / 2;
  let prev: V3 | null = null, prevS = -1;
  for (let s = 0; s < along; s++) {
    if (!used[s]) { prev = null; continue; }
    const a = sub(V(s * around + half), V(s * around)), t = tan[s], k = dot(a, t);
    const q: V3 = [a[0] - t[0] * k, a[1] - t[1] * k, a[2] - t[2] * k], l = len(q);
    if (l < 1e-6) { prev = null; continue; }
    const d: V3 = [q[0] / l, q[1] / l, q[2] / l];
    if (prev && prevS === s - 1) {
      const deg = (Math.acos(Math.max(-1, Math.min(1, dot(prev, d)))) * 180) / Math.PI;
      if (deg > out.twist) { out.twist = deg; out.twistAt = s; }
    }
    prev = d; prevS = s;
  }

  // Backward steps along the line, between neighbouring rings both in use.
  for (let s = 0; s + 1 < along; s++) {
    if (!used[s] || !used[s + 1]) continue;
    const t: V3 = (() => { const d = sub(cen[s + 1], cen[s]), l = len(d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; })();
    let worst = 0;
    for (let i = 0; i < around; i++) worst = Math.max(worst, -dot(sub(V((s + 1) * around + i), V(s * around + i)), t));
    if (worst > BACKWARD_LIMIT) out.backward.push(s);
    out.backwardWorst = Math.max(out.backwardWorst, worst);
  }

  const hits = selfIntersections(m);
  out.selfIntersections = hits.length;
  const st = new Set<number>();
  const stationOf = (v: number) => (v < along * around ? Math.floor(v / around) : v === along * around ? 0 : along - 1);
  for (const [a, b] of hits) for (const tri of [a, b]) st.add(stationOf(m.index[3 * tri]));
  out.intersectStations = [...st].sort((x, y) => x - y);
  return out;
}

/** Whether a closed 2D polygon crosses itself (two edges that share no vertex cross). */
export function ringCrosses(r: [number, number][]): boolean {
  const n = r.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segsCross(r[i], r[(i + 1) % n], r[j], r[(j + 1) % n])) return true;
  }
  return false;
}

function segsCross(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const o = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  const tol = 1e-14;
  return d1 * d2 < -tol && d3 * d4 < -tol;
}

/** Pairs of triangles (by index into the triangle list) that cross and share no vertex. */
export function selfIntersections(m: Pick<MuscleMesh, "position" | "index">): [number, number][] {
  const { position: p, index: ix } = m, nt = ix.length / 3;
  const V = (v: number): V3 => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
  const lo = new Float64Array(nt * 3), hi = new Float64Array(nt * 3), live = new Uint8Array(nt);
  let size = 0, counted = 0;
  for (let t = 0; t < nt; t++) {
    const a = V(ix[3 * t]), b = V(ix[3 * t + 1]), c = V(ix[3 * t + 2]);
    if (len(cross(sub(b, a), sub(c, a))) / 2 < DEGENERATE) continue;
    live[t] = 1;
    for (let k = 0; k < 3; k++) { lo[3 * t + k] = Math.min(a[k], b[k], c[k]); hi[3 * t + k] = Math.max(a[k], b[k], c[k]); size += hi[3 * t + k] - lo[3 * t + k]; }
    counted++;
  }
  // A uniform grid of about the triangles' own size.
  const cell = Math.max(1e-4, (2 * size) / Math.max(1, counted * 3));
  const grid = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (let t = 0; t < nt; t++) {
    if (!live[t]) continue;
    const [x0, y0, z0] = [0, 1, 2].map((k) => Math.floor(lo[3 * t + k] / cell)), [x1, y1, z1] = [0, 1, 2].map((k) => Math.floor(hi[3 * t + k] / cell));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const k = key(x, y, z), list = grid.get(k);
      if (list) list.push(t); else grid.set(k, [t]);
    }
  }
  const hits: [number, number][] = [], seen = new Map<number, number>();
  for (const list of grid.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = Math.min(list[i], list[j]), b = Math.max(list[i], list[j]), pk = a * nt + b;
    if (seen.has(pk)) continue;
    seen.set(pk, 1);
    if (lo[3 * a] > hi[3 * b] || lo[3 * b] > hi[3 * a] || lo[3 * a + 1] > hi[3 * b + 1] || lo[3 * b + 1] > hi[3 * a + 1] || lo[3 * a + 2] > hi[3 * b + 2] || lo[3 * b + 2] > hi[3 * a + 2]) continue;
    const va = [ix[3 * a], ix[3 * a + 1], ix[3 * a + 2]], vb = [ix[3 * b], ix[3 * b + 1], ix[3 * b + 2]];
    if (va.some((v) => vb.includes(v))) continue;
    if (sameSpot(p, va, vb)) continue;
    const A = va.map(V) as [V3, V3, V3], B = vb.map(V) as [V3, V3, V3];
    if (trisCross(A, B)) hits.push([a, b]);
  }
  return hits;
}

/** Two triangles that share a vertex position under different indices (a tendon's end drawn to a line) are neighbours. */
function sameSpot(p: Float32Array, va: number[], vb: number[]): boolean {
  for (const a of va) for (const b of vb) if (p[3 * a] === p[3 * b] && p[3 * a + 1] === p[3 * b + 1] && p[3 * a + 2] === p[3 * b + 2]) return true;
  return false;
}

/** Whether an edge of either triangle passes through the other's interior. */
function trisCross(A: [V3, V3, V3], B: [V3, V3, V3]): boolean {
  for (let i = 0; i < 3; i++) if (segTri(A[i], A[(i + 1) % 3], B) || segTri(B[i], B[(i + 1) % 3], A)) return true;
  return false;
}

/** Möller–Trumbore, strictly inside the segment and the triangle. */
function segTri(o: V3, e: V3, [a, b, c]: [V3, V3, V3]): boolean {
  const d = sub(e, o), ab = sub(b, a), ac = sub(c, a), h = cross(d, ac), det = dot(ab, h);
  if (Math.abs(det) < 1e-18) return false;
  const f = 1 / det, s = sub(o, a), u = f * dot(s, h);
  if (u <= EPS || u >= 1 - EPS) return false;
  const q = cross(s, ab), v = f * dot(d, q);
  if (v <= EPS || u + v >= 1 - EPS) return false;
  const t = f * dot(ac, q);
  return t > EPS && t < 1 - EPS;
}
