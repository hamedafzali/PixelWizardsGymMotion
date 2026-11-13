import type { V3 } from "../../types.js";

// Geometric validation (DESIGN.md §11.1): is a mesh valid? For any indexed
// mesh of triangles or quads (the template, a fitted skin, a muscle), as flat
// arrays so the same checks run on files, worker output and GPU buffers.

/** Flat xyz positions. */
export type Positions = ArrayLike<number>;
/** Flat vertex ids, `arity` per face. */
export type Faces = ArrayLike<number>;
export type Arity = 3 | 4;

export interface MeshCheck {
  faces: number;
  /** Distinct edges. */
  edges: number;
  /** Faces with an id outside the positions. */
  outOfRange: number;
  /** Faces that repeat a corner or have (almost) no area. */
  degenerate: number;
  /** Edges used by only one face: holes. 0 for a closed mesh. */
  border: number;
  /** Edges shared by more than two faces. */
  nonManifold: number;
  /** Edges run the same way by two faces: the winding flips between them (an inverted face). */
  flipped: number;
}

const at = (p: Positions, i: number): V3 => [p[3 * i], p[3 * i + 1], p[3 * i + 2]];

/** Twice a face's vector area: the cross product of its diagonals (quad) or two edges (triangle). */
function areaVector(p: Positions, c: number[]): V3 {
  const [a, b, cc, d] = c.map((i) => at(p, i));
  const u: V3 = c.length === 4 ? [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]] : [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v: V3 = c.length === 4 ? [d[0] - b[0], d[1] - b[1], d[2] - b[2]] : [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
}

/** Counts what is wrong with a mesh. `minArea` (m²) is the smallest face area that isn't degenerate. */
export function meshCheck(positions: Positions, faces: Faces, arity: Arity, minArea = 1e-10): MeshCheck {
  const nv = positions.length / 3;
  const directed = new Set<number>();
  const undirected = new Map<number, number>();
  const key = (a: number, b: number) => a * nv + b;
  const out: MeshCheck = { faces: faces.length / arity, edges: 0, outOfRange: 0, degenerate: 0, border: 0, nonManifold: 0, flipped: 0 };
  for (let f = 0; f < faces.length; f += arity) {
    const c = Array.from({ length: arity }, (_, k) => faces[f + k]);
    if (c.some((i) => !(i >= 0 && i < nv))) { out.outOfRange++; continue; }
    const a = areaVector(positions, c);
    if (new Set(c).size < arity || Math.hypot(...a) / 2 < minArea) out.degenerate++;
    for (let k = 0; k < arity; k++) {
      const u = c[k], v = c[(k + 1) % arity];
      if (directed.has(key(u, v))) out.flipped++;
      directed.add(key(u, v));
      const e = key(Math.min(u, v), Math.max(u, v));
      undirected.set(e, (undirected.get(e) ?? 0) + 1);
    }
  }
  out.edges = undirected.size;
  for (const n of undirected.values()) {
    if (n === 1) out.border++;
    else if (n > 2) out.nonManifold++;
  }
  return out;
}

/** Signed volume, m³: positive when the faces wind counter-clockwise seen from outside. Exact only for a closed mesh. */
export function signedVolume(positions: Positions, faces: Faces, arity: Arity): number {
  let vol = 0;
  const tri = (u: V3, v: V3, w: V3) => (u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0])) / 6;
  for (let f = 0; f < faces.length; f += arity) {
    const a = at(positions, faces[f]), b = at(positions, faces[f + 1]), c = at(positions, faces[f + 2]);
    vol += tri(a, b, c);
    if (arity === 4) vol += tri(a, c, at(positions, faces[f + 3]));
  }
  return vol;
}

/** How far each vertex is from its mirror partner reflected across x = 0: the worst, and where. */
export function mirrorError(positions: Positions, mirror: ArrayLike<number>): { worst: number; at: number } {
  let worst = 0, where = -1;
  for (let i = 0; i < mirror.length; i++) {
    const j = mirror[i];
    const d = Math.hypot(positions[3 * i] + positions[3 * j], positions[3 * i + 1] - positions[3 * j + 1], positions[3 * i + 2] - positions[3 * j + 2]);
    if (d > worst) (worst = d), (where = i);
  }
  return { worst, at: where };
}

/** The same faces, id for id: a fitted mesh keeps the template's topology. */
export function sameTopology(a: Faces, b: Faces): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Distance of each named vertex from a target point (a landmark vertex from its anatomical feature). */
export function drift(positions: Positions, vertices: Record<string, number>, targets: Record<string, V3>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, i] of Object.entries(vertices)) {
    const t = targets[name];
    if (t) out[name] = Math.hypot(positions[3 * i] - t[0], positions[3 * i + 1] - t[1], positions[3 * i + 2] - t[2]);
  }
  return out;
}
