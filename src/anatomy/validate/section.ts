import type { V3 } from "../../types.js";
import type { Arity, Faces, Positions } from "./mesh.js";

// Measurements by plane section: girths the way an anthropometrist takes
// them with a tape, and cross-sections for tissue composition (§11.2, §11.3).
// The plane cuts the mesh's edges; the crossings, linked face by face, make
// closed rings.

/** Where the plane crosses an edge: the point, and the edge (a < b) at t from a to b. */
export interface Crossing {
  p: V3;
  a: number;
  b: number;
  t: number;
}

/** The closed rings where the plane through `origin` with normal `n` cuts the mesh. Open chains (at holes) are left out. */
export function section(positions: Positions, faces: Faces, arity: Arity, origin: V3, n: V3): Crossing[][] {
  const nv = positions.length / 3;
  const sd = new Float64Array(nv);
  for (let i = 0; i < nv; i++) sd[i] = (positions[3 * i] - origin[0]) * n[0] + (positions[3 * i + 1] - origin[1]) * n[1] + (positions[3 * i + 2] - origin[2]) * n[2];
  const ek = (a: number, b: number) => (a < b ? a * nv + b : b * nv + a);
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => (links.get(a) ?? links.set(a, []).get(a)!).push(b);
  for (let f = 0; f < faces.length; f += arity) {
    const cut: number[] = [];
    for (let e = 0; e < arity; e++) {
      const a = faces[f + e], b = faces[f + ((e + 1) % arity)];
      if (sd[a] > 0 !== sd[b] > 0) cut.push(ek(a, b));
    }
    if (cut.length === 2) link(cut[0], cut[1]), link(cut[1], cut[0]);
  }
  const seen = new Set<number>();
  const rings: Crossing[][] = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring = [start];
    seen.add(start);
    let prev = -1, cur = start;
    for (;;) {
      const next = (links.get(cur) ?? []).find((e) => e !== prev && !seen.has(e));
      if (next === undefined) break;
      ring.push(next);
      seen.add(next);
      prev = cur;
      cur = next;
    }
    if (ring.length > 2 && (links.get(cur) ?? []).includes(start)) rings.push(ring.map((e) => crossing(positions, sd, Math.floor(e / nv), e % nv)));
  }
  return rings;
}

function crossing(positions: Positions, sd: Float64Array, a: number, b: number): Crossing {
  const t = sd[a] / (sd[a] - sd[b]);
  const p: V3 = [0, 1, 2].map((k) => positions[3 * a + k] + (positions[3 * b + k] - positions[3 * a + k]) * t) as V3;
  return { p, a, b, t };
}

/** A ring's length, m: the tape measure's reading. */
export const perimeter = (ring: readonly { p: V3 }[]): number => ring.reduce((s, { p }, i) => s + Math.hypot(...([0, 1, 2].map((k) => p[k] - ring[(i + 1) % ring.length].p[k]) as V3)), 0);

/** Two axes spanning the plane with normal n. */
function planeAxes(n: V3): [V3, V3] {
  const ref: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const c = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const u0 = c(n, ref), l = Math.hypot(...u0);
  const u: V3 = [u0[0] / l, u0[1] / l, u0[2] / l];
  return [u, c(n, u)];
}

/** The ring in the plane's own 2D coordinates about c. */
function flat(ring: readonly { p: V3 }[], c: V3, n: V3): [number, number][] {
  const [u, w] = planeAxes(n);
  return ring.map(({ p }) => {
    const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    return [d[0] * u[0] + d[1] * u[1] + d[2] * u[2], d[0] * w[0] + d[1] * w[1] + d[2] * w[2]];
  });
}

/** Whether a ring goes round the point c (projected into its plane). */
export function encloses(ring: readonly { p: V3 }[], c: V3, n: V3): boolean {
  const pts = flat(ring, c, n);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
    if (pts[i][1] > 0 !== pts[j][1] > 0 && 0 < ((pts[j][0] - pts[i][0]) * -pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) inside = !inside;
  return inside;
}

/** The area a ring encloses, m² (for tissue composition: each layer's ring areas, outer minus inner). */
export function ringArea(ring: readonly { p: V3 }[], n: V3): number {
  const pts = flat(ring, ring[0].p, n);
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return Math.abs(a) / 2;
}

/** A girth: the shortest ring round `inside` in the plane (a limb, not both legs). Null when none encloses it. */
export function girth(positions: Positions, faces: Faces, arity: Arity, origin: V3, n: V3, inside: V3 = origin): { ring: Crossing[]; length: number } | null {
  const rings = section(positions, faces, arity, origin, n).filter((r) => encloses(r, inside, n));
  if (!rings.length) return null;
  const ring = rings.reduce((a, b) => (perimeter(b) < perimeter(a) ? b : a));
  return { ring, length: perimeter(ring) };
}

/**
 * The area a closed mesh covers in a plane, m²: its section's rings, holes taken out
 * (a ring inside an odd number of others is a hole). For tissue composition at the
 * standard levels (mid-arm, mid-thigh, mid-calf, L3): take each layer's area and subtract
 * the layers within it.
 */
export function sectionArea(positions: Positions, faces: Faces, arity: Arity, origin: V3, n: V3): number {
  const rings = section(positions, faces, arity, origin, n);
  let area = 0;
  for (const r of rings) {
    const depth = rings.filter((o) => o !== r && encloses(o, r[0].p, n)).length;
    area += (depth % 2 ? -1 : 1) * ringArea(r, n);
  }
  return area;
}
