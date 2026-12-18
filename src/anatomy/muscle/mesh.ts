import type { Skeleton } from "../../rig.js";
import type { Prim } from "../../sdf.js";
import type { V3 } from "../../types.js";
import { MUSCLE_LIST } from "../reference/muscles/index.js";
import type { MuscleRecord } from "../reference/muscles/types.js";
import { collide, type CollideOptions } from "./collide.js";
import { DEEPER, sheetOrder } from "./deeper.js";
import { capTriangles, fieldsOf, settle, U, type FieldOptions, type MuscleField, type Span } from "./fascicles.js";
import { Obstacles } from "./obstacles.js";
import { hipSegmentsOf, inSegment, packSegment, segmentsOf } from "./pack.js";
import { SHEETS } from "./sheet.js";

// From a fascicle field to a muscle mesh of fixed topology (DESIGN.md §4.3):
// a closed tube of (stations along) × (points around), the same for every body
// and pose, so a pose re-evaluates the field and never re-meshes. Each vertex
// carries the way its fibres run and whether it is flesh or tendon, both read
// from the field's architecture, and the muscle carries fascicle lines to draw.

export interface MuscleMesh {
  id: string;
  belly: string;
  side: 0 | 1;
  /** Stations along and points around: vertex (s, c) is s · around + c; the two cap centres come last. */
  along: number;
  around: number;
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  /** Unit fibre direction at each vertex, origin to insertion. */
  fibre: Float32Array;
  /** 0 flesh, 1 tendon or aponeurosis. */
  tissue: Float32Array;
  /** Which part (`spans`) each vertex belongs to. */
  part: Uint8Array;
  spans: Span[];
  /** Fascicle polylines over the surface, xyz. */
  lines: Float32Array[];
  target: number;
  volume: number;
  estimated: boolean;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The septa of a part, across it (0–1) with the stretch along the flesh (0–1) each runs: tendon sheets the fibres attach to. */
function septaOf(span: Span, tendonEdge: 0 | 1 | null): { u: number; from: number; to: number; source: boolean }[] {
  const a = span.arch;
  if (a.type === "bipennate") return [{ u: 0.5, from: a.septum?.from ?? 0.12, to: a.septum?.to ?? 0.92, source: false }];
  if (a.type === "multipennate") {
    // Gray's deltoid: four septa down from the origin, three up from the insertion between them.
    const given = a.septa;
    if (given) return given.flatMap((g) => g.at.map((u) => ({ u, from: g.from === "origin" ? 0 : 1 - g.reach, to: g.from === "origin" ? g.reach : 1, source: g.from === "origin" })));
    return [...[1, 3, 5, 7].map((i) => ({ u: i / 8, from: 0, to: 0.62, source: true })), ...[1, 2, 3].map((i) => ({ u: i / 4, from: 0.38, to: 1, source: false }))];
  }
  if (a.type === "unipennate" && tendonEdge !== null) return [{ u: tendonEdge, from: 0.3, to: 1, source: false }];
  return [];
}

interface Lay { span: Span; septa: ReturnType<typeof septaOf>; face: 1 | -1 | 0 }

/** Reads the architecture of each part into what the mesh needs: its septa, and the face an aponeurosis lies on. */
function layOf(f: MuscleField): Lay[] {
  const n1 = f.ns + 1, mid = Math.floor(f.ns / 2);
  const p = (j: number, s: number): V3 => [f.mid[(j * n1 + s) * 3], f.mid[(j * n1 + s) * 3 + 1], f.mid[(j * n1 + s) * 3 + 2]];
  return f.spans.map((span) => {
    let edge: 0 | 1 | null = null, face: 1 | -1 | 0 = 0;
    if (span.arch.type === "unipennate") {
      const side = span.arch.tendonSide;
      if (side === "superficial") face = 1;
      else if (side === "deep") face = -1;
      else {
        // Which edge of the part is the medial (lateral, anterior, posterior) one, at mid-length.
        const j0 = U.findIndex((u) => u >= span.u0), j1 = U.length - 1 - [...U].reverse().findIndex((u) => u <= span.u1);
        const d = [p(j1, mid)[0] - p(j0, mid)[0], 0, p(j1, mid)[2] - p(j0, mid)[2]];
        const outward = f.side === 0 ? 1 : -1;
        const want = side === "lateral" ? d[0] * outward : side === "medial" ? -d[0] * outward : side === "anterior" ? d[2] : -d[2];
        edge = want >= 0 ? 1 : 0;
      }
    }
    return { span, septa: septaOf(span, edge), face };
  });
}

/** Fibre slant across the part (−1, 0, 1: which way across the fibres lean as they run distally) and tendon cover, at a place on the muscle. */
function architectureAt(lay: Lay, uLocal: number, t: number, top: boolean): { lean: number; sinew: number } {
  const type = lay.span.arch.type;
  let lean = 0, sinew = 0;
  if (type === "unipennate" || type === "bipennate" || type === "multipennate") {
    if (lay.septa.length === 0) lean = 1;
    else {
      // Fibres leave the origin's septa and the part's edges, and run to the nearest insertion septum.
      const sinks = lay.septa.filter((s) => !s.source).map((s) => s.u);
      const near = sinks.reduce((b, u) => (Math.abs(u - uLocal) < Math.abs(b - uLocal) ? u : b), sinks[0] ?? 1);
      lean = Math.sign(near - uLocal) || 1;
    }
    for (const s of lay.septa) if (t >= s.from - 0.03 && t <= s.to + 0.03) sinew = Math.max(sinew, 1 - smooth(0.012, 0.05, Math.abs(uLocal - s.u)));
    if ((lay.face === 1 && top) || (lay.face === -1 && !top)) sinew = Math.max(sinew, 0.85 * smooth(0.5, 0.85, t));
  }
  return { lean, sinew };
}

/** The muscle's mesh, from its field. Without `lines` the fascicle lines are left out (for meshes only measured, never drawn). */
export function meshOf(f: MuscleField, lines = true): MuscleMesh {
  const { nu, ns } = f, n1 = ns + 1, around = 2 * (nu - 1);
  const count = n1 * around + 2;
  const position = new Float32Array(count * 3), fibre = new Float32Array(count * 3), tissue = new Float32Array(count), part = new Uint8Array(count);
  const lay = layOf(f);
  const P = (j: number, s: number): V3 => [f.mid[(j * n1 + s) * 3], f.mid[(j * n1 + s) * 3 + 1], f.mid[(j * n1 + s) * 3 + 2]];
  const N = (j: number, s: number): V3 => [f.normal[(j * n1 + s) * 3], f.normal[(j * n1 + s) * 3 + 1], f.normal[(j * n1 + s) * 3 + 2]];
  const spanAt = (u: number) => f.spans.findIndex((sp, k) => u <= sp.u1 || k === f.spans.length - 1);
  const unit = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  /** Fibre direction and tendon cover at path j, station s, on the top or bottom face. */
  const at = (j: number, s: number, top: boolean) => {
    const k = spanAt(U[j]), sp = f.spans[k], uLocal = (U[j] - sp.u0) / (sp.u1 - sp.u0 || 1);
    const a = f.flesh[2 * j], b = f.flesh[2 * j + 1], t = (s / ns - a) / (b - a || 1);
    const ends = 1 - smooth(a - 0.02, a + 0.035, s / ns) * (1 - smooth(b - 0.035, b + 0.02, s / ns));
    const { lean, sinew } = architectureAt(lay[k], uLocal, t, top);
    const ds = unit([0, 1, 2].map((c) => P(j, Math.min(ns, s + 1))[c] - P(j, Math.max(0, s - 1))[c]) as V3);
    let du = [0, 1, 2].map((c) => P(Math.min(nu - 1, j + 1), s)[c] - P(Math.max(0, j - 1), s)[c]) as V3;
    const along = du[0] * ds[0] + du[1] * ds[1] + du[2] * ds[2];
    du = unit([du[0] - ds[0] * along, du[1] - ds[1] * along, du[2] - ds[2] * along]);
    const th = (sp.pennation * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th) * lean;
    return { k, dir: unit([ds[0] * c + du[0] * sn, ds[1] * c + du[1] * sn, ds[2] * c + du[2] * sn]), sinew: Math.max(ends, sinew) };
  };

  for (let s = 0; s < n1; s++) for (let c = 0; c < around; c++) {
    const j = c <= nu - 1 ? c : around - c, sign = c > 0 && c < nu - 1 ? 1 : c > nu - 1 ? -1 : 0;
    const v = s * around + c, p = P(j, s), n = N(j, s), h = f.half[j * n1 + s] * sign;
    position.set([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h], v * 3);
    const a = at(j, s, sign * f.outer >= 0);
    fibre.set(a.dir, v * 3);
    tissue[v] = a.sinew;
    part[v] = a.k;
  }
  // The caps: a centre at each end.
  for (const [s, v] of [[0, n1 * around], [ns, n1 * around + 1]] as const) {
    // On the middle path's mid-surface: the middle of its rung (capTriangles).
    const c = P(nu >> 1, s);
    position.set(c, v * 3);
    fibre.set(fibre.subarray(s * around * 3, s * around * 3 + 3), v * 3);
    tissue[v] = 1;
    part[v] = part[s * around + (nu >> 1)];
  }

  const index = new Uint32Array((ns * around * 2 + 2 * around) * 3);
  let o = 0;
  for (let s = 0; s < ns; s++) for (let c = 0; c < around; c++) {
    const a = s * around + c, b = s * around + ((c + 1) % around), d = a + around, e = b + around;
    index.set([a, d, b, b, d, e], o);
    o += 6;
  }
  const cap = capTriangles(nu), end = (s: number, x: number) => (x < 0 ? (s === 0 ? n1 * around : n1 * around + 1) : s * around + x);
  for (let t = 0; t < cap.length; t += 3) {
    index.set([end(0, cap[t]), end(0, cap[t + 1]), end(0, cap[t + 2])], o);
    index.set([end(ns, cap[t + 2]), end(ns, cap[t + 1]), end(ns, cap[t])], o + 3);
    o += 6;
  }
  // Wound outward by construction: the field's normals are along × across on every body (fascicles), so the
  // triangle list is the same for every muscle on every body and pose (§4.3). Never turned over here.
  let vol = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    vol += position[a] * (position[b + 1] * position[c + 2] - position[b + 2] * position[c + 1]) + position[a + 1] * (position[b + 2] * position[c] - position[b] * position[c + 2]) + position[a + 2] * (position[b] * position[c + 1] - position[b + 1] * position[c]);
  }

