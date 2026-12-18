import type { Skeleton } from "../../rig.js";
import type { Muscle, V3 } from "../../types.js";
import { add, cross, dist, dot, len, mix, mul, norm, sub } from "../../vec.js";
import { ESTIMATED_THICKNESS, SPECIFIC_TENSION, STATURE } from "../reference/muscles/volume.js";
import type { Architecture, ArchitectureNumbers, Attachment, MusclePart, MuscleRecord } from "../reference/muscles/types.js";
import { attachmentPoints } from "./attachments.js";
import type { Obstacles } from "./obstacles.js";
import { invertedSections } from "../validate/folds.js";
import { meshOf } from "./mesh.js";
import { sectionField } from "./sections.js";
import { settleStar, starSections } from "./star.js";
import { SHEETS, sheetField } from "./sheet.js";

// From a muscle record to its fascicle field (DESIGN.md §4.1): the surface the
// muscle's fibres lie about, how thick the muscle is over it, and which way
// the fibres run. Everything is placed on a solved skeleton, so the same
// record gives the muscle on every body and in every pose.
//
// A muscle is a sheet of paths. `u` runs across it (13 paths), `s` along it
// from origin (0) to insertion (1). The paths are pulled taut over the bones
// and the muscles beneath (wrapping), and the thickness about them is set so
// the volume is the record's. A cord-like muscle is the same thing with its
// paths close together: its width is then made from its cross-section.

/** Paths across a muscle: a contour of 2·(ACROSS − 1) points around them. */
export const ACROSS = 13;
/** Stations along a muscle, high tier. */
export const ALONG = 18;
/** The contour is a superellipse: fuller than an ellipse at the edges, so a muscle isn't a lens. */
const SUPER = 2.6;
const PHI = Array.from({ length: ACROSS }, (_, j) => (Math.PI * j) / (ACROSS - 1));
/** Where each path lies across the muscle, 0 to 1 (closer together at the edges). */
export const U: readonly number[] = PHI.map((p) => 0.5 - 0.5 * Math.sign(Math.cos(p)) * Math.abs(Math.cos(p)) ** (2 / SUPER));
/** The contour's height at each path, as a fraction of the half thickness at the middle. */
export const V: readonly number[] = PHI.map((p, j) => (j === 0 || j === ACROSS - 1 ? 0 : Math.abs(Math.sin(p)) ** (2 / SUPER)));
/** Area of the contour for width 1 and half thickness 1. */
export const CONTOUR_AREA = (() => {
  let a = 0;
  for (let j = 0; j < ACROSS - 1; j++) a += (U[j + 1] - U[j]) * (V[j] + V[j + 1]);
  return a;
})();
/** The fascial gap kept between a muscle and what it lies on. */
export const GAP = 0.0006;

export interface Span {
  part: string;
  arch: Architecture;
  group?: Muscle;
  /** The part's share of the muscle's width. */
  u0: number;
  u1: number;
  /** Pennation the fibres are drawn at, degrees: the record's where it has one, else the architecture's usual. */
  pennation: number;
  /** Whether each end is tendon or aponeurosis rather than flesh. */
  tendinous: [boolean, boolean];
}

export interface MuscleField {
  id: string;
  /** One mesh per belly: a record whose parts are separate bellies gives several fields, `belly` naming the part. */
  belly: string;
  side: 0 | 1;
  nu: number;
  ns: number;
  /** The mid-surface: nu × (ns + 1) points, path by path. */
  mid: Float64Array;
  /**
   * Unit normals of the mid-surface, along × across: the same way round on every body, so the mesh is always
   * wound the same way and keeps one triangle list (§4.3). Which face is superficial is `outer`.
   */
  normal: Float64Array;
  /** The superficial face: +1 the one the normals point to, -1 the other. */
  outer: 1 | -1;
  /** Half thickness at each point. */
  half: Float64Array;
  /** Per path: where the flesh starts and ends along it (0–1). */
  flesh: Float64Array;
  spans: Span[];
  /** The volume asked for and whether it is an estimate (no architecture numbers in the record). */
  target: number;
  estimated: boolean;
  /** The volume the field encloses. */
  volume: number;
  /**
   * The attachments' own points the field is held to (Phase 2 points, exactly): an end edge goes through
   * them (`deep` false: the mid-surface is there), and the deep face lies on the rest of an area or a line
   * along the muscle (`deep` true). Later passes (packing, collision, settling) leave these nodes where they
   * are and move their neighbours less the nearer they are (`hold`).
   */
  pins: Pin[];
  /** Per node (nu × (ns + 1)): 1 at a pin, falling to 0 a few nodes away; how little later passes may move it. */
  hold: Float64Array;
  /**
   * The builder's rule for the end rows' normals, where it has one (Phase 3, experimental: the sheet builder's
   * "inner": each end row takes the normal of the station next to it, as one-sided differences along an irregular
   * attachment line turn 35–75° and cross the faces). Settling in fieldsOf keeps it when it sets normals again
   * (GATE.md §0.69); collide does not (its behaviour is unchanged until it is reviewed). Absent: no rule.
   */
  endNormals?: "inner";
  /** Star field (star.ts, opt-in): settling changes only the radii along the rings' own rays. */
  star?: true;
  /** Star field: the volume its build brought it to, which collision holds (star.ts). */
  starGoal?: number;
}

export interface Pin {
  /** Node: path j, station s at j·(ns + 1) + s. */
  node: number;
  p: V3;
  deep: boolean;
}

export type Curve = V3[];

export const curveLength = (c: Curve) => c.reduce((s, p, i) => (i ? s + dist(c[i - 1], p) : 0), 0);

/** A point at fraction `t` of a polyline's length. */
export function at(c: Curve, t: number): V3 {
  if (c.length === 1) return c[0];
  const L = curveLength(c);
  if (L < 1e-9) return c[0];
  let d = Math.min(1, Math.max(0, t)) * L;
  for (let i = 1; i < c.length; i++) {
    const l = dist(c[i - 1], c[i]);
    if (d <= l || i === c.length - 1) return mix(c[i - 1], c[i], l < 1e-12 ? 0 : d / l);
    d -= l;
  }
  return c[c.length - 1];
}

/** Curves joined end to end, each turned to follow on from the one before. */
function chain(curves: Curve[]): Curve {
  if (curves.length === 0) throw new Error("no attachment to build from");
  const out: Curve = [];
  curves.forEach((c, i) => {
    let cur = c;
    if (out.length === 0) {
      const next = curves[i + 1];
      if (next && c.length > 1) {
        const near = (p: V3) => Math.min(...next.map((q) => dist(p, q)));
        if (near(c[0]) < near(c[c.length - 1])) cur = [...c].reverse();
      }
    } else {
      const last = out[out.length - 1];
      if (dist(last, c[c.length - 1]) < dist(last, c[0])) cur = [...c].reverse();
    }
    out.push(...cur);
  });
  return out;
}

/** An area's edge away from where the muscle goes: the fibres start there and cover the rest of the area on their way. */
function backEdge(outline: V3[], toward: V3): Curve {
  const c = mul(outline.reduce(add, [0, 0, 0] as V3), 1 / outline.length);
  const d = norm(sub(toward, c));
  const far = outline.map((p) => ({ p, a: dot(sub(p, c), d) })).sort((x, y) => x.a - y.a);
  const keep = far.filter((f) => f.a <= 0);
  const pts = (keep.length >= 2 ? keep : far.slice(0, 2)).map((f) => f.p);
  // In order across: along the line between the two farthest apart.
  let axis: V3 = [1, 0, 0], best = -1;
  for (const p of pts) for (const q of pts) if (dist(p, q) > best) { best = dist(p, q); axis = sub(q, p); }
  return [...pts].sort((p, q) => dot(p, axis) - dot(q, axis));
}

