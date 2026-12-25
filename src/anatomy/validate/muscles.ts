import type { V3 } from "../../types.js";
import type { MuscleMesh } from "../muscle/mesh.js";
import { Solid } from "../muscle/solid.js";

export { Solid };
import type { Obstacles } from "../muscle/obstacles.js";

// Muscle-system validation (DESIGN.md §4.5, §11.1, §11.3, §11.5): do the built
// muscles lie in, on and against each other the way bodies do? Every check
// measures the meshes as drawn, not the fields they came from, so what is
// checked is what is seen. Limits are the design's; where the design says only
// "bounded" (continuity), the bound used is stated next to the check.

export interface Depth {
  /** The deepest point, m (0 when nothing is inside). */
  worst: number;
  /** Where it is. */
  at: V3 | null;
  /** How many of the points tested were deeper than the limit. */
  over: number;
}

/** How deep a muscle's surface goes into bone: the signed distance of each vertex to the bones. Limit 0.5 mm (§4.5). */
export function boneDepth(m: Pick<MuscleMesh, "position">, bones: Obstacles, limit = 0.0005): Depth {
  const out: Depth = { worst: 0, at: null, over: 0 };
  const p = m.position;
  for (let i = 0; i < p.length; i += 3) {
    const d = -bones.exact(p[i], p[i + 1], p[i + 2]);
    if (d > limit) out.over++;
    if (d > out.worst) { out.worst = d; out.at = [p[i], p[i + 1], p[i + 2]]; }
  }
  return out;
}

/**
 * Bone depth outside the listed enthesis exceptions (Decision A, entheses.ts): a vertex within `radius` of an
 * exception's point is excused down to that exception's `cap`, and nowhere else; everywhere else, and deeper than
 * the cap inside a footprint, the design's 0.5 mm applies unchanged. `excused` counts the vertices the exceptions
 * covered and `excusedWorst` is how deep the deepest of them went, so a test can see what was let through.
 * `boneDepth` remains the strict check.
 */
export function boneDepthOutsideEntheses(m: Pick<MuscleMesh, "position">, exceptions: readonly { p: V3; cap: number; radius: number }[], bones: Obstacles, limit = 0.0005): Depth & { excused: number; excusedWorst: number } {
  const out = { worst: 0, at: null as V3 | null, over: 0, excused: 0, excusedWorst: 0 };
  const p = m.position;
  for (let i = 0; i < p.length; i += 3) {
    const d = -bones.exact(p[i], p[i + 1], p[i + 2]);
    if (d <= limit) continue;
    if (exceptions.some((q) => d <= q.cap && Math.hypot(p[i] - q.p[0], p[i + 1] - q.p[1], p[i + 2] - q.p[2]) <= q.radius)) {
      out.excused++;
      out.excusedWorst = Math.max(out.excusedWorst, d);
      continue;
    }
    out.over++;
    if (d > out.worst) { out.worst = d; out.at = [p[i], p[i + 1], p[i + 2]]; }
  }
  return out;
}

export interface Overlap {
  /** The deepest a surface point of either goes into the other, m. */
  depth: number;
  at: V3 | null;
  /** The volume inside both, m³, sampled on a lattice of `step`. */
  volume: number;
}

/** How much two muscles overlap (§4.5: none deeper than 1 mm). */
export function overlap(a: Solid, b: Solid, step = 0.002): Overlap {
  const out: Overlap = { depth: 0, at: null, volume: 0 };
  if (!a.meets(b)) return out;
  for (const [s, o] of [[a, b], [b, a]] as const) {
    const p = s.position;
    for (let i = 0; i < p.length; i += 3) {
      if (!o.inside(p[i], p[i + 1], p[i + 2])) continue;
      const d = o.surface(p[i], p[i + 1], p[i + 2]);
      if (d > out.depth) { out.depth = d; out.at = [p[i], p[i + 1], p[i + 2]]; }
    }
  }
  if (step > 0) {
    const lo = [0, 1, 2].map((k) => Math.max(a.lo[k], b.lo[k])), hi = [0, 1, 2].map((k) => Math.min(a.hi[k], b.hi[k]));
    let n = 0;
    for (let x = lo[0] + step / 2; x < hi[0]; x += step) for (let y = lo[1] + step / 2; y < hi[1]; y += step) for (let z = lo[2] + step / 2; z < hi[2]; z += step) if (a.inside(x, y, z) && b.inside(x, y, z)) n++;
    out.volume = n * step ** 3;
  }
  return out;
}