  return { id: f.id, belly: f.belly, side: f.side, along: n1, around, position, normal: vertexNormals(position, index), index, fibre, tissue, part, spans: f.spans, lines: lines ? linesOf(f, lay) : [], target: f.target, volume: Math.abs(vol) / 6, estimated: f.estimated };
}

export function vertexNormals(position: Float32Array, index: Uint32Array): Float32Array {
  const n = new Float32Array(position.length);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

/** Fascicle lines over both faces: traced through the field, leaning at each part's pennation and stopping at its septa. */
function linesOf(f: MuscleField, lay: Lay[]): Float32Array[] {
  const { nu, ns } = f, n1 = ns + 1;
  const lines: Float32Array[] = [];
  // A point on a face at (u, s), s in stations: between the paths either side.
  const surface = (u: number, s: number, sign: number): V3 => {
    let j = 0;
    while (j < nu - 2 && U[j + 1] < u) j++;
    const a = Math.min(1, Math.max(0, (u - U[j]) / (U[j + 1] - U[j]))), s0 = Math.min(ns - 1, Math.floor(s)), b = s - s0;
    const out: V3 = [0, 0, 0];
    for (const [jj, ss, w] of [[j, s0, (1 - a) * (1 - b)], [j + 1, s0, a * (1 - b)], [j, s0 + 1, (1 - a) * b], [j + 1, s0 + 1, a * b]] as const) {
      const o = (jj * n1 + ss) * 3, h = (f.half[jj * n1 + ss] + 0.0004) * sign;
      for (let c = 0; c < 3; c++) out[c] += w * (f.mid[o + c] + f.normal[o + c] * h);
    }
    return out;
  };
  const width = (s: number) => {
    const s0 = Math.round(s);
    let w = 0;
    for (let j = 1; j < nu; j++) w += Math.hypot(...([0, 1, 2].map((c) => f.mid[(j * n1 + s0) * 3 + c] - f.mid[((j - 1) * n1 + s0) * 3 + c]) as V3));
    return Math.max(w, 1e-4);
  };
  const lengthAt = (s: number) => {
    const s0 = Math.min(ns - 1, Math.floor(s)), j = nu >> 1;
    return Math.hypot(...([0, 1, 2].map((c) => f.mid[(j * n1 + s0 + 1) * 3 + c] - f.mid[(j * n1 + s0) * 3 + c]) as V3));
  };
  lay.forEach((l, k) => {
    const sp = l.span, pennate = l.septa.length > 0 || sp.pennation > 0, tan = Math.tan((sp.pennation * Math.PI) / 180);
    const share = Math.max(2, Math.round(18 * (sp.u1 - sp.u0)));
    const jMid = U.findIndex((u) => u >= (sp.u0 + sp.u1) / 2), a = f.flesh[2 * jMid] * ns, b = f.flesh[2 * jMid + 1] * ns;
    const seeds: [number, number][] = [];
    for (let i = 0; i < share; i++) seeds.push([(i + 0.5) / share, a]);
    if (pennate) for (let i = 0; i < share; i++) for (let r = 1; r < 7; r++) seeds.push([(i + 0.5) / share, a + ((b - a) * r) / 7]);
    for (const sign of [1, -1]) for (const [u0, s0] of seeds) {
      const pts: number[] = [];
      let u = u0, s = s0;
      const first = architectureAt(l, u, (s - a) / (b - a), sign * f.outer > 0).lean;
      for (let step = 0; step < ns * 3 && s <= b; step++) {
        const t = (s - a) / (b - a);
        const { lean, sinew } = architectureAt(l, u, t, sign * f.outer > 0);
        if (pennate && (lean !== first || (sinew > 0.5 && step > 0))) break;
        pts.push(...surface(sp.u0 + u * (sp.u1 - sp.u0), s, sign));
        const ds = 0.5;
        u += (lean * tan * lengthAt(s) * ds) / (width(s) * (sp.u1 - sp.u0));
        s += ds;
        if (u < 0.01 || u > 0.99) break;
      }
      if (pts.length >= 6) lines.push(new Float32Array(pts));
    }
    void k;
  });
  return lines;
}

/** The field as shapes for the muscles above it to lie on: slabs between every other path and station. */
export function obstacleOf(f: MuscleField, tag = 0): Prim[] {
  const n1 = f.ns + 1, out: Prim[] = [];
  const p = (j: number, s: number): V3 => [f.mid[(j * n1 + s) * 3], f.mid[(j * n1 + s) * 3 + 1], f.mid[(j * n1 + s) * 3 + 2]];
  const h = (j: number, s: number) => f.half[j * n1 + s];
  for (let j = 0; j + 2 < f.nu; j += 2) for (let s = 0; s + 2 <= f.ns; s += 2) {
    const a: [number, number] = [j, s], b: [number, number] = [j + 2, s], c: [number, number] = [j + 2, s + 2], d: [number, number] = [j, s + 2];
    for (const [x, y, z] of [[a, b, c], [a, c, d]]) {
      const A = p(...x), B = p(...y), C = p(...z);
      // A sliver (where the paths meet at a point) has no plane to measure from: leave it out.
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-8) continue;
      out.push({ kind: 3, a: A, b: B, c: C, t: [h(...x), h(...y), h(...z)], k: 0.002, tag });
    }
  }
  return out;
}