/**
 * A line runs along the muscle rather than across it (down a shaft: the vasti, brachialis, the triceps' heads;
 * up the spine: the erector's insertions) when it lies within this angle of the way to the muscle's other end
 * and is longer than a quarter of the way there. Such a line is not the muscle's width: the belly starts at its
 * far end and lies on the rest of it. A line across (the trapezius's, the pectoralis's) is the edge the fibres
 * leave from. Measured on the Phase 2 points (Phase 3 investigation): shaft lines run 2–15° from the muscle's
 * way, the fan muscles' lines 19° and more.
 */
const ALONG_DEG = 15;

/** An end of a part: the edge the fibres leave from, through the attachments' own points, and the points its deep face lies on. */
interface End { curve: Curve; cover: V3[] }

/** Where an end's attachments are on the body: exactly the Phase 2 points (attachmentPoints), never moved. */
function endOf(atts: Attachment[], sk: Skeleton, side: 0 | 1, toward: V3): End {
  const main = atts.some((a) => !a.slip) ? atts.filter((a) => !a.slip) : atts;
  const cover: V3[] = [], curves: Curve[] = [];
  for (const a of atts) {
    const pts = attachmentPoints(a, sk, side);
    // A slip joins the muscle's surface, not its end: the deep face lies on it.
    if (!main.includes(a)) { cover.push(...pts); continue; }
    if (a.kind === "area") {
      const back = backEdge(pts, toward);
      curves.push(back);
      cover.push(...pts.filter((p) => !back.includes(p)));
      continue;
    }
    if (a.kind === "line" && pts.length > 1) {
      const far = dist(pts[0], toward) > dist(pts[pts.length - 1], toward) ? pts[0] : pts[pts.length - 1], near = far === pts[0] ? pts[pts.length - 1] : pts[0];
      const chord = sub(near, far), go = sub(toward, far);
      if (len(chord) > 0.25 * len(go) && dot(norm(chord), norm(go)) > Math.cos((ALONG_DEG * Math.PI) / 180)) {
        curves.push([far]);
        cover.push(...pts.filter((p) => p !== far));
        continue;
      }
    }
    curves.push(pts);
  }
  return { curve: chain(curves), cover };
}

const centroid = (atts: Attachment[], sk: Skeleton, side: 0 | 1): V3 => {
  const main = atts.some((a) => !a.slip) ? atts.filter((a) => !a.slip) : atts;
  const pts = main.flatMap((a) => attachmentPoints(a, sk, side));
  return mul(pts.reduce(add, [0, 0, 0] as V3), 1 / pts.length);
};

const USUAL_PENNATION: Record<Architecture["type"], number> = { fusiform: 0, strap: 0, flat: 0, convergent: 0, unipennate: 15, bipennate: 15, multipennate: 25 };

export interface Ends { part: MusclePart; o: Curve; i: Curve; cover: V3[] }

/** A part's two ends, the insertion turned so the fibres run untwisted, or twisted where the record says so. */
function endsOf(part: MusclePart, sk: Skeleton, side: 0 | 1): Ends {
  const oE = endOf(part.origin, sk, side, centroid(part.insertion, sk, side));
  const iE = endOf(part.insertion, sk, side, centroid(part.origin, sk, side));
  const o = oE.curve;
  let i = iE.curve;
  const straight = dist(o[0], i[0]) ** 2 + dist(o[o.length - 1], i[i.length - 1]) ** 2;
  const crossed = dist(o[0], i[i.length - 1]) ** 2 + dist(o[o.length - 1], i[0]) ** 2;
  const twisted = part.arch.type === "convergent" && (part.arch.twist?.deg ?? 0) >= 90;
  if (crossed < straight !== twisted) i = [...i].reverse();
  return { part, o, i, cover: [...oE.cover, ...iE.cover] };
}

/**
 * Where along an end curve each of a part's paths ends (fractions of its length, `ts` in order), moved so each
 * corner of the curve (each attachment point on it) is the end of a path: the end edge then goes through the
 * attachment's own points, not across the chords between them. Paths between corners keep their spacing.
 * Returns the fractions and the corners left without a path (more corners than paths), to be covered instead.
 */
function onCorners(c: Curve, ts: number[]): { t: number[]; hit: { q: number; p: V3 }[]; missed: V3[] } {
  const L = curveLength(c);
  if (c.length < 2 || L < 1e-6) {
    // One point: every path ends there; the middle one is held to it.
    let q = 0;
    ts.forEach((t, k) => { if (Math.abs(t - 0.5) < Math.abs(ts[q] - 0.5)) q = k; });
    return { t: ts, hit: [{ q, p: c[0] }], missed: [] };
  }
  // The corners, by fraction of length; a corner within a millimetre of the last is the same place.
  const corners: { f: number; p: V3 }[] = [];
  let run = 0;
  c.forEach((p, k) => {
    if (k) run += dist(c[k - 1], p);
    if (!corners.length || dist(corners[corners.length - 1].p, p) > 0.001) corners.push({ f: run / L, p });
  });
  const n = ts.length, m = Math.min(corners.length, n);
  // Corners kept: all of them, or as many as there are paths (the ends first, then the sharpest… simply spread).
  const use = corners.length <= n ? corners : n === 1 ? [corners[corners.length >> 1]] : Array.from({ length: n }, (_, k) => corners[Math.round((k * (corners.length - 1)) / (n - 1))]);
  const missed = corners.filter((x) => !use.includes(x)).map((x) => x.p);
  // Least total move, paths in order: dynamic programming over (corner, path).
  const cost = Array.from({ length: m }, () => new Float64Array(n).fill(Infinity)), from = Array.from({ length: m }, () => new Int32Array(n).fill(-1));
  for (let j = 0; j < n; j++) cost[0][j] = Math.abs(ts[j] - use[0].f);
  for (let k = 1; k < m; k++) for (let j = k; j < n; j++) {
    let best = Infinity, arg = -1;
    for (let q = k - 1; q < j; q++) if (cost[k - 1][q] < best) { best = cost[k - 1][q]; arg = q; }
    cost[k][j] = best + Math.abs(ts[j] - use[k].f);
    from[k][j] = arg;
  }
  let j = 0;
  for (let q = 1; q < n; q++) if (cost[m - 1][q] < cost[m - 1][j]) j = q;
  const at = new Int32Array(m);
  for (let k = m - 1; k >= 0; k--) { at[k] = j; j = from[k][j]; }
  const t = [...ts];
  for (let k = 0; k < m; k++) t[at[k]] = use[k].f;
  // The paths between: spread as they were between the corners either side.
  for (let q = 0; q < n; q++) {
    if ([...at].includes(q)) continue;
    const before = [...at].filter((a) => a < q).pop(), after = [...at].find((a) => a > q);
    if (before !== undefined && after !== undefined) t[q] = t[before] + ((ts[q] - ts[before]) / (ts[after] - ts[before] || 1)) * (t[after] - t[before]);
    else if (after !== undefined) t[q] = ts[after] > 0 ? (ts[q] / ts[after]) * t[after] : t[after];
    else if (before !== undefined) t[q] = ts[before] < 1 ? t[before] + ((ts[q] - ts[before]) / (1 - ts[before])) * (1 - t[before]) : t[before];
  }
  return { t, hit: use.slice(0, m).map((x, k) => ({ q: at[k], p: x.p })), missed };
}