/** How far each attachment point is from the muscle: 0 inside it, else the distance to its surface (§4.5: ≤ 1 mm). */
export function attachmentReach(s: Solid, points: readonly V3[]): number[] {
  return points.map((q) => (s.inside(q[0], q[1], q[2]) ? 0 : s.surface(q[0], q[1], q[2])));
}

export interface Rings {
  /** Area of each ring of the mesh, m², in the plane across the muscle there. */
  area: number[];
  centroid: V3[];
  /** Length along the muscle between successive centroids, m. */
  run: number[];
  /** How far each ring reaches towards the inside of the line's bend there, m (0 at the two ends). */
  inner: number[];
}

/** The mesh's rings, one per station: their areas and centroids. */
export function ringsOf(m: Pick<MuscleMesh, "position" | "along" | "around">): Rings {
  const { position: p, along, around } = m;
  const centroid: V3[] = [];
  for (let s = 0; s < along; s++) {
    const c: V3 = [0, 0, 0];
    for (let i = 0; i < around; i++) for (let k = 0; k < 3; k++) c[k] += p[(s * around + i) * 3 + k] / around;
    centroid.push(c);
  }
  const area: number[] = [];
  for (let s = 0; s < along; s++) {
    const a = centroid[Math.max(0, s - 1)], b = centroid[Math.min(along - 1, s + 1)];
    let t: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...t) || 1;
    t = [t[0] / l, t[1] / l, t[2] / l];
    // Area of the ring projected onto the plane across the muscle: half the normal component of the summed cross products.
    let A = 0;
    const c = centroid[s];
    for (let i = 0; i < around; i++) {
      const u = (s * around + i) * 3, v = (s * around + ((i + 1) % around)) * 3;
      const ux = p[u] - c[0], uy = p[u + 1] - c[1], uz = p[u + 2] - c[2], vx = p[v] - c[0], vy = p[v + 1] - c[1], vz = p[v + 2] - c[2];
      A += (uy * vz - uz * vy) * t[0] + (uz * vx - ux * vz) * t[1] + (ux * vy - uy * vx) * t[2];
    }
    area.push(Math.abs(A) / 2);
  }
  const run = centroid.slice(1).map((c, i) => Math.hypot(c[0] - centroid[i][0], c[1] - centroid[i][1], c[2] - centroid[i][2]));
  const inner = centroid.map((c, s) => {
    if (s === 0 || s === along - 1) return 0;
    const u = centroid[s - 1], v = centroid[s + 1], lu = run[s - 1] || 1, lv = run[s] || 1;
    const w = [0, 1, 2].map((k) => (v[k] - c[k]) / lv - (c[k] - u[k]) / lu), l = Math.hypot(...w);
    if (l < 1e-9) return 0;
    let far = 0;
    for (let i = 0; i < around; i++) { let d = 0; for (let k = 0; k < 3; k++) d += ((p[(s * around + i) * 3 + k] - c[k]) * w[k]) / l; far = Math.max(far, d); }
    return far;
  });
  return { area, centroid, run, inner };
}

export interface Continuity {
  /** Stations where the section pinches: smaller than 70% of both neighbours'. */
  pinches: number[];
  /** The largest jump in section area between neighbouring stations, as a share of the largest section (reported only; it depends on the station spacing). */
  areaJump: number;
  /**
   * The fastest change of section area along the muscle, per unit length: the change of the section's equivalent
   * radius √(A/π) per length of the centroid line, m/m (1 = a centimetre of radius per centimetre along). Pairs of
   * stations both under 2% of the largest section (a tendon's end) are left out, as for the bend.
   */
  taper: number;
  taperAt: number;
  /** The sharpest bend of the line of centroids, degrees between successive steps. */
  bend: number;
  bendAt: number;
  /** The tightest bend for the muscle's size: how far the section reaches inwards over the bend's radius, m/m (BEND_LIMIT), and where. */
  crease: number;
  creaseAt: number;
}

/**
 * The most a section's equivalent radius may change per length along the muscle, m/m (TAPER_LIMIT = 1: a surface
 * sloping at 45° to the muscle's line). AUTHORED (2026-12-17, the user's ruling "option B"), not from a source:
 * a section that widens or narrows faster than the muscle runs is a step, not a taper. It replaces the earlier
 * per-station bound (an area jump over 25% of the largest section), which tightened or loosened with the number
 * of stations. Measured on the round-4 tree (4 gate bodies, 228 bellies): median 0.61, 70th percentile 1.04;
 * the worst are the known crumpled bellies (adductor magnus 4.9–5.2, gluteus minimus 3.2–4.5, trapezius 2.2–2.8).
 */