/** Records in building order: deepest first, so each muscle lies on the ones beneath it. */
export function buildOrder(records: readonly MuscleRecord[] = MUSCLE_LIST): MuscleRecord[] {
  const out = [...records].sort((a, b) => a.layer - b.layer);
  // A muscle named "deep to" another comes before it.
  for (let pass = 0; pass < out.length; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (const r of out[i].relations) {
      if (r.kind !== "deep-to") continue;
      const j = out.findIndex((m) => m.id === r.of);
      if (j >= 0 && j < i) { const [m] = out.splice(i, 1); out.splice(j, 0, m); moved = true; }
    }
    if (!moved) break;
  }
  return out;
}

export interface MusclesOptions extends FieldOptions {
  /** Only these records; all of them otherwise. The others are still built beneath, as what these lie on. */
  ids?: readonly string[];
  sides?: readonly (0 | 1)[];
  /** Build only `ids`, on the bones and each other: a muscle on its own, for looking at. */
  alone?: boolean;
  /** Leave the limb segments unpacked (each muscle laid over the ones before it only). */
  unpacked?: boolean;
  /**
   * Sheet builder only: called as each sheet is laid, with the records whose geometry it was laid over (its deeper
   * neighbours, deeper.ts) and the ones it lists that were not built (only with `alone`).
   */
  onLaidOver?: (id: string, side: 0 | 1, over: readonly string[], absent: readonly string[]) => void;
  /** For the gate's perturbation runs (scripts/anatomy/phase3/report.mjs): each record's fields as fieldsOf returns them. */
  perturb?: (fields: MuscleField[]) => void;
  /** Called with every field once packed and laid, before collide: the "laid" stage. */
  onLaid?: (fields: readonly MuscleField[]) => void;
  /** Passed to collide (the gate's perturbation runs vary its gap and rounds). */
  collide?: CollideOptions;
}