/**
 * The volume a part's (or a record's `whole`) numbers give, in m³, the stature that volume belongs to, and whether
 * it is an estimate (a volume any of whose citations is "estimated"). Null when the numbers give no volume.
 */
export function referenceVolume(recordId: string, part: ArchitectureNumbers): { v: number; estimated: boolean; stature: number } | null {
  const statureOf = (src: string | undefined) => {
    const s = src && STATURE[src];
    if (!s) throw new Error(`${recordId}: no stature registered for the volumes of source "${src}" (volume.ts STATURE)`);
    return s.v;
  };
  if (part.volume) {
    const m3 = part.volume.unit === "cm3" ? 1e-6 : part.volume.unit === "m3" ? 1 : NaN;
    if (Number.isNaN(m3)) throw new Error(`${recordId}: volume in ${part.volume.unit}`);
    return { v: part.volume.v * m3, estimated: part.volume.cite.some((c) => c.basis === "estimated"), stature: statureOf(part.volume.cite[0]?.src) };
  }
  if (part.maxForce && part.fibreLength) {
    const src = part.maxForce.cite[0]?.src, sigma = SPECIFIC_TENSION[src];
    if (sigma) return { v: (part.maxForce.v / sigma.v) * part.fibreLength.v, estimated: false, stature: statureOf(src) };
  }
  return null;
}

/**
 * The volume a field (a group of a record's parts) should reach on this body, and whether it is estimated.
 * Every part with its own volume: their sum. Otherwise, with a volume for the whole record: all of it when the group
 * is the whole record; for a group of a record of separate bellies, a share of it by each part's attachment edges
 * (origin, and half the insertion) times its length, an estimate (adductor magnus). Otherwise null.
 */
