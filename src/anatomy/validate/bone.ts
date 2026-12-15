import { primDist, type Prim } from "../../sdf.js";
import type { V3 } from "../../types.js";
import type { MuscleMesh } from "../muscle/mesh.js";
import type { Obstacles } from "../muscle/obstacles.js";

// The stricter bone check (fifth-pass decision §3, GATE.md §0.38). `boneDepth` tests the mesh's vertices only: a
// muscle whose inside runs through a bone, or whose surface passes right through a thin one with every vertex
// outside it, passes that test. This one looks in three places, each reported on its own:
//   surface   — the vertices and the middle of every triangle;
//   interior  — points through the thickness, from the top face to the bottom face, at every station and path
//               and between them (the mid-surface is one of them);
//   through   — every edge of the mesh, followed along its length, so an edge whose two ends are outside a bone
//               but which crosses it is found however thin the bone is.
// Each gives how deep, where (station, path, point), and in which bone. `boneDepth` stays as it was, a separate
// diagnostic. Nothing is excused here: no enthesis footprint, no tolerance beyond the design's 0.5 mm (§4.5).

/** Depth beyond which a point counts as in the bone, m (DESIGN.md §4.5). */
export const BONE_LIMIT = 0.0005;
/** Points through the thickness at each rung: fractions k / THICK_STEPS of the way from the top face to the bottom. */
const THICK_STEPS = 8;
/** The smallest step along an edge, m: the exact distance gives the step otherwise, so no bone thicker than this is stepped over. */
const MIN_STEP = 0.0001;

export interface BoneHit {
  /** How deep, m (the bones' signed distance, negated). */
  depth: number;
  at: V3;
  /** Station along (0 at the origin), and path across (0 … nu − 1); fractional between nodes. */
  station: number;
  path: number;
  /** The bone part's name (skeleton layer `parts`), or the shape's index when no names were given. */
  bone: string;
}

export interface BoneCrossing {
  surface: BoneHit | null;
  interior: BoneHit | null;
  /** The deepest point of an edge whose two ends are both outside every bone (the face test can't see these). */
  through: BoneHit | null;
  /** How many points of each kind were deeper than BONE_LIMIT. */
  surfaceOver: number;
  interiorOver: number;
  throughEdges: number;
}

/** Names for the bone shapes: the skeleton layer's own (`layerOf("skeleton", sk)`), shape by shape. */
export interface BoneNames {
  prims: readonly Prim[];
  part: readonly number[];
  parts: readonly { name: string }[];
}