/**
 * One side's muscle fields on a solved skeleton, one at a time, deepest first, over `bones` (the
 * skeleton's shapes). The muscles of a limb segment are packed round its bone first (pack.ts); the
 * rest are then laid over the bones and everything before them.
 */
export function* fieldsInOrder(sk: Skeleton, bones: readonly Prim[], side: 0 | 1, opts: MusclesOptions = {}): Generator<MuscleField> {
  const ob = new Obstacles(bones);
  const base = buildOrder().filter((r) => !opts.alone || opts.ids?.includes(r.id));
  // The sheet builder lays each sheet over its deeper neighbours, so they go first (deeper.ts); the baseline's
  // order is untouched.
  const sheets = opts.builder === "sheet";
  const order = sheets && !opts.alone ? sheetOrder(base) : base;
  const packed = new Map<string, MuscleField[]>();
  if (!opts.unpacked) {
    const bare = new Obstacles(bones);
    for (const seg of segmentsOf(sk, side)) {
      const members = order.filter((r) => inSegment(r, seg));
      const fields = members.map((r) => fieldsOf(r, sk, side, bare, opts));
      if (opts.perturb) for (const fs of fields) opts.perturb(fs);
      packSegment(fields.flat(), seg, bare);
      // Star sections: the top of the thigh is packed again, over what the thigh divider left (pack.ts, hipSegmentsOf).
      if (seg.region === "thigh" && fields.some((fs) => fs.some((f) => f.star))) {
        for (const hip of hipSegmentsOf(sk, side)) packSegment(members.flatMap((r, i) => (inSegment(r, hip) ? fields[i] : [])), hip, bare);
      }
      for (const f of fields.flat()) settle(f, bare);
      members.forEach((r, i) => packed.set(r.id, fields[i]));
    }
  }
  // The packed muscles are placed already: everything else is laid over them, whatever its order.
  for (const fs of packed.values()) for (const f of fs) ob.add(obstacleOf(f));
  const all: MuscleField[] = [];
  const built = new Map<string, MuscleField[]>();
  for (const rec of order) {
    const was = packed.get(rec.id);
    let fs = was;
    if (!fs && sheets && SHEETS[rec.id]) {
      // Over the bones and its deeper neighbours' actual geometry only.
      const own = new Obstacles(bones), over: string[] = [], absent: string[] = [];
      for (const n of DEEPER[rec.id]?.deeper ?? []) {
        const nf = built.get(n.id);
        if (!nf) {
          absent.push(n.id);
          continue;
        }
        for (const f of nf) own.add(obstacleOf(f));
        over.push(n.id);
      }
      opts.onLaidOver?.(rec.id, side, over, absent);
      fs = fieldsOf(rec, sk, side, own, opts);
      opts.perturb?.(fs);
    }
    if (!fs) {
      fs = fieldsOf(rec, sk, side, ob, opts);
      opts.perturb?.(fs);
    }
    for (const f of fs) {
      if (!was) ob.add(obstacleOf(f));
      all.push(f);
    }
    built.set(rec.id, fs);
  }
  // Then what still meets is pushed apart (§4.5: joint zones and the ends of the packed segments).
  opts.onLaid?.(all);
  if (!opts.unpacked) collide(all, bones, { bones: ob.bonesOnly(), ...opts.collide });
  for (const f of all) if (opts.alone || !opts.ids || opts.ids.includes(f.id)) yield f;
}

/** Every muscle's mesh on a solved skeleton. */
export function musclesOf(sk: Skeleton, bones: readonly Prim[], opts: MusclesOptions = {}): MuscleMesh[] {
  const out: MuscleMesh[] = [];
  for (const side of opts.sides ?? ([0, 1] as const)) for (const f of fieldsInOrder(sk, bones, side, opts)) out.push(meshOf(f));
  return out;
}