export function groupVolume(rec: MuscleRecord, parts: MusclePart[], sk: Skeleton, side: 0 | 1, height: number): { v: number; estimated: boolean } | null {
  const at = (r: { v: number; stature: number }) => r.v * (height / r.stature) ** 3;
  const known = parts.map((p) => referenceVolume(rec.id, p));
  if (known.every((k) => k)) return { v: known.reduce((a, k) => a + at(k!), 0), estimated: known.some((k) => k!.estimated) };
  if (known.some((k) => k) || !rec.whole) return null;
  const whole = referenceVolume(rec.id, rec.whole);
  if (!whole) return null;
  if (parts.length === rec.parts.length) return { v: at(whole), estimated: whole.estimated };
  const poly = (ps: V3[]) => ps.slice(1).reduce((a, p, k) => a + dist(p, ps[k]), 0);
  const mean = (ps: V3[]) => ps.reduce((a, p) => add(a, mul(p, 1 / ps.length)), [0, 0, 0] as V3);
  const size = (p: MusclePart) => {
    const e = endsOf(p, sk, side);
    return (poly(e.o) + 0.5 * poly(e.i) + 0.01) * dist(mean(e.o), mean(e.i));
  };
  const all = rec.parts.map(size), mine = rec.parts.reduce((a, p, k) => a + (parts.includes(p) ? all[k] : 0), 0);
  return { v: at(whole) * (mine / all.reduce((a, b) => a + b, 0)), estimated: true };
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How the belly's size runs along the muscle, 0 at its ends, 1 at its fullest. */
export function bellyProfile(arch: Architecture, t: number): number {
  if (t <= 0 || t >= 1) return 0;
  switch (arch.type) {
    case "fusiform": {
      const g = Math.log(0.5) / Math.log(arch.peakAt ?? 0.45);
      return Math.sin(Math.PI * t ** g) ** 1.1;
    }
    case "strap": return smooth(0, 0.1, t) * smooth(0, 0.1, 1 - t);
    case "flat": return smooth(0, 0.12, t) * smooth(0, 0.12, 1 - t);
    case "convergent": return smooth(0, 0.22, t) * smooth(0, 0.16, 1 - t);
    default: return smooth(0, 0.3, t) * smooth(0, 0.28, 1 - t);
  }
}

/** How far thickness follows width: 1 keeps the cross-section's area as the muscle narrows, 0 keeps its thickness. */
export const NARROWING: Record<Architecture["type"], number> = { fusiform: 1, strap: 1, flat: 0, convergent: 0.55, unipennate: 0.35, bipennate: 0.5, multipennate: 0.3 };
/** Least width over thickness of a belly. */
export const ASPECT: Record<Architecture["type"], number> = { fusiform: 1.35, strap: 3.2, flat: 4, convergent: 1.8, unipennate: 1.7, bipennate: 1.5, multipennate: 1.8 };

export interface FieldOptions {
  ns?: number;
  /** Volume scale on top of the body's size: muscularity, later (Phase 5). */
  volume?: number;
  /** Which section construction builds the field: the existing one (default) or the architecture-specific sections (seventh pass, scratch). */
  builder?: "baseline" | "sections" | "sheet";
  /** Star-shaped sections (star.ts, scratch prototype): each belly's raw field regularised so no section can fold. Default off. */
  sections?: "star";
  /** Called with a copy of each field as built, before anything (settling included) moves it: the raw stage. */
  onRaw?: (f: MuscleField) => void;
}

/** A deep copy of a field. */
export function cloneField(f: MuscleField): MuscleField {
  return { ...f, mid: new Float64Array(f.mid), normal: new Float64Array(f.normal), half: new Float64Array(f.half), flesh: new Float64Array(f.flesh), hold: new Float64Array(f.hold), pins: f.pins.map((p) => ({ ...p, p: [...p.p] as V3 })), spans: f.spans.map((x) => ({ ...x })) };
}

/**
 * The fields of one muscle on one side. A record whose parts form one belly (`continuous`) gives
 * one field with the parts side by side across it; otherwise each part is its own belly.
 */
export function fieldsOf(rec: MuscleRecord, sk: Skeleton, side: 0 | 1, obstacles: Obstacles, opts: FieldOptions = {}): MuscleField[] {
  const groups = rec.continuous ? [rec.parts] : rec.parts.map((p) => [p]);
  return groups.map((parts) => fieldOf(rec, parts, sk, side, obstacles, opts));
}

function fieldOf(rec: MuscleRecord, parts: MusclePart[], sk: Skeleton, side: 0 | 1, obstacles: Obstacles, opts: FieldOptions): MuscleField {
  const nu = ACROSS, ns = opts.ns ?? ALONG, n1 = ns + 1;
  const ends = parts.map((p) => endsOf(p, sk, side));
  // Parts of one belly follow on across it: turn each part's origin to start where the last one ended.
  for (let k = 1; k < ends.length; k++) {
    const last = ends[k - 1].o[ends[k - 1].o.length - 1], e = ends[k];
    if (dist(last, e.o[e.o.length - 1]) < dist(last, e.o[0])) { e.o.reverse(); e.i.reverse(); }
  }
  if (ends.length > 1) {
    const a = ends[0], b = ends[1];
    const near = (p: V3) => Math.min(...b.o.map((q) => dist(p, q)));
    if (a.o.length > 1 && near(a.o[0]) < near(a.o[a.o.length - 1])) { a.o.reverse(); a.i.reverse(); }
  }
  // Each part's share of the width: by the length of its origin, none under 15%.
  const lens = ends.map((e) => curveLength(e.o) + curveLength(e.i) * 0.5);
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const share = lens.map((l) => Math.max(l / total, ends.length > 1 ? 0.15 : 1));
  const sum = share.reduce((a, b) => a + b, 0);
  const spans: Span[] = [];
  let u0 = 0;
  ends.forEach((e, k) => {
    const u1 = k === ends.length - 1 ? 1 : u0 + share[k] / sum;
    const tend = (a: Attachment[]) => a.every((x) => x.tissue !== "fleshy");
    spans.push({ part: e.part.id, arch: e.part.arch, ...(e.part.group ? { group: e.part.group } : {}), u0, u1, pennation: e.part.pennation?.v || USUAL_PENNATION[e.part.arch.type], tendinous: [tend(e.part.origin), tend(e.part.insertion)] });
    u0 = u1;
  });
  const spanAt = (u: number) => spans.findIndex((s2, k) => u <= s2.u1 || k === spans.length - 1);
  const arch = spans[Math.floor(spans.length / 2)].arch;

  // ---- the paths, straight to begin with
  const core = new Float64Array(nu * n1 * 3);
  const P = (a: Float64Array, j: number, k: number): V3 => [a[(j * n1 + k) * 3], a[(j * n1 + k) * 3 + 1], a[(j * n1 + k) * 3 + 2]];
  const put = (a: Float64Array, j: number, k: number, p: V3) => { a[(j * n1 + k) * 3] = p[0]; a[(j * n1 + k) * 3 + 1] = p[1]; a[(j * n1 + k) * 3 + 2] = p[2]; };
  // Each end through its attachments' own points: the path nearest each point ends on it, held there.
  const pins: Pin[] = [], cover: V3[] = ends.flatMap((e) => e.cover);
  const tO = new Float64Array(nu), tI = new Float64Array(nu);
  spans.forEach((sp, k) => {
    const js = Array.from({ length: nu }, (_, j) => j).filter((j) => spanAt(U[j]) === k);
    if (!js.length) { cover.push(...ends[k].o, ...ends[k].i); return; }
    const ts = js.map((j) => (U[j] - sp.u0) / (sp.u1 - sp.u0 || 1));
    for (const [curve, t, s] of [[ends[k].o, tO, 0], [ends[k].i, tI, ns]] as const) {
      const r = onCorners(curve, ts);
      js.forEach((j, q) => { t[j] = r.t[q]; });
      for (const h of r.hit) pins.push({ node: js[h.q] * n1 + s, p: h.p, deep: false });
      cover.push(...r.missed);
    }
  });
  for (let j = 0; j < nu; j++) {
    const k = spanAt(U[j]);
    const o = at(ends[k].o, tO[j]), i = at(ends[k].i, tI[j]);
    for (let s = 0; s < n1; s++) put(core, j, s, mix(o, i, s / ns));
  }
  for (const pin of pins) put(core, Math.floor(pin.node / n1), pin.node % n1, pin.p);
  let held: Held | null = null;

  // ---- where the flesh is along each path
  const flesh = new Float64Array(nu * 2);
  const pathLen = (a: Float64Array, j: number) => { let l = 0; for (let s = 1; s < n1; s++) l += dist(P(a, j, s - 1), P(a, j, s)); return l; };
  for (let j = 0; j < nu; j++) {
    const k = spanAt(U[j]), part = ends[k].part, L = pathLen(core, j) || 1;
    const frac = (t: { length?: { v: number }; shape: string } | undefined, tendinous: boolean, usual: number) => (t?.length ? Math.min(0.45, t.length.v / L) : tendinous ? usual : 0.02);
    flesh[2 * j] = frac(part.tendon?.proximal, spans[k].tendinous[0], part.origin.some((a) => a.kind === "point") ? 0.1 : 0.06);
    flesh[2 * j + 1] = 1 - frac(part.tendon?.distal, spans[k].tendinous[1], part.insertion.some((a) => a.kind !== "point") ? 0.1 : 0.16);
  }
  const fleshMid: [number, number] = [0, 0];
  for (let j = 0; j < nu; j++) { fleshMid[0] += flesh[2 * j] / nu; fleshMid[1] += flesh[2 * j + 1] / nu; }

  // ---- the volume to reach
  let target = 0, estimated = false;
  const sized = groupVolume(rec, parts, sk, side, sk.body.height);
  if (sized) { target = sized.v * (opts.volume ?? 1); estimated = sized.estimated; }
  else estimated = true;

  const mid = new Float64Array(core.length), normal = new Float64Array(core.length), half = new Float64Array(nu * n1);
  const H = new Float64Array(n1).fill(0.004), widen = new Float64Array(n1);
  let outer: 1 | -1 = 1;
  const q = NARROWING[arch.type];
  const pointEnd = [parts.every((p) => p.origin.every((a) => a.kind === "point")), parts.every((p) => p.insertion.every((a) => a.kind === "point"))];
  if (opts.builder === "sheet" && SHEETS[rec.id]) {
    const f = sheetField({ rec, parts, sk, side, ob: obstacles, opts, nu, ns, ends, spans, spanAt, arch, pins, cover, tO, tI, flesh, fleshMid, target, estimated, pointEnd }, SHEETS[rec.id]);
    if (starOn(opts, rec.id)) starSections(f, obstacles);
    opts.onRaw?.(cloneField(f));
    settle(f, obstacles, undefined, f.endNormals === "inner");
    return f;
  }
  if (opts.builder === "sections") {
    const f = sectionField({ rec, parts, sk, side, ob: obstacles, opts, nu, ns, ends, spans, spanAt, arch, pins, cover, tO, tI, flesh, fleshMid, target, estimated, pointEnd });
    if (starOn(opts, rec.id)) starSections(f, obstacles);
    opts.onRaw?.(cloneField(f));
    settle(f, obstacles);
    return f;
  }
  let k0 = 0.008, volume = 0;

  for (let round = 0; round < 4; round++) {
    // 1. Pull the paths taut over what lies beneath, each kept its own half thickness clear.
    wrap(core, nu, n1, obstacles, (j, s) => H[s] * V[j] + GAP, round === 0 ? 70 : 35, pins);
    if (round === 0) {
      // The rest of each area, and a line along the muscle: the deep face lies on it, at the node nearest.
      const taken = new Set(pins.map((x) => x.node));
      for (const p of cover) {
        let best = -1, bd = Infinity;
        for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) {
          const d = dist(P(core, j, s), p);
          if (d < bd && !taken.has(j * n1 + s)) { bd = d; best = j * n1 + s; }
        }
        if (best < 0) continue;
        taken.add(best);
        pins.push({ node: best, p, deep: true });
        put(core, Math.floor(best / n1), best % n1, p);
      }
      held = heldBy(pins, nu, n1);
    }

    // 2. The muscle's line, and its width at each station.
    const centre: V3[] = [], T: V3[] = [], across: V3[] = [], wGeo: number[] = [];
    for (let s = 0; s < n1; s++) {
      let c: V3 = [0, 0, 0];
      for (let j = 0; j < nu; j++) c = add(c, P(core, j, s));
      centre.push(mul(c, 1 / nu));
      let w = 0;
      for (let j = 1; j < nu; j++) w += dist(P(core, j - 1, s), P(core, j, s));
      wGeo.push(w);
    }
    for (let s = 0; s < n1; s++) T.push(norm(sub(centre[Math.min(ns, s + 1)], centre[Math.max(0, s - 1)])));
    // Across: along the paths' own spread where they have one, else square to the muscle's line and to "outwards".
    const widest = wGeo.indexOf(Math.max(...wGeo));
    let prev: V3 | null = null;
    const ax: V3[] = [];
    for (let s = 0; s < n1; s++) {
      const chord = sub(P(core, nu - 1, s), P(core, 0, s));
      let out = obstacles.away(centre[s]);
      if (len(out) < 0.5) out = prev ? cross(T[s], prev) : Math.abs(T[s][1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
      let side2 = norm(cross(T[s], out));
      if (prev && dot(side2, prev) < 0) side2 = mul(side2, -1);
      prev = side2;
      ax.push(side2);
      across.push(chord);
    }
    const sign = dot(ax[widest], across[widest]) < 0 ? -1 : 1;
    for (let s = 0; s < n1; s++) {
      const chord = across[s], made = mul(ax[s], sign), wt = Math.min(1, len(chord) / 0.01);
      const dir = add(mul(len(chord) > 1e-9 ? norm(chord) : made, wt), mul(made, 1 - wt));
      across[s] = norm(sub(dir, mul(T[s], dot(dir, T[s]))));
    }

    // 3. Thickness along the muscle, from the belly's profile and how the width changes.
    const L = curveLength(centre) || 1;
    const wRef = Math.max(0.005, ...wGeo.map((w, s) => (bellyProfile(arch, (s / ns - fleshMid[0]) / (fleshMid[1] - fleshMid[0])) > 0.5 ? w : 0)));
    if (round === 0 && !target) {
      // No numbers: a usual thickness for this muscle over its area, or a spindle for a cord.
      const tMean = ESTIMATED_THICKNESS[rec.id]?.v ?? ESTIMATED_THICKNESS[`*${arch.type}`].v;
      const area = wGeo.reduce((a, w) => a + w, 0) / n1 * L * (fleshMid[1] - fleshMid[0]);
      target = Math.max(area * tMean * 0.8, L * (0.075 * L) ** 2 * 0.5) * (opts.volume ?? 1);
    }
    const tendonArea = Math.max(5e-6, (0.03 * target) / L);
    const build = (kk: number) => {
      for (let s = 0; s < n1; s++) {
        const t = (s / ns - fleshMid[0]) / (fleshMid[1] - fleshMid[0]);
        const b = bellyProfile(arch, t);
        const body = kk * b * (wRef / Math.max(wGeo[s], 0.006)) ** q;
        // Tendon: a band of the tendon's area where the end is a point, a thin sheet where it is a line.
        const end = s / ns < 0.5 ? 0 : 1;
        const band = pointEnd[end] ? 3 : 6;
        const wT = Math.max(wGeo[s], Math.sqrt((band * tendonArea) / CONTOUR_AREA));
        const tendon = Math.max(0.0007, tendonArea / (CONTOUR_AREA * wT * 2));
        const h = Math.max(body, tendon);
        const aspect = ASPECT[arch.type] * b + band * (1 - b);
        H[s] = h;
        widen[s] = Math.max(0, (body > tendon ? aspect * 2 * h : wT) - wGeo[s]);
      }
      for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
        let p = add(P(core, j, s), mul(across[s], (U[j] - 0.5) * widen[s]));
        // Width that was made up lies on what is beneath it, as the paths do: round a shaft, not out into the air.
        const made = widen[s] / (widen[s] + wGeo[s] + 1e-9), ramp = Math.min(1, Math.min(s, ns - s) / 2);
        if (made > 0.05 && ramp > 0) {
          const want = H[s] * V[j] + GAP;
          for (let rep = 0; rep < 3; rep++) {
            const d = obstacles.dist(p[0], p[1], p[2]);
            if (d >= obstacles.reach * 0.98) break;
            p = add(p, mul(obstacles.away(p), (want - d) * made * ramp));
          }
        }
        put(mid, j, s, p);
        half[j * n1 + s] = H[s] * V[j];
      }
      outer = normals(mid, normal, nu, n1, obstacles);
      // Back onto the attachments' points, the neighbours carried smoothly with them.
      for (let pass = 0; pass < 2; pass++) { hold(mid, normal, half, outer, pins, held!, nu, n1); normalsAgain(mid, normal, nu, n1); }
      return volumeOf(mid, normal, half, nu, n1);
    };
    // Volume grows as thickness to some power between 1 (a sheet) and 2 (a spindle, as wide as it is
    // thick): the power is read from the last two tries.
    let power = 1.5, kLast = 0, vLast = 0;
    for (let it = 0; it < 10; it++) {
      volume = build(k0);
      if (Math.abs(volume / target - 1) < 0.004) break;
      if (kLast > 0 && Math.abs(Math.log(k0 / kLast)) > 1e-4 && volume > 0 && vLast > 0) power = Math.min(2.5, Math.max(0.6, Math.log(volume / vLast) / Math.log(k0 / kLast)));
      kLast = k0;
      vLast = volume;
      k0 *= Math.min(3, Math.max(0.33, (target / Math.max(volume, 1e-9)) ** (1 / power)));
    }
  }

  const f: MuscleField = { id: rec.id, belly: parts.length > 1 ? rec.id : parts[0].id, side, nu, ns, mid, normal, outer, half, flesh, spans, target, estimated, volume, pins, hold: held!.reach };
  if (starOn(opts, rec.id)) starSections(f, obstacles);
  opts.onRaw?.(cloneField(f));
  settle(f, obstacles);
  return f;
}

// Authored (the user's ruling of 2026-12-18): the four broad sheet muscles stay on today's sections with the star switch on; sa26 found the star build roughly doubles back overlap at raw and these sheets end at 2-9 mm with the switch off.
// The deltoid joins them (sa35, authored): its star sections overlap triceps and infraspinatus by 2-7 mm where today's sections leave under 1 mm (sa32).
const SHEET_MUSCLES: ReadonlySet<string> = new Set(["trapezius", "latissimus-dorsi", "rhomboids", "serratus-anterior", "deltoid"]);

// Authored (the user's ruling of 2026-12-18, sa32 diagnosis, sa33): the muscles that cross the hip joint keep today's sections with the star switch on; their star sections at t<0.1, 30-70 mm from the hip, raised the rest-group overlap by about 10 mm each. The ids are muscle record ids (a record is built as one field, so iliopsoas takes psoas and iliacus together and short-rotators takes the gemelli, obturator internus and quadratus femoris together).
const HIP_MUSCLES: ReadonlySet<string> = new Set(["iliopsoas", "short-rotators", "piriformis", "gluteus-minimus"]);

/** Whether the muscle's field is built with star sections: the switch is on and the muscle is not one of SHEET_MUSCLES or HIP_MUSCLES. */
function starOn(opts: FieldOptions, id: string): boolean { return opts.sections === "star" && !SHEET_MUSCLES.has(id) && !HIP_MUSCLES.has(id); }

/**
 * Moves the muscle out of what lies beneath wherever either face went into it (DESIGN §4.5): the wrap
 * keeps the mid-surface clear, but not the faces at the ends, where it lets go to reach the bone, nor
 * where a muscle was placed by packing rather than wrapping. Each point moves along the way out by the
 * depth of its deeper face, so the muscle keeps its shape and thickness; then its volume is measured again.
 */
/** How far short of a bone's surface settling keeps each face, m (settle's default margin). */
export const SETTLE_MARGIN = 0.0003;
export function settle(f: MuscleField, ob: Obstacles, margin = SETTLE_MARGIN, keepEnds = false): void {
  // Settling moves each node out of the bone by its own depth, so where a muscle wraps a bone its neighbouring nodes can be
  // pushed unequally and a cross-section turned inside out (validate/folds.ts). Such a push is taken only in part: the
  // largest share of it (a half, a quarter, none) that adds no inverted section.
  if (f.star) { settleStar(f, ob, margin, () => { const n1 = f.ns + 1; for (let j = 0; j < f.nu; j++) for (const s of [0, f.ns]) flushEnd(f, ob, j * n1 + s, margin); remeasure(f); }, () => invertedSections(meshOf(f, false)).length); return; }
  const was = { mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) };
  const inverted = invertedSections(meshOf(f, false)).length;
  settleAll(f, ob, margin, keepEnds);
  if (invertedSections(meshOf(f, false)).length <= inverted) return;
  const full = { mid: Float64Array.from(f.mid), half: Float64Array.from(f.half) };
  for (const share of [0.75, 0.5, 0.25, 0]) {
    for (let i = 0; i < f.mid.length; i++) f.mid[i] = was.mid[i] + (full.mid[i] - was.mid[i]) * share;
    for (let i = 0; i < f.half.length; i++) f.half[i] = was.half[i] + (full.half[i] - was.half[i]) * share;
    f.normal.set(was.normal);
    repin(f, keepEnds);
    remeasure(f);
    if (invertedSections(meshOf(f, false)).length <= inverted) return;
  }
}