/** The stricter check on one muscle's mesh. */
export function boneCrossing(m: Pick<MuscleMesh, "position" | "index" | "along" | "around">, bones: Obstacles, names?: BoneNames, limit = BONE_LIMIT): BoneCrossing {
  const { position: p, index, along, around } = m, nu = around / 2 + 1, nv = along * around;
  const out: BoneCrossing = { surface: null, interior: null, through: null, surfaceOver: 0, interiorOver: 0, throughEdges: 0 };
  const V = (v: number): V3 => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
  const depthAt = (q: V3) => -bones.exact(q[0], q[1], q[2]);
  /** Station and path of a ring vertex (cap centres: the middle path at that end). */
  const where = (v: number): [number, number] => {
    if (v >= nv) return [v === nv ? 0 : along - 1, nu >> 1];
    const c = v % around;
    return [Math.floor(v / around), c <= nu - 1 ? c : around - c];
  };
  const hit = (depth: number, at: V3, station: number, path: number): BoneHit => ({ depth, at, station, path, bone: boneAt(at, names) });
  const keep = (key: "surface" | "interior" | "through", h: BoneHit) => { const was = out[key]; if (!was || h.depth > was.depth) out[key] = h; };

  // Surface: vertices, and triangle middles.
  for (let v = 0; v < p.length / 3; v++) {
    const q = V(v), d = depthAt(q);
    if (d > limit) { out.surfaceOver++; const [s, j] = where(v); keep("surface", { ...hit(d, q, s, j) }); }
  }
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2], A = V(a), B = V(b), C = V(c);
    const q: V3 = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3], d = depthAt(q);
    if (d > limit) { out.surfaceOver++; const w = [where(a), where(b), where(c)]; keep("surface", hit(d, q, (w[0][0] + w[1][0] + w[2][0]) / 3, (w[0][1] + w[1][1] + w[2][1]) / 3)); }
  }

  // Interior: through the thickness, top face to bottom face, at each node and at the middle of each cell.
  const top = (s: number, j: number) => V(s * around + j), bottom = (s: number, j: number) => V(s * around + ((around - j) % around));
  const column = (T: V3, Bt: V3, s: number, j: number) => {
    for (let k = 1; k < THICK_STEPS; k++) {
      const f = k / THICK_STEPS, q: V3 = [T[0] + (Bt[0] - T[0]) * f, T[1] + (Bt[1] - T[1]) * f, T[2] + (Bt[2] - T[2]) * f], d = depthAt(q);
      if (d > limit) { out.interiorOver++; keep("interior", hit(d, q, s, j)); }
    }
  };
  for (let s = 0; s < along; s++) for (let j = 1; j < nu - 1; j++) column(top(s, j), bottom(s, j), s, j);
  const avg = (...q: V3[]): V3 => [0, 1, 2].map((k) => q.reduce((x, r) => x + r[k], 0) / q.length) as V3;
  for (let s = 0; s + 1 < along; s++) for (let j = 0; j + 1 < nu; j++) column(avg(top(s, j), top(s, j + 1), top(s + 1, j), top(s + 1, j + 1)), avg(bottom(s, j), bottom(s, j + 1), bottom(s + 1, j), bottom(s + 1, j + 1)), s + 0.5, j + 0.5);

  // Through: each edge once, followed by the exact distance (a step never longer than the distance to the
  // nearest bone, so none is stepped over), only where both of its ends are outside.
  const seen = new Set<number>();
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = index[t + k], b = index[t + ((k + 1) % 3)], lo = Math.min(a, b), hi = Math.max(a, b), key = lo * (nv + 2) + hi;
    if (seen.has(key)) continue;
    seen.add(key);
    const A = V(lo), B = V(hi);
    if (depthAt(A) > 0 || depthAt(B) > 0) continue;
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    if (L < 1e-9) continue;
    let x = 0, worst = 0, at: V3 | null = null;
    while (x < L) {
      const f = x / L, q: V3 = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f], d = -depthAt(q);
      if (-d > worst) { worst = -d; at = q; }
      x += Math.max(Math.abs(d), MIN_STEP);
    }
    // The deepest sample is within a step of the deepest point: narrow it down (the depth along a line through a
    // bone shape rises to one peak and falls), so the depth reported is the bone's, not the step's.
    if (at) {
      const P = (g: number): V3 => [A[0] + (B[0] - A[0]) * g, A[1] + (B[1] - A[1]) * g, A[2] + (B[2] - A[2]) * g];
      const x0 = Math.hypot(at[0] - A[0], at[1] - A[1], at[2] - A[2]);
      let lo = Math.max(0, x0 - MIN_STEP - worst) / L, hi = Math.min(L, x0 + MIN_STEP + worst) / L;
      for (let i = 0; i < 40; i++) {
        const g1 = lo + (hi - lo) / 3, g2 = hi - (hi - lo) / 3;
        if (depthAt(P(g1)) < depthAt(P(g2))) lo = g1; else hi = g2;
      }
      const q = P((lo + hi) / 2), d = depthAt(q);
      if (d > worst) { worst = d; at = q; }
    }
    if (worst > limit && at) {
      out.throughEdges++;
      const wa = where(lo), wb = where(hi);
      keep("through", hit(worst, at, (wa[0] + wb[0]) / 2, (wa[1] + wb[1]) / 2));
    }
  }
  return out;
}

/** The bone a point is in (or nearest to): its part's name. */
function boneAt(q: V3, names?: BoneNames): string {
  if (!names) return "";
  let best = Infinity, which = -1;
  for (let i = 0; i < names.prims.length; i++) {
    const d = primDist(names.prims[i], q[0], q[1], q[2]);
    if (d < best) { best = d; which = i; }
  }
  if (which < 0) return "";
  const part = names.part[names.prims[which].tag] ?? names.part[which];
  return names.parts[part]?.name ?? String(which);
}