export const TAPER_LIMIT = 1;

/**
 * How tightly a muscle may bend for its size: how far the section reaches towards the inside of the bend, over the
 * bend's radius. Geometry, not a tuned figure: past 1 the section reaches beyond the centre of the bend, and the
 * inside of the muscle creases into itself. It replaces (2026-12-25) a bend of at most 30° between successive
 * stations, which was a wrong measure: it depended on how many stations the mesh has, and it failed clean made-up
 * tendons that turn as real ones do, obturator internus's about 90° round the ischium and gracilis's at the knee
 * (test/muscle-limits.test.mjs), while a thick belly could crease under 30°.
 */
export const BEND_LIMIT = 1;
/** Beyond this turn between successive steps the line doubles back on itself, however thin the muscle: degrees. */
export const REVERSAL_LIMIT = 90;

/**
 * Whether a muscle's sections change smoothly along it (§4.5). The design asks for a bounded second
 * difference without a number; the bounds used by the tests are: no pinches (a section under 70% of
 * both neighbours), no change of section faster than TAPER_LIMIT per length, no bend of the centroid line
 * tighter than the section can follow (BEND_LIMIT), and no line that doubles back (REVERSAL_LIMIT). Stations where
 * the section is under 2% of the largest (a tendon's end) are left out of the bend and the taper, where a few tenths
 * of a millimetre turn it; a pinch is not counted beside such a station (its neighbour is a tendon's end, not a
 * belly), but a belly that shrinks to nothing between two real sections is one.
 */
export function continuity(r: Rings): Continuity {
  const { area, centroid } = r, n = area.length, big = Math.max(...area);
  const out: Continuity = { pinches: [], areaJump: 0, taper: 0, taperAt: -1, bend: 0, bendAt: -1, crease: 0, creaseAt: -1 };
  for (let s = 1; s < n; s++) {
    out.areaJump = Math.max(out.areaJump, Math.abs(area[s] - area[s - 1]) / big);
    const ds = r.run[s - 1];
    if (ds < 1e-5 || Math.max(area[s], area[s - 1]) < 0.02 * big) continue;
    const t = Math.abs(Math.sqrt(area[s] / Math.PI) - Math.sqrt(area[s - 1] / Math.PI)) / ds;
    if (t > out.taper) { out.taper = t; out.taperAt = s; }
  }
  for (let s = 1; s + 1 < n; s++) {
    if (area[s] < 0.7 * Math.min(area[s - 1], area[s + 1]) && Math.min(area[s - 1], area[s + 1]) >= 0.02 * big) out.pinches.push(s);
    if (Math.min(area[s - 1], area[s], area[s + 1]) < 0.02 * big) continue;
    const a = centroid[s - 1], b = centroid[s], c = centroid[s + 1];
    const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: V3 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    if (lu < 1e-5 || lv < 1e-5) continue;
    const deg = (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (lu * lv)))) * 180) / Math.PI;
    if (deg > out.bend) { out.bend = deg; out.bendAt = s; }
    const crease = (((deg * Math.PI) / 180) * r.inner[s]) / ((lu + lv) / 2);
    if (crease > out.crease) { out.crease = crease; out.creaseAt = s; }
  }
  return out;
}

/**
 * How far each vertex's fibre turns from the muscle's length there: the angle to the line along the
 * mesh at that vertex, less the part's pennation. The worst excess, degrees (a fibre may lean less than
 * its pennation, at the edges of a pennate part, never more). Caps and tendon ends are left out.
 */
export function fibreExcess(m: Pick<MuscleMesh, "position" | "fibre" | "tissue" | "part" | "spans" | "along" | "around">): { worst: number; at: number } {
  const { position: p, fibre: f, along, around } = m;
  let worst = 0, at = -1;
  for (let s = 1; s + 1 < along; s++) for (let c = 0; c < around; c++) {
    const v = s * around + c;
    if (m.tissue[v] > 0.5) continue;
    const a = ((s - 1) * around + c) * 3, b = ((s + 1) * around + c) * 3;
    const t: V3 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const l = Math.hypot(...t);
    if (l < 1e-6) continue;
    const cos = Math.abs(t[0] * f[3 * v] + t[1] * f[3 * v + 1] + t[2] * f[3 * v + 2]) / l;
    const deg = (Math.acos(Math.min(1, cos)) * 180) / Math.PI - m.spans[m.part[v]].pennation;
    if (deg > worst) { worst = deg; at = v; }
  }
  return { worst, at };
}