function settleAll(f: MuscleField, ob: Obstacles, margin: number, keepEnds: boolean): void {
  const n1 = f.ns + 1;
  for (let j = 0; j < f.nu; j++) for (const s of [0, f.ns]) flushEnd(f, ob, j * n1 + s, margin);
  for (let j = 0; j < f.nu; j++) for (let s = 0; s < n1; s++) {
    const o = (j * n1 + s) * 3, h = f.half[j * n1 + s], free = 1 - f.hold[j * n1 + s];
    if (free <= 0) continue;
    for (let rep = 0; rep < 3; rep++) {
      let worst = 0, from: V3 | null = null;
      for (const sign of h > 0 ? [1, -1] : [0]) {
        const q: V3 = [f.mid[o] + f.normal[o] * h * sign, f.mid[o + 1] + f.normal[o + 1] * h * sign, f.mid[o + 2] + f.normal[o + 2] * h * sign];
        const d = ob.dist(q[0], q[1], q[2]);
        if (d < margin && margin - d > worst) { worst = margin - d; from = q; }
      }
      if (!from) break;
      const g = ob.away(from);
      if (!g[0] && !g[1] && !g[2]) break;
      for (let c = 0; c < 3; c++) f.mid[o + c] += g[c] * worst * free;
    }
  }
  repin(f, keepEnds);
  // Again after the pins' neighbours and the normals were set again, which turns the end's faces a little.
  for (let j = 0; j < f.nu; j++) for (const s of [0, f.ns]) flushEnd(f, ob, j * n1 + s, margin);
  remeasure(f);
}

/** A star field's end rows flushed on the bone once more, after the last stage that can move them (the collision pass), and its volume measured again. */
export function flushStarEnds(f: MuscleField, ob: Obstacles, margin = SETTLE_MARGIN): void {
  const n1 = f.ns + 1;
  for (let j = 0; j < f.nu; j++) for (const s of [0, f.ns]) flushEnd(f, ob, j * n1 + s, margin);
  remeasure(f);
}

/** Least half thickness of a tendon's end where it meets the bone. */
const END_HALF = 0.00001;

/**
 * A tendon's end lies flush on the bone (Phase 3 gate, tendon ends): its end node stays on the attachment's own
 * point, which neither the pins nor settling move, so where one face of the end goes into the bone the end thins
 * instead, until that face is no deeper than the point itself (a point drawn inside a simplified bone keeps its
 * own depth, listed in validate/entheses.ts) or than `margin` short of the surface, never under END_HALF.
 * Measured on the shapes themselves (Obstacles.exact), not the lattice: there are only two stations of nodes.
 * Only the two end stations: everywhere else the muscle moves out of the bone (settle) and keeps its thickness.
 */
function flushEnd(f: MuscleField, ob: Obstacles, node: number, margin: number): void {
  f.half[node] = flushHalf(ob, f.mid, f.normal, node, f.half[node], margin);
}
/** flushEnd's rule on its own: the half thickness an end node keeps (the sheet builder applies it while it fits the
 *  volume, so settling has nothing left to thin: GATE.md §0.75). */
export function flushHalf(ob: Obstacles, mid: Float64Array, normal: Float64Array, node: number, half: number, margin: number): number {
  const o = node * 3;
  const allowed = Math.min(margin, ob.exact(mid[o], mid[o + 1], mid[o + 2]));
  let h = half;
  for (let rep = 0; rep < 4; rep++) {
    if (h <= END_HALF) return h;
    let worst = 0;
    for (const sign of [1, -1]) {
      const d = ob.exact(mid[o] + normal[o] * h * sign, mid[o + 1] + normal[o + 1] * h * sign, mid[o + 2] + normal[o + 2] * h * sign);
      worst = Math.max(worst, allowed - d);
    }
    if (worst <= 1e-6) return h;
    h = Math.max(END_HALF, h - worst);
  }
  return h;
}

/** Pulls each path taut between its pinned ends, keeping every point `clear(j, s)` outside the obstacles. */
function wrap(a: Float64Array, nu: number, n1: number, ob: Obstacles, clear: (j: number, s: number) => number, iterations: number, pins: Pin[]): void {
  const fixed = new Set(pins.map((p) => p.node));
  for (let it = 0; it < iterations; it++) {
    for (let j = 0; j < nu; j++) {
      for (let s = 1; s < n1 - 1; s++) {
        if (fixed.has(j * n1 + s)) continue;
        const o = (j * n1 + s) * 3;
        for (let c = 0; c < 3; c++) {
          let v = 0.5 * (a[o - 3 + c] + a[o + 3 + c]);
          // A little of the neighbouring paths, so the sheet stays even across.
          if (j > 0 && j < nu - 1) v = 0.88 * v + 0.06 * (a[o - n1 * 3 + c] + a[o + n1 * 3 + c]);
          a[o + c] += 0.6 * (v - a[o + c]);
        }
        const want = clear(j, s) * Math.min(1, Math.min(s, n1 - 1 - s) / 2);
        // Push out along the way out; twice, since the first step may land short on a curved surface.
        for (let rep = 0; rep < 2; rep++) {
          const d = ob.dist(a[o], a[o + 1], a[o + 2]);
          if (d >= want) break;
          const g = ob.away([a[o], a[o + 1], a[o + 2]]);
          for (let c = 0; c < 3; c++) a[o + c] += g[c] * (want - d);
        }
      }
    }
  }
}

/** Normals of the mid-surface, all on one side: the outward one where the muscle is widest. */
/** How far either side of the mid-surface the room is measured, m. */
const PROBE = 0.006;

/**
 * A path that stalls (where the wrap pulls several paths onto the same point of a bone, as under obturator internus at
 * the lesser sciatic notch) has no direction of its own along the muscle: its two steps are smaller than the wrap's
 * tolerance, so the cross product of them points anywhere, the normals turn at random between neighbouring paths, and
 * the section is turned inside out (validate/folds.ts). The frame is kept continuous through the wrap: a path whose
 * step along the muscle (two stations apart) is under STALLED_STEP, and under STALLED of the station's mean step, takes
 * the station's own mean direction along the muscle instead (not at the two end rows, where the paths meet the attachment). Both limits are authored, not sourced.
 */
const STALLED = 0.3;
/** A step under this, m, is lost in the wrap's own tolerance. */
const STALLED_STEP = 0.0008;

/** Each station's mean step along the muscle (the sum of the paths' steps), and the mean length of the paths' own. */
function stationSteps(mid: Float64Array, nu: number, n1: number): { along: V3[]; alongLen: number[] } {
  const p = (j: number, s: number): V3 => [mid[(j * n1 + s) * 3], mid[(j * n1 + s) * 3 + 1], mid[(j * n1 + s) * 3 + 2]];
  const out = { along: [] as V3[], alongLen: [] as number[] };
  for (let s = 0; s < n1; s++) {
    let a: V3 = [0, 0, 0], la = 0;
    for (let j = 0; j < nu; j++) {
      const ds = sub(p(j, Math.min(n1 - 1, s + 1)), p(j, Math.max(0, s - 1)));
      a = add(a, ds); la += len(ds) / nu;
    }
    out.along.push(a); out.alongLen.push(la);
  }
  return out;
}

/** The normal of the mid-surface at (j, s), the frame kept through a stalled path (see STALLED); null where it has none. */
function normalAt(mid: Float64Array, nu: number, n1: number, j: number, s: number, st: ReturnType<typeof stationSteps>): V3 | null {
  const p = (jj: number, ss: number): V3 => [mid[(jj * n1 + ss) * 3], mid[(jj * n1 + ss) * 3 + 1], mid[(jj * n1 + ss) * 3 + 2]];
  let ds = sub(p(j, Math.min(n1 - 1, s + 1)), p(j, Math.max(0, s - 1)));
  let du = sub(p(Math.min(nu - 1, j + 1), s), p(Math.max(0, j - 1), s));
  if (s > 0 && s < n1 - 1 && len(ds) < STALLED_STEP && len(ds) < STALLED * st.alongLen[s] && len(st.along[s]) > 1e-9) ds = st.along[s];
  const n = cross(ds, du);
  return len(n) < 1e-12 ? null : norm(n);
}

/** Sets the normals (along × across) and returns which face is superficial (+1 the normals' side). */
function normals(mid: Float64Array, normal: Float64Array, nu: number, n1: number, ob: Obstacles): 1 | -1 {
  const p = (j: number, s: number): V3 => [mid[(j * n1 + s) * 3], mid[(j * n1 + s) * 3 + 1], mid[(j * n1 + s) * 3 + 2]];
  const st = stationSteps(mid, nu, n1);
  let agree = 0;
  for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
    const n = normalAt(mid, nu, n1, j, s, st) ?? [0, 0, 1] as V3;
    normal.set(n, (j * n1 + s) * 3);
    // Which way is superficial: the side with more room, over the whole belly (near an end, on the bone it
    // starts from, the bone can lie on both sides).
    if (s > n1 * 0.2 && s < n1 * 0.8 && j > 0 && j < nu - 1) {
      const q = p(j, s);
      agree += ob.dist(q[0] + n[0] * PROBE, q[1] + n[1] * PROBE, q[2] + n[2] * PROBE) - ob.dist(q[0] - n[0] * PROBE, q[1] - n[1] * PROBE, q[2] - n[2] * PROBE);
    }
  }
  return agree < 0 ? -1 : 1;
}

/** The volume between the two faces of the field, station to station: n1 − 1 slabs. */
function slabsOf(mid: Float64Array, normal: Float64Array, half: Float64Array, nu: number, n1: number): number[] {
  const face = (j: number, s: number, sign: number): V3 => {
    const o = (j * n1 + s) * 3, h = half[j * n1 + s] * sign;
    return [mid[o] + normal[o] * h, mid[o + 1] + normal[o + 1] * h, mid[o + 2] + normal[o + 2] * h];
  };
  // Prisms between the top and bottom faces, cell by cell.
  const out = new Array<number>(n1 - 1).fill(0);
  const tet = (a: V3, b: V3, c: V3, d: V3) => dot(sub(b, a), cross(sub(c, a), sub(d, a))) / 6;
  for (let j = 0; j < nu - 1; j++) for (let s = 0; s < n1 - 1; s++) {
    const t = [face(j, s, 1), face(j + 1, s, 1), face(j + 1, s + 1, 1), face(j, s + 1, 1)];
    const b = [face(j, s, -1), face(j + 1, s, -1), face(j + 1, s + 1, -1), face(j, s + 1, -1)];
    // Six tetrahedra about the diagonal b0–t2.
    const ring = [b[1], b[2], b[3], t[3], t[0], t[1]];
    let cell = 0;
    for (let i = 0; i < 6; i++) cell += tet(b[0], t[2], ring[i], ring[(i + 1) % 6]);
    out[s] += Math.abs(cell);
  }
  return out;
}

/**
 * The volume of the closed mesh drawn from the field (meshOf): both faces, the two edges along the mid-line, a
 * fan to the centre at each end. Measured the same way, field and mesh can't disagree about a muscle's volume.
 */
export function volumeOf(mid: Float64Array, normal: Float64Array, half: Float64Array, nu: number, n1: number): number {
  const around = 2 * (nu - 1), p = new Float64Array((n1 * around + 2) * 3);
  for (let s = 0; s < n1; s++) for (let c = 0; c < around; c++) {
    const j = c <= nu - 1 ? c : around - c, sign = c > 0 && c < nu - 1 ? 1 : c > nu - 1 ? -1 : 0;
    const o = (j * n1 + s) * 3, h = half[j * n1 + s] * sign, v = (s * around + c) * 3;
    for (let k = 0; k < 3; k++) p[v + k] = mid[o + k] + normal[o + k] * h;
  }
  for (const [s, v] of [[0, n1 * around], [n1 - 1, n1 * around + 1]]) p.set(mid.subarray(((nu >> 1) * n1 + s) * 3, ((nu >> 1) * n1 + s) * 3 + 3), v * 3);
  const tri = (a: number, b: number, c: number) => {
    a *= 3; b *= 3; c *= 3;
    return p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  };
  let vol = 0;
  for (let s = 0; s + 1 < n1; s++) for (let c = 0; c < around; c++) {
    const a = s * around + c, b = s * around + ((c + 1) % around), d = a + around, e = b + around;
    vol += tri(a, d, b) + tri(b, d, e);
  }
  const cap = capTriangles(nu);
  for (let t = 0; t < cap.length; t += 3) {
    const at0 = (s: number, x: number) => (x < 0 ? (s === 0 ? n1 * around : n1 * around + 1) : s * around + x);
    vol += tri(at0(0, cap[t]), at0(0, cap[t + 1]), at0(0, cap[t + 2])) + tri(at0(n1 - 1, cap[t + 2]), at0(n1 - 1, cap[t + 1]), at0(n1 - 1, cap[t]));
  }
  return Math.abs(vol) / 6;
}

/**
 * How each end of a muscle's mesh is closed: a strip from edge to edge, each path's top and bottom face points
 * joined (its rung), the middle rung split at its mid-point, the cap's centre vertex. The end then lies along
 * its attachment, not across chords that cut through a curved bone, and every attachment point an end path is
 * pinned to (its mid-point, half-way along its rung) is on the mesh. Ring vertices are 0…around−1 in ring order
 * (path j's top face j, its bottom face around − j); −1 is the centre. Wound as the ring at the origin end;
 * the insertion end takes each triangle reversed. As many triangles as a fan (around): one triangle list for
 * every muscle (§4.3).
 */
export function capTriangles(nu: number): number[] {
  const around = 2 * (nu - 1), m = nu >> 1, C = -1;
  const T = (j: number) => j, B = (j: number) => (around - j) % around;
  const out: number[] = [];
  const add3 = (a: number, b: number, c: number) => { if (a !== b && b !== c && a !== c) out.push(a, b, c); };
  for (let j = 0; j < nu - 1; j++) {
    if (j === m - 1) { add3(T(j), T(m), C); add3(T(j), C, B(m)); add3(T(j), B(m), B(j)); }
    else if (j === m) { add3(C, T(m), T(m + 1)); add3(C, T(m + 1), B(m + 1)); add3(C, B(m + 1), B(m)); }
    else { add3(T(j), T(j + 1), B(j + 1)); add3(T(j), B(j + 1), B(j)); }
  }
  return out;
}

/** A field's volume station to station (ns slabs). */
export function slabVolumes(f: MuscleField): number[] {
  return slabsOf(f.mid, f.normal, f.half, f.nu, f.ns + 1);
}

/** Normals again after the mid-surface was moved, each kept on the side it was. */
export function refit(f: MuscleField, keepEnds = false): void {
  const old = new Float64Array(f.normal), nu = f.nu, n1 = f.ns + 1;
  const p = (j: number, s: number): V3 => [f.mid[(j * n1 + s) * 3], f.mid[(j * n1 + s) * 3 + 1], f.mid[(j * n1 + s) * 3 + 2]];
  for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
    const o = (j * n1 + s) * 3;
    let n = cross(sub(p(j, Math.min(n1 - 1, s + 1)), p(j, Math.max(0, s - 1))), sub(p(Math.min(nu - 1, j + 1), s), p(Math.max(0, j - 1), s)));
    if (len(n) < 1e-12) continue;
    n = norm(n);
    if (n[0] * old[o] + n[1] * old[o + 1] + n[2] * old[o + 2] < 0) n = mul(n, -1);
    f.normal.set(n, o);
  }
  if (keepEnds && f.endNormals === "inner") endRowsInner(f);
  remeasure(f);
}

/** Measures a field's volume again after its mid-surface, normals or thickness were changed (packing). */
export function remeasure(f: MuscleField): void {
  f.volume = volumeOf(f.mid, f.normal, f.half, f.nu, f.ns + 1);
}

/**
 * How the pins carry their neighbours: a compactly supported radial basis (Wendland's C2) over the sheet's
 * nodes, path and station as coordinates, solved so each pin moves by exactly its own amount and nodes more
 * than HOLD_REACH nodes from every pin don't move at all.
 */
const HOLD_REACH = 4;
export interface Held { inv: Float64Array; reach: Float64Array }
const wendland = (d: number) => { const r = d / HOLD_REACH; return r >= 1 ? 0 : (1 - r) ** 4 * (4 * r + 1); };
const nodeDist = (a: number, b: number, n1: number) => Math.hypot(Math.floor(a / n1) - Math.floor(b / n1), (a % n1) - (b % n1));

export function heldBy(pins: Pin[], nu: number, n1: number): Held {
  const n = pins.length, K = new Float64Array(n * n), inv = new Float64Array(n * n);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) K[a * n + b] = wendland(nodeDist(pins[a].node, pins[b].node, n1));
  // Gauss–Jordan: K is symmetric positive definite (Wendland's functions are, in up to three dimensions).
  for (let a = 0; a < n; a++) inv[a * n + a] = 1;
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(K[r * n + c]) > Math.abs(K[piv * n + c])) piv = r;
    for (const M of [K, inv]) for (let k = 0; k < n; k++) { const t = M[c * n + k]; M[c * n + k] = M[piv * n + k]; M[piv * n + k] = t; }
    const d = K[c * n + c];
    for (const M of [K, inv]) for (let k = 0; k < n; k++) M[c * n + k] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const m = K[r * n + c];
      if (!m) continue;
      for (const M of [K, inv]) for (let k = 0; k < n; k++) M[r * n + k] -= m * M[c * n + k];
    }
  }
  const reach = new Float64Array(nu * n1);
  for (let v = 0; v < reach.length; v++) for (const p of pins) reach[v] = Math.max(reach[v], wendland(nodeDist(v, p.node, n1)));
  return { inv, reach };
}

/** Where a pin wants its node's mid-surface: on the point, or a half thickness off it on the superficial side. */
function pinTarget(pin: Pin, normal: Float64Array, half: Float64Array, outer: 1 | -1): V3 {
  if (!pin.deep) return pin.p;
  const o = pin.node * 3, h = half[pin.node] * outer;
  return [pin.p[0] + normal[o] * h, pin.p[1] + normal[o + 1] * h, pin.p[2] + normal[o + 2] * h];
}

/** Moves every pinned node onto its target, the nodes about it carried by the basis. */
function hold(mid: Float64Array, normal: Float64Array, half: Float64Array, outer: 1 | -1, pins: Pin[], held: Held, nu: number, n1: number): void {
  const n = pins.length;
  if (!n) return;
  const delta = pins.map((p) => { const t = pinTarget(p, normal, half, outer), o = p.node * 3; return [t[0] - mid[o], t[1] - mid[o + 1], t[2] - mid[o + 2]]; });
  const lam = Array.from({ length: n }, (_, a) => [0, 1, 2].map((c) => { let x = 0; for (let b = 0; b < n; b++) x += held.inv[a * n + b] * delta[b][c]; return x; }));
  for (let v = 0; v < nu * n1; v++) {
    if (!held.reach[v]) continue;
    for (let a = 0; a < n; a++) {
      const w = wendland(nodeDist(v, pins[a].node, n1));
      if (w) for (let c = 0; c < 3; c++) mid[v * 3 + c] += w * lam[a][c];
    }
  }
  // Exactly, whatever rounding the solve left.
  for (const p of pins) mid.set(pinTarget(p, normal, half, outer), p.node * 3);
}

/** Normals again after the mid-surface moved, each kept on the side it was. */
function normalsAgain(mid: Float64Array, normal: Float64Array, nu: number, n1: number): void {
  const st = stationSteps(mid, nu, n1);
  for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
    const o = (j * n1 + s) * 3;
    let n = normalAt(mid, nu, n1, j, s, st);
    if (!n) continue;
    if (n[0] * normal[o] + n[1] * normal[o + 1] + n[2] * normal[o + 2] < 0) n = mul(n, -1);
    normal.set(n, o);
  }
}

/**
 * Puts a field back on its attachments' points after a pass moved it (packing, collision, settling): their
 * nodes onto them again, the neighbours carried. The passes move these nodes little (`hold`), so this is a
 * small correction, never a stretch.
 */
export function repin(f: MuscleField, keepEnds = false): void {
  const n1 = f.ns + 1;
  for (let pass = 0; pass < 2; pass++) {
    hold(f.mid, f.normal, f.half, f.outer, f.pins, heldBy(f.pins, f.nu, n1), f.nu, n1);
    normalsAgain(f.mid, f.normal, f.nu, n1);
    if (keepEnds && f.endNormals === "inner") endRowsInner(f);
  }
  remeasure(f);
}

/** The sheet builder's end-row rule again (MuscleField.endNormals "inner"): each end row the next station's normal. */
export function endRowsInner(f: MuscleField): void {
  const n1 = f.ns + 1;
  for (let j = 0; j < f.nu; j++) {
    f.normal.copyWithin(j * n1 * 3, (j * n1 + 1) * 3, (j * n1 + 2) * 3);
    f.normal.copyWithin((j * n1 + f.ns) * 3, (j * n1 + f.ns - 1) * 3, (j * n1 + f.ns) * 3);
  }
}
