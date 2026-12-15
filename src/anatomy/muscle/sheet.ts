import type { V3 } from "../../types.js";
import { add, cross, dist, dot, len, mix, mul, norm, sub } from "../../vec.js";
import { landmarksOf } from "../index.js";
import { ESTIMATED_THICKNESS } from "../reference/muscles/volume.js";
import type { Attachment, MusclePart } from "../reference/muscles/types.js";
import { attachmentPoints } from "./attachments.js";
import { GAP, SETTLE_MARGIN, U, V, bellyProfile, flushHalf, heldBy, referenceVolume, volumeOf, type MuscleField, type Pin, type Span } from "./fascicles.js";
import type { Layout } from "./sections.js";

// Eighth pass (GATE.md §0.54 onwards, scratch only): a dedicated layout for the sheet muscles.
//
// A sheet is laid as a 2D chart (u across, s along) between two edges built from its own attachments:
//   1. Edges. Each end's edge is a chain of the parts' attachment points, part after part in the record's order, each
//      attachment's points in their own order, each turned to follow on from the last. A line laid along another
//      (a laminar insertion: the parts' lines overlap on one crest) is laid as one line, its points in order along
//      it. An attachment named in the muscle's topology as lying under the belly (an area's far line, a slip, a
//      ligament point) is not on an edge: the deep face is held on it (a cover pin). A part whose end is one point
//      gets a short strip there (TENDON_STRIP), the point on it.
//   2. Each part keeps its own stretch of both edges (its share of the width), so parts stay side by side and in
//      order. Every attachment point on an edge is the end of a path, exactly (the path nearest it, within its part).
//   3. Reversal. Where the insertion's order across is the origin's reversed (the data say so, or the record
//      declares a twist), the sheet is a twisted ribbon: the across direction turns from the origin's to the
//      insertion's gradually over the stations from TWIST_FROM, the named part passing deep.
//   4. The chart is laid round the body's axis (the trunk's, or the hip's for the buttock): each path goes from its
//      origin to its insertion in cylindrical coordinates about the axis, so a sheet laid round the trunk goes round
//      it rather than through it. Then the surface is draped: every free node is moved out along the sheet's
//      outward normal to lie a half thickness plus GAP clear of the bone beneath it (the first bone below it along
//      the normal), and no deeper than the bone above it allows; the displacements are smoothed over the chart, so
//      the sheet bends over what is beneath it without denting. Where a node cannot be clear of both (between
//      two bones), it lies midway and the thickness there is capped: reported, not hidden.
//   5. Thickness: the architecture's belly profile along each path (its own flesh), flat across a sheet, each
//      part thickened for its own volume where the record gives one; no face may go further than BEND_SHARE of the
//      surface's radius of curvature on its concave side; the total volume is reached by a secant on the scale.
// No endpoint is scaled and nothing is snapped after the build: the attachment points are the edge's corners and
// the cover pins' targets from the start.
// Every constant below is authored for this construction, not sourced.

/** Width of the strip a part's single-point end is spread over, m. */
const TENDON_STRIP = 0.01;
/** Half thickness at an end station, m (an end lies on its attachment). */
const END_H = 0.00005;
/** Half thickness of tendon or aponeurosis beyond the flesh, m. */
const TENDON_H = 0.0005;
/** Share of the radius of curvature a face may take on the concave side. */
const BEND_SHARE = 0.7;
/** Most a sheet's half thickness may change per unit distance across its surface (authored). */
const SLOPE = 1.0;
/**
 * Clearance (m) kept between a quad's two faces at its diagonals (authored). The mesh splits each quad of the top
 * face along one diagonal and the matching quad of the bottom face along the other; on a warped quad the diagonals
 * stand apart by (p00 + p11 − p10 − p01)·n / 2, and where the four corners' half thicknesses sum to less than that
 * warp the two faces cross (every remaining self-intersection of the eighth pass's sheets was such a pair).
 */
const WARP_GAP = 0.0002;
/** The floor raises a node to at most max(FLOOR_TIMES × its thickness before, that + FLOOR_ADD), m (authored): where
 * a quad still crosses at that, the mid-surface itself is folded and thickness will not mend it. */
const FLOOR_TIMES = 2, FLOOR_ADD = 0.004;
type Tri = [V3, V3, V3];
/** Whether an edge of either triangle passes through the other's interior (as validate/folds). */
function trisCross(A: Tri, B: Tri): boolean {
  for (let i = 0; i < 3; i++) if (segTri(A[i], A[(i + 1) % 3], B) || segTri(B[i], B[(i + 1) % 3], A)) return true;
  return false;
}
function segTri(o: V3, e: V3, [a, b, c]: Tri): boolean {
  const E = 1e-6, d = sub(e, o), ab = sub(b, a), ac = sub(c, a), h = cross(d, ac), det = dot(ab, h);
  if (Math.abs(det) < 1e-18) return false;
  const f = 1 / det, s = sub(o, a), u = f * dot(s, h);
  if (u <= E || u >= 1 - E) return false;
  const q = cross(s, ab), v = f * dot(d, q);
  if (v <= E || u + v >= 1 - E) return false;
  const t = f * dot(ac, q);
  return t > E && t < 1 - E;
}
/** Depth searched below and room searched above a node, m. */
const DEPTH = 0.08;
/** Rounds of drape (push out, smooth) per thickness round, and the thickness rounds. */
const DRAPE = 60, ROUNDS = 4;
/** Upper-envelope smoothing steps at the end of each drape. */
const ENVELOPE = 30;
/** Radius over which a deep pin draws the sheet down, m (authored). */
const PIN_SPREAD = 0.035;
/** Share of each smoothing step. */
const SMOOTH = 0.5;
/** Power on V across a flat sheet: thickness nearly even across, falling to the edges. */
const ACROSS_POW = 0.5;

export type SheetAxis = "trunk" | "hip";
export interface SheetTopology {
  axis: SheetAxis;
  /** Attachments lying under the belly, not on an edge: part id → indices into that end's attachments. */
  cover?: { origin?: Record<string, number[]>; insertion?: Record<string, number[]> };
  /** Ends whose points all lie along one line (laminae overlapping on one crest): laid as that line. */
  laminar?: { origin?: boolean; insertion?: boolean };
  /** For a reversed insertion: which edge passes deep in the twist ("last": the last part's; "first"). */
  deep?: "first" | "last";
  /** Share of the length after which a reversal turns (1 = only at the insertion). */
  twistFrom?: number;
  /**
   * Fixed points reached through an aponeurosis rather than by the flesh: part id → attachment index → the line on
   * the given bone's frame where the fleshy fibres end on the aponeurosis (authored). The belly is laid to that
   * line; the aponeurosis from it to the fixed point is reported, not meshed. The record's attachment is unchanged.
   */
  aponeurosis?: { origin?: Record<string, Record<number, Junction>>; insertion?: Record<string, Record<number, Junction>> };
  /** Stations laid as planes across the sheet (default true). */
  planes?: boolean;
  /** The drape's last steps as an upper envelope (default true). */
  envelope?: boolean;
  /** End rows take the next station's normal (default true). */
  endNormals?: boolean;
  /** Rows at each end laid straight between the end row and the next interior row (default 0: none). */
  endBlend?: number;
  /**
   * Each part's interior laid in its own chart (tenth pass, GATE.md §0.70): the paths shared by two neighbouring
   * parts (each boundary is the last path of the part before) are laid once, straight in the unwrapped chart, and
   * held; each part's paths are then relaxed between its own two borders and stationed by planes square to its own
   * line, not the whole sheet's. For a sheet whose parts' fibres run in different directions (trapezius).
   */
  perPart?: boolean;
  /**
   * Parts whose fibres converge on their end (eleventh pass, GATE.md §0.76): the stretch of edge between the part
   * before and this part's attachment is closed up like a long gap (placeClosed), so no path of either part ends on
   * it and this part's paths all end on its own attachment's strip. Trapezius, ascending part: Gray's Anatomy (1918),
   * p. 432, the lower fibres "converge near the scapula and end in an aponeurosis, which glides over the smooth
   * triangular surface on the medial end of the spine, to be inserted into a tubercle at the apex of this smooth
   * triangular surface". The aponeurosis is the paths' tendinous stretch beyond the flesh (TENDON_H), meshed.
   */
  converge?: { origin?: string[]; insertion?: string[] };
  /** Per part: paths each side of a shared boundary blended from the part's own chart to the whole sheet's (default 0). */
  blend?: number;
}
export interface Junction { bone: string; line: [V3, V3]; note: string }

/**
 * The five sheets of the seventh pass's failures, each by its own attachment topology (Phase 2 records, read in the
 * eighth pass; the reasons are in GATE.md §0.55):
 *  - trapezius: one sheet, three parts chained head → T12 at the origin and clavicle → spine root at the insertion;
 *    no reversal; laid round the trunk.
 *  - pectoralis major: clavicular, sternocostal, abdominal; the sternocostal part's second origin line (the costal
 *    cartilages, lateral to the sternal line) lies under the belly; the three insertion lines overlap on the lateral
 *    lip of the bicipital groove (the bilaminar tendon) and are laid as one line; the order across reverses: a
 *    twisted ribbon, the lower parts passing deep (the posterior lamina).
 *  - gluteus maximus: superior, middle, inferior chained iliac crest → coccyx; the sacrotuberous point lies under the
 *    inferior part; insertions chained IT tract (Gerdy) → gluteal tuberosity; laid round the hip.
 *  - serratus anterior: three separate bellies, each a strip ribs → medial border of the scapula, round the trunk.
 *  - latissimus dorsi: one part, origin chained T7 → L4 → iliac crest; the rib and inferior-angle slips lie under it
 *    (Phase 2 marks them slips); the record declares a 180° twist at the insertion.
 */
export const SHEETS: Record<string, SheetTopology> = {
  // Ascending part converging on the tubercle at the medial end of the scapular spine (Gray's 1918, p. 432; see
  // SheetTopology.converge) and joins blended over the boundary path and one each side (authored, §0.77): both used
  // only when laid per part (the per-part candidate, sheetOverride.perPart). In one chart convergence folded the
  // transverse–ascending join on every body (neighbouring paths 144–175° apart, §0.76), so the one-chart baseline
  // keeps its paths spread.
  trapezius: { axis: "trunk", converge: { insertion: ["ascending"] }, blend: 1 },
  "pectoralis-major": { axis: "trunk", cover: { origin: { sternocostal: [1] } }, laminar: { insertion: true }, deep: "last", twistFrom: 0.55, planes: false },
  "gluteus-maximus": {
    axis: "hip", cover: { origin: { inferior: [1] } },
    // Gray's Anatomy (1918), gluteus maximus: the upper and larger part, with the superficial fibres of the lower,
    // "ends in a thick tendinous lamina, which passes across the greater trochanter" into the iliotibial band. The
    // junction is authored: behind and just outside the greater trochanter (thigh frame, +x lateral, +y distal),
    // the superior part on its upper half, the middle part's iliotibial fibres on its lower half.
    aponeurosis: {
      insertion: {
        superior: { 0: { bone: "thigh", line: [[0.08, -0.02, -0.045], [0.08, 0.0125, -0.04]], note: "iliotibial tract, upper half of the junction (authored)" } },
        middle: { 0: { bone: "thigh", line: [[0.08, 0.0125, -0.04], [0.08, 0.045, -0.035]], note: "iliotibial tract, lower half of the junction (authored)" } },
      },
    },
  },
  // Switches chosen per sheet by its fold counts on the reference body (GATE.md §0.55): measured, not sourced.
  "serratus-anterior": { axis: "trunk", envelope: false },
  "latissimus-dorsi": { axis: "trunk", deep: "last", twistFrom: 0.55, endNormals: false },
};

export interface SheetDiag {
  id: string; belly: string; side: number; axis: SheetAxis;
  originChain: string[]; insertionChain: string[]; cover: string[]; missed: string[];
  reversed: boolean; twistDeg: number; deep: string;
  /** Per-part layout: the paths shared by neighbouring parts (empty: one chart). */
  boundaries: number[];
  squeezed: number; bendCapped: number; edgeMovedMm: number;
  pointsInBone: { label: string; depthMm: number }[];
  /** Fixed points reached through an aponeurosis: the point, the junction's ends, the aponeurosis's length. */
  aponeuroses: { label: string; fixed: V3; junction: [V3, V3]; lengthMm: number; note: string }[];
  volume: number; target: number; scale: number;
}
export const sheetDiag: SheetDiag[] = [];
/** Overrides for an experiment: the twist's deep edge for a muscle (read by the scratch tools). */
export const sheetOverride: { deep?: Record<string, "first" | "last">; noDrape?: boolean; noPlanes?: boolean; noEnvelope?: boolean; planes?: boolean; envelope?: boolean; endNormals?: boolean; endBlend?: number; perPart?: boolean; converge?: boolean; blend?: number; only?: string[]; blendTaper?: boolean; perPartBounds?: "relaxed" | "straight"; warpFloor?: boolean | "scaled"; turnCap?: boolean; flushEnds?: boolean; endNearest?: boolean; log?: unknown[]; floorStats?: Record<string, FloorStats> } = {};
/** What the warp floor did to one sheet on its last thickness pass (twelfth pass, GATE.md §0.86; diagnostic only). Half
 *  thicknesses in m; volumes in m³; `warp` is a quad's diagonal separation along its normal, (p00 + p11 − p10 − p01)·n / 2. */
export type FloorStats = { nodes: number; raised: number; before: number[]; after: number[]; volBefore: number; volAfter: number; target: number;
  quadsRaised: number; quadsStillCrossing: number; quadsCrossingNoFloor: number; raisedAt: { j: number; s: number; addMm: number; warpMm: number; warpPerEdge: number }[] };

interface Vtx { p: V3; part: number; label: string; point: boolean }
interface Apo { label: string; fixed: V3; junction: [V3, V3]; note: string }
interface Edge { v: Vtx[]; arc: number[]; L: number; range: [number, number][] }

const isCover = (topo: SheetTopology, end: 0 | 1, part: MusclePart, i: number, a: Attachment) =>
  !!a.slip || !!(end === 0 ? topo.cover?.origin : topo.cover?.insertion)?.[part.id]?.includes(i);

/** One end's attachments, part by part: the edge lists and the cover points. */
function endPoints(topo: SheetTopology, parts: MusclePart[], end: 0 | 1, L: Layout) {
  const lists: { part: number; pts: V3[]; label: string }[][] = [], cover: { p: V3; label: string }[] = [], apo: Apo[] = [];
  parts.forEach((part, k) => {
    const atts = end === 0 ? part.origin : part.insertion, mine: { part: number; pts: V3[]; label: string }[] = [];
    atts.forEach((a, i) => {
      const pts = attachmentPoints(a, L.sk, L.side), label = `${part.id}.${end ? "insertion" : "origin"}[${i}]`;
      const jn = (end === 0 ? topo.aponeurosis?.origin : topo.aponeurosis?.insertion)?.[part.id]?.[i];
      if (isCover(topo, end, part, i, a)) pts.forEach((p, q) => cover.push({ p, label: `${label}.${q}` }));
      else if (jn) {
        const jp = attachmentPoints({ kind: "line", bone: jn.bone, at: jn.line.map((p) => ({ p })), tissue: "fleshy" } as unknown as Attachment, L.sk, L.side);
        mine.push({ part: k, pts: jp, label: `${label}~junction` });
        apo.push({ label, fixed: pts[0], junction: [jp[0], jp[jp.length - 1]], note: jn.note });
      } else mine.push({ part: k, pts, label });
    });
    lists.push(mine);
  });
  return { lists, cover, apo };
}

/** Chains one part's lists: each turned to start nearest where the last ended. */
type List = { part: number; pts: V3[]; label: string };
/** The cost of a chain: the gaps between consecutive lists, plus, at every joint, how far the chain doubles back on
 *  itself (the backward share of the turn times the shorter adjoining segment). Doubling back is what makes an edge
 *  zigzag (trapezius: inion → lateral end of the superior nuchal line → back to the midline). */
function chainCost(seq: V3[][], proj: (p: V3) => V3): number {
  seq = seq.map((l) => l.map(proj));
  const pts: V3[] = [], joint: number[] = [];
  let gaps = 0;
  for (const l of seq) { if (pts.length) { gaps += dist(pts[pts.length - 1], l[0]); joint.push(pts.length - 1, pts.length); } pts.push(...l); }
  let back = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    const u = sub(pts[i], pts[i - 1]), v = sub(pts[i + 1], pts[i]), lu = Math.hypot(...u), lv = Math.hypot(...v);
    if (lu < 1e-9 || lv < 1e-9) continue;
    const c = dot(u, v) / (lu * lv);
    if (c < 0) back += -c * Math.min(lu, lv);
  }
  void joint;
  return gaps + back;
}
/** Every list of an edge oriented so the whole edge (parts in record order, lists in record order) is the cheapest
 *  chain in the sheet's unwrapped chart (round the axis, radius dropped — in 3D the trapezius's two orientations tie
 *  within 2 mm because the nuchal ligament lies 57 mm in front of the inion): exhaustive over the 2^n orientations. */
function chainEdge(lists: List[][], proj: (p: V3) => V3): Vtx[] {
  const flat: List[] = lists.flatMap((ls) => ls).filter((l) => l.pts.length);
  if (!flat.length) return [];
  const n = flat.length;
  let best = 0, bestCost = Infinity;
  for (let m = 0; m < 1 << n; m++) {
    const seq = flat.map((l, i) => ((m >> i) & 1 ? [...l.pts].reverse() : l.pts));
    const c = chainCost(seq, proj);
    if (c < bestCost - 1e-9) { bestCost = c; best = m; }
  }
  const out: Vtx[] = [];
  flat.forEach((l, i) => {
    const idx = l.pts.map((_, q) => q), ord = (best >> i) & 1 ? idx.reverse() : idx;
    for (const q of ord) { const p = l.pts[q]; if (!out.length || dist(out[out.length - 1].p, p) > 1e-6) out.push({ p, part: l.part, label: `${l.label}.${q}`, point: true }); }
  });
  return out;
}

/** A laminar end: every point laid along one line, in order along it, the parts' means in the parts' order. */
function laminarEdge(lists: { part: number; pts: V3[]; label: string }[][]): Vtx[] {
  const all: Vtx[] = lists.flatMap((ls) => ls.flatMap((l) => l.pts.map((p, q) => ({ p, part: l.part, label: `${l.label}.${q}`, point: true }))));
  let a = all[0], b = all[1], far = -1;
  for (const x of all) for (const y of all) { const d = dist(x.p, y.p); if (d > far) { far = d; a = x; b = y; } }
  const dir = norm(sub(b.p, a.p));
  const key = (v: Vtx) => dot(sub(v.p, a.p), dir);
  all.sort((x, y) => key(x) - key(y));
  const parts = [...new Set(all.map((v) => v.part))].sort((x, y) => x - y);
  const mean = (k: number) => { const xs = all.filter((v) => v.part === k).map(key); return xs.reduce((s, x) => s + x, 0) / xs.length; };
  if (parts.length > 1 && mean(parts[0]) > mean(parts[parts.length - 1])) all.reverse();
  const out: Vtx[] = [];
  for (const v of all) if (!out.length || dist(out[out.length - 1].p, v.p) > 1e-6) out.push(v);
  return out;
}

function measureEdge(v: Vtx[], nParts: number, laminar: boolean): Edge {
  const arc = [0];
  for (let i = 1; i < v.length; i++) arc.push(arc[i - 1] + dist(v[i - 1].p, v[i].p));
  const L = arc[arc.length - 1];
  const range: [number, number][] = [];
  if (laminar) {
    // Laid as one line: the parts share it in proportion (set later from the spans).
    for (let k = 0; k < nParts; k++) range.push([NaN, NaN]);
    return { v, arc, L, range };
  }
  const first = (k: number) => v.findIndex((x) => x.part === k), last = (k: number) => v.length - 1 - [...v].reverse().findIndex((x) => x.part === k);
  for (let k = 0; k < nParts; k++) range.push([arc[first(k)], arc[last(k)]]);
  return { v, arc, L, range };
}

const pointOn = (e: Edge, a: number): V3 => {
  if (a <= 0) return e.v[0].p;
  if (a >= e.L) return e.v[e.v.length - 1].p;
  let i = 0;
  while (i < e.arc.length - 2 && e.arc[i + 1] < a) i++;
  const w = (a - e.arc[i]) / (e.arc[i + 1] - e.arc[i] || 1);
  return mix(e.v[i].p, e.v[i + 1].p, w);
};

/** Adds a strip at an end of the edge for a part whose end there is one point. */
function stripAt(v: Vtx[], start: boolean, d: V3, w: number): Vtx[] {
  const p = start ? v[0] : v[v.length - 1], q: Vtx = { p: add(p.p, mul(d, start ? -w : w)), part: p.part, label: "strip", point: false };
  return start ? [q, ...v] : [...v, q];
}

/** A stretch of edge longer than this between two different attachments has no attachment along it, m (authored). */
const GAP_MAX = 0.1;

/**
 * placePaths on an edge whose long gaps between attachments are closed up, mapped back to the real arc: no path ends
 * inside such a gap, where nothing attaches (gluteus maximus: the iliotibial tract's point at Gerdy's tubercle and
 * the gluteal tuberosity are 0.4 m apart, and paths spread over that stretch ended on bare femoral shaft).
 */
function placeClosed(e: Edge, spans: Span[], spanAt: (u: number) => number, nu: number, laminar: boolean, converge: string[] = []) {
  if (laminar) return placePaths(e, spans, spanAt, nu, laminar);
  const att = (x: Vtx) => (x.label === "strip" ? "" : x.label.replace(/\.\d+$/, ""));
  const arcC = [0];
  for (let i = 1; i < e.v.length; i++) {
    const d = e.arc[i] - e.arc[i - 1], a = att(e.v[i - 1]), b = att(e.v[i]);
    // A converging part's stretch begins at its own attachment (SheetTopology.converge).
    const conv = a && b && a.split(".")[0] !== b.split(".")[0] && converge.includes(b.split(".")[0]);
    arcC.push(arcC[i - 1] + (a && b && a !== b && (d > GAP_MAX || conv) ? 1e-5 : d));
  }
  const back = (a: number) => {
    let i = 0;
    while (i < arcC.length - 2 && arcC[i + 1] < a) i++;
    const w = Math.min(1, Math.max(0, (a - arcC[i]) / (arcC[i + 1] - arcC[i] || 1)));
    return e.arc[i] + w * (e.arc[i + 1] - e.arc[i]);
  };
  const eC: Edge = { v: e.v, arc: arcC, L: arcC[arcC.length - 1], range: e.range.map(([a, b]) => [arcC[e.arc.indexOf(a)] ?? a, arcC[e.arc.lastIndexOf(b)] ?? b] as [number, number]) };
  const r = placePaths(eC, spans, spanAt, nu, laminar, spans.map((x, k) => (converge.includes(x.part) ? k : -1)).filter((k) => k >= 0));
  return { arc: r.arc.map(back), taken: new Map([...r.taken].map(([j, a]) => [j, back(a)])), missed: r.missed };
}

/**
 * Each path's place along the edge (arc length): its part's stretch in proportion to its place in the part's
 * share of the width, then every attachment point given to the path nearest it within its part.
 */
function placePaths(e: Edge, spans: Span[], spanAt: (u: number) => number, nu: number, laminar: boolean, convK: number[] = []) {
  // Paths evenly over the edge (by index, not by U, which crowds them at the borders), each part's paths over its
  // own stretch: the boundary between two parts sits midway between their neighbouring paths.
  const K = spans.length, anchors: [number, number][] = [[0, 0], [1, e.L]], G = (j: number) => j / (nu - 1);
  for (let k = 0; k + 1 < K; k++) {
    const ja = Math.max(...Array.from({ length: nu }, (_, j) => j).filter((j) => spanAt(U[j]) === k)), g = (ja + 0.5) / (nu - 1);
    // The boundary at the parts' cumulative share along the edge, kept inside the gap between their attachments
    // (each part keeps its own points; the gap is free tissue whose split is set by the shares, not its midpoint).
    const lo = Math.min(e.range[k][1], e.range[k + 1][0]), hi = Math.max(e.range[k][1], e.range[k + 1][0]);
    anchors.push([g, laminar ? g * e.L : Math.min(hi, Math.max(lo, spans[k].u1 * e.L))]);
  }
  anchors.sort((a, b) => a[0] - b[0]);
  const interp = (an: [number, number][], u: number) => {
    for (let i = 1; i < an.length; i++) if (u <= an[i][0] || i === an.length - 1) { const [u0, a0] = an[i - 1], [u1, a1] = an[i]; return a0 + ((a1 - a0) * (u - u0)) / (u1 - u0 || 1); }
    return 0;
  };
  const arc = Array.from({ length: nu }, (_, j) => interp(anchors, G(j)));
  // Every point on the edge to a path: the nearest free path within its part (any path on a laminar end), in order.
  const taken = new Map<number, number>(), missed: Vtx[] = [];
  const corners = e.v.map((x, i) => ({ x, a: e.arc[i] })).filter((c) => c.x.point);
  for (const c of corners) {
    let best = -1, bd = Infinity;
    for (let j = 0; j < nu; j++) {
      if (taken.has(j)) continue;
      if (!laminar && spanAt(U[j]) !== c.x.part && !(j > 0 && spanAt(U[j - 1]) === c.x.part) && !(j + 1 < nu && spanAt(U[j + 1]) === c.x.part)) continue;
      // A converging part's paths take only its own points, and its points only its own paths.
      if ((convK.includes(spanAt(U[j])) || convK.includes(c.x.part)) && spanAt(U[j]) !== c.x.part) continue;
      // Keep order: no path before an earlier corner's path may take a later corner.
      let ok = true;
      for (const [jj, aa] of taken) if ((jj < j && aa > c.a) || (jj > j && aa < c.a)) ok = false;
      if (!ok) continue;
      const d = Math.abs(arc[j] - c.a);
      if (d < bd) { bd = d; best = j; }
    }
    if (best < 0) { missed.push(c.x); continue; }
    taken.set(best, c.a);
  }
  // Re-space the others between the taken ones, by their place across.
  const an2: [number, number][] = [...taken.entries()].map(([j, a]) => [G(j), a] as [number, number]);
  if (!taken.has(0)) an2.push([0, Math.min(0, ...an2.map((x) => x[1]))]);
  if (!taken.has(nu - 1)) an2.push([1, Math.max(e.L, ...an2.map((x) => x[1]))]);
  an2.sort((a, b) => a[0] - b[0]);
  const out = Array.from({ length: nu }, (_, j) => (taken.has(j) ? taken.get(j)! : interp(an2, G(j))));
  return { arc: out, taken, missed };
}

/** Untwisted sheets: the interior laid harmonically in the unwrapped chart, the four borders held. Straight paths
 *  cross wherever an edge runs nearly along the fibres (trapezius: the gap from the transverse part's last point on
 *  the spine to the root of the spine, which the upper ascending fibres approach at 27°); the harmonic map bends them.
 *  Weighted by the grid's mean spacing each way, so the cells keep their proportions. */
const RELAX = 400;
function relaxChart(a: Float64Array, nu: number, n1: number, toU: (p: V3) => V3, fromU: (q: V3) => V3) {
  const ns = n1 - 1, U = new Float64Array(a.length);
  for (let v = 0; v < nu * n1; v++) U.set(toU([a[3 * v], a[3 * v + 1], a[3 * v + 2]]), 3 * v);
  const at = (j: number, s: number, c: number) => U[(j * n1 + s) * 3 + c];
  let ls = 0, lj = 0;
  for (let j = 0; j < nu; j++) for (let s = 0; s < ns; s++) ls += Math.hypot(at(j, s + 1, 0) - at(j, s, 0), at(j, s + 1, 1) - at(j, s, 1));
  for (let j = 0; j + 1 < nu; j++) for (let s = 0; s < n1; s++) lj += Math.hypot(at(j + 1, s, 0) - at(j, s, 0), at(j + 1, s, 1) - at(j, s, 1));
  ls /= nu * ns; lj /= (nu - 1) * n1;
  const ws = 1 / (ls * ls || 1), wj = 1 / (lj * lj || 1);
  for (let it = 0; it < RELAX; it++) {
    for (let j = 1; j + 1 < nu; j++) for (let s = 1; s < ns; s++) {
      const o = (j * n1 + s) * 3;
      for (let c = 0; c < 3; c++) U[o + c] = (ws * (at(j, s - 1, c) + at(j, s + 1, c)) + wj * (at(j - 1, s, c) + at(j + 1, s, c))) / (2 * ws + 2 * wj);
    }
  }
  for (let j = 1; j + 1 < nu; j++) for (let s = 1; s < ns; s++) { const o = (j * n1 + s) * 3; a.set(fromU([U[o], U[o + 1], U[o + 2]]), o); }
  // Each path's stations even by arc length along it (the relaxation bunches them where an edge's spacing jumps).
  for (let j = 1; j + 1 < nu; j++) {
    const P: V3[] = [], cum = [0];
    for (let s = 0; s < n1; s++) P.push([a[(j * n1 + s) * 3], a[(j * n1 + s) * 3 + 1], a[(j * n1 + s) * 3 + 2]]);
    for (let s = 1; s < n1; s++) cum.push(cum[s - 1] + dist(P[s], P[s - 1]));
    const L = cum[ns];
    let k = 0;
    for (let s = 1; s < ns; s++) {
      const want = (L * s) / ns;
      while (k < ns - 1 && cum[k + 1] < want) k++;
      const f = (want - cum[k]) / (cum[k + 1] - cum[k] || 1);
      a.set(mix(P[k], P[k + 1], f), (j * n1 + s) * 3);
    }
  }
}

/** Stations as plane sections: station s is the plane square to the muscle's line (the stations' centroids,
 *  smoothed) at its own centroid, and each path's node is where that path crosses it. A ring in a plane square to
 *  the line keeps its faces apart when seen along the line (the fold test's view); a ring at a fixed share of every
 *  path's length is slanted wherever the paths differ in length, and its faces cross in that view. Each path's shape
 *  is kept and its ends held; where a path does not reach a plane (near a slanted edge) its steps stay between
 *  MIN_STEP and 1/MIN_STEP of even, monotone. Iterated, since the line moves with the stations. */
const PLANES = 12, MIN_STEP = 0.3;
function planeStations(a: Float64Array, nu: number, n1: number, held: (j: number) => boolean = () => false) {
  const ns = n1 - 1;
  const paths: { P: V3[]; cum: number[] }[] = [];
  for (let j = 0; j < nu; j++) {
    const P: V3[] = [], cum = [0];
    for (let s = 0; s < n1; s++) P.push([a[(j * n1 + s) * 3], a[(j * n1 + s) * 3 + 1], a[(j * n1 + s) * 3 + 2]]);
    for (let s = 1; s < n1; s++) cum.push(cum[s - 1] + dist(P[s], P[s - 1]));
    paths.push({ P, cum });
  }
  const at = (j: number, x: number): V3 => {
    const { P, cum } = paths[j], w = Math.min(cum[ns], Math.max(0, x));
    let k = 0;
    while (k < ns - 1 && cum[k + 1] < w) k++;
    return mix(P[k], P[k + 1], (w - cum[k]) / (cum[k + 1] - cum[k] || 1));
  };
  // The first arc position on path j, after lo, where the path crosses the plane (c, t); null if it does not.
  const cross0 = (j: number, c: V3, t: V3, lo: number, hi: number): number | null => {
    const { P, cum } = paths[j];
    let prevX = lo, prevD = dot(sub(at(j, lo), c), t);
    if (prevD >= 0) return lo;
    for (let k = 0; k <= ns; k++) {
      if (cum[k] <= lo) continue;
      const x = Math.min(cum[k], hi), d = dot(sub(at(j, x), c), t);
      if (d >= 0) return prevX + (x - prevX) * (-prevD / (d - prevD || 1));
      prevX = x; prevD = d;
      if (x >= hi) break;
    }
    void P;
    return null;
  };
  const X = Array.from({ length: nu }, (_, j) => Array.from({ length: n1 }, (_, s) => (paths[j].cum[ns] * s) / ns));
  for (let it = 0; it < PLANES; it++) {
    const C: V3[] = [];
    for (let s = 0; s < n1; s++) { let c: V3 = [0, 0, 0]; for (let j = 0; j < nu; j++) c = add(c, mul(at(j, X[j][s]), 1 / nu)); C.push(c); }
    // The line smoothed (ends held), then its tangents.
    for (let r = 0; r < 4; r++) { const Cs = C.map((c) => c); for (let s = 1; s < ns; s++) C[s] = mix(mix(Cs[s - 1], Cs[s + 1], 0.5), Cs[s], 0.5); }
    const T = C.map((_, s) => norm(sub(C[Math.min(ns, s + 1)], C[Math.max(0, s - 1)])));
    const nx = X.map((x) => [...x]);
    for (let j = 0; j < nu; j++) {
      const L = paths[j].cum[ns], even = L / ns;
      for (let s = 1; s < ns; s++) {
        const lo = nx[j][s - 1] + MIN_STEP * even, hi = Math.min(L - MIN_STEP * even * (ns - s), nx[j][s - 1] + even / MIN_STEP);
        const x = cross0(j, C[s], T[s], Math.min(lo, hi), hi);
        nx[j][s] = x === null ? hi : Math.min(hi, Math.max(Math.min(lo, hi), x));
      }
    }
    for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) X[j][s] = 0.5 * X[j][s] + 0.5 * nx[j][s];
  }
  for (let j = 0; j < nu; j++) if (!held(j)) for (let s = 1; s < ns; s++) a.set(at(j, X[j][s]), (j * n1 + s) * 3);
}

/** Paths ja…jb of a grid as a grid of their own, and back (the interior paths only: the two borders are held). */
function pathsOf(a: Float64Array, n1: number, ja: number, jb: number): Float64Array {
  return a.slice(ja * n1 * 3, (jb + 1) * n1 * 3);
}
function putPaths(a: Float64Array, sub: Float64Array, n1: number, ja: number, jb: number): void {
  a.set(sub.subarray(n1 * 3, (jb - ja) * n1 * 3), (ja + 1) * n1 * 3);
}

export function sheetField(L: Layout, topo: SheetTopology): MuscleField {
  const { rec, parts, sk, side, ob, nu, ns, flesh, fleshMid } = L, n1 = ns + 1;
  const K = parts.length;
  const lm = landmarksOf(sk);
  const sideK = side === 0 ? "L" : "R";
  void sideK;

  // ---- the axis the sheet is laid round
  let cx: number, cz: number;
  if (topo.axis === "trunk") {
    cx = (lm.acromionL[0] + lm.acromionR[0]) / 2;
    cz = (lm.sternalNotch[2] + lm.xiphoid[2]) / 4 + lm.cervicale[2] / 2;
  } else { cx = sk.hip[side][0]; cz = sk.hip[side][2]; }

  // ---- edges
  const oP = endPoints(topo, parts, 0, L), iP = endPoints(topo, parts, 1, L);
  const raw = [...oP.lists, ...iP.lists].flat().flatMap((l) => l.pts);
  const sgn = Math.sign(raw.reduce((s, p) => s + p[0] - cx, 0)) || 1;
  let R0 = 0;
  for (const p of raw) R0 += Math.hypot(p[0] - cx, p[2] - cz) / raw.length;
  // The angle is measured from the points' circular mean, so the ±π cut lies opposite them and no part straddles it
  // (gluteus maximus: Gerdy's tubercle is in front of the hip axis, the gluteal tuberosity behind it).
  let mc = 0, ms = 0;
  for (const p of raw) { const l = Math.hypot(p[0] - cx, p[2] - cz) || 1; mc += sgn * (p[0] - cx) / l; ms += (p[2] - cz) / l; }
  const th0 = Math.atan2(ms, mc);
  const ang = (p: V3): number => { const a = Math.atan2(p[2] - cz, sgn * (p[0] - cx)) - th0; return th0 + Math.atan2(Math.sin(a), Math.cos(a)); };
  const flatU = (p: V3): V3 => [R0 * ang(p), p[1], 0];
  let oV = topo.laminar?.origin ? laminarEdge(oP.lists) : chainEdge(oP.lists, flatU);
  let iV = topo.laminar?.insertion ? laminarEdge(iP.lists) : chainEdge(iP.lists, flatU);
  const all = [...oV, ...iV].map((v) => v.p);
  const toU = (p: V3): V3 => { const th = ang(p); return [R0 * th, p[1], Math.hypot(p[0] - cx, p[2] - cz)]; };
  const fromU = (q: V3): V3 => { const th = q[0] / R0; return [cx + sgn * q[2] * Math.cos(th), q[1], cz + q[2] * Math.sin(th)]; };
  const radial = (p: V3): V3 => { const r: V3 = [p[0] - cx, 0, p[2] - cz], l = len(r); return l < 1e-9 ? [sgn, 0, 0] : mul(r, 1 / l); };

  const oC = all.slice(0, oV.length).reduce((a, p) => add(a, mul(p, 1 / oV.length)), [0, 0, 0] as V3);
  const iC = iV.map((v) => v.p).reduce((a, p) => add(a, mul(p, 1 / iV.length)), [0, 0, 0] as V3);
  const along = norm(sub(iC, oC));
  // Strips at single-point ends.
  const acrossOf = (e: Vtx[], at: V3): V3 => {
    const c = e.length > 1 ? sub(e[e.length - 1].p, e[0].p) : cross(along, radial(at));
    const q = sub(c, mul(along, dot(c, along)));
    return len(q) > 1e-6 ? norm(q) : norm(cross(along, radial(at)));
  };
  const strips = (v: Vtx[], other: Vtx[], laminar: boolean): Vtx[] => {
    if (laminar) return v;
    if (v.length === 1) {
      const d = acrossOf(other, v[0].p), w = TENDON_STRIP / 2;
      return [{ p: sub(v[0].p, mul(d, w)), part: v[0].part, label: "strip", point: false }, v[0], { p: add(v[0].p, mul(d, w)), part: v[0].part, label: "strip", point: false }];
    }
    let out = v;
    const count = (k: number) => out.filter((x) => x.part === k && x.point).length;
    // A part ending at one point: its strip continues the edge, square to that part's own fibres (the point to the
    // mean of the part's points on the other edge) — not to the sheet's mean direction, which for the trapezius's
    // ascending part lies along its fibres and laid the strip down them.
    const stripDir = (end: Vtx, prev: Vtx) => {
      const mine = other.filter((x) => x.part === end.part && x.point), fc = mine.length ? mine.reduce((a, x) => add(a, mul(x.p, 1 / mine.length)), [0, 0, 0] as V3) : null;
      const fib = fc ? norm(sub(fc, end.p)) : along;
      const t = sub(end.p, prev.p), q = sub(t, mul(fib, dot(t, fib)));
      if (len(q) > 0.3 * len(t)) return norm(q);
      const c = norm(cross(fib, radial(end.p)));
      return dot(c, t) < 0 ? mul(c, -1) : c;
    };
    if (count(out[0].part) === 1 && out[0].part === 0) out = stripAt(out, true, mul(stripDir(out[0], out[1]), -1), TENDON_STRIP);
    const lastV = out[out.length - 1];
    if (count(lastV.part) === 1 && lastV.part === K - 1) out = stripAt(out, false, stripDir(lastV, out[out.length - 2]), TENDON_STRIP);
    return out;
  };
  oV = strips(oV, iV, !!topo.laminar?.origin);
  iV = strips(iV, oV, !!topo.laminar?.insertion);
  const oE = measureEdge(oV, K, !!topo.laminar?.origin), iE = measureEdge(iV, K, !!topo.laminar?.insertion);

  // ---- the parts' shares of the width: by the length of their edges (origin, and half the insertion), none under 15%
  const partLen = (e: Edge, k: number) => (Number.isNaN(e.range[k][0]) ? e.L / K : Math.max(0, e.range[k][1] - e.range[k][0]));
  const lens = parts.map((_, k) => partLen(oE, k) + 0.5 * partLen(iE, k) + 1e-4);
  const total = lens.reduce((a, b) => a + b, 0);
  // With every part's volume known (sourced), the shares are the volumes': an even sheet gives each part the width
  // its volume needs; otherwise the edge lengths. (Gluteus maximus: the middle part's attachments span 31 mm of
  // each edge but it holds 37% of the volume; by edge length it was laid 67 mm half-thick.)
  const knownV = parts.map((p) => referenceVolume(rec.id, p));
  const byVol = K > 1 && knownV.every((k) => k && !k.estimated);
  const vt = byVol ? knownV.reduce((a, k) => a + k!.v, 0) : 1;
  const share = (byVol ? knownV.map((k) => k!.v / vt) : lens.map((l) => l / total)).map((x) => Math.max(x, K > 1 ? 0.15 : 1)), sum = share.reduce((a, b) => a + b, 0);
  const spans: Span[] = [];
  // The shares are of the paths (laid evenly by index across the sheet), so each boundary is the contour's U at that
  // fraction of the paths: by U itself, which crowds the paths at the borders, gluteus maximus's middle part (42%)
  // had 3 of 13 paths and was laid 2.2× thick.
  // The fraction is of the thickness-weighted width (the across profile below; the border paths carry none).
  const acrossW = (x: number) => Math.sin((Math.PI / 2) * Math.min(1, (2 * Math.min(x, nu - 1 - x)) / (nu - 1) * 2)) ** ACROSS_POW;
  const W = [0];
  for (let i = 1; i <= 400; i++) W.push(W[i - 1] + acrossW(((i - 0.5) / 400) * (nu - 1)));
  const Uat = (c: number) => {
    let i = 0;
    while (i < 400 && W[i + 1] / W[400] < c) i++;
    const x = ((i + (c * W[400] - W[i]) / (W[i + 1] - W[i] || 1)) / 400) * (nu - 1), m = Math.min(nu - 2, Math.floor(x));
    return U[m] + (U[m + 1] - U[m]) * (x - m);
  };
  let u0 = 0, cum = 0;
  parts.forEach((part, k) => {
    cum += share[k] / sum;
    const u1 = k === K - 1 ? 1 : Uat(cum);
    const tend = (a: Attachment[]) => a.every((x) => x.tissue !== "fleshy");
    spans.push({ part: part.id, arch: part.arch, ...(part.group ? { group: part.group } : {}), u0, u1, pennation: L.spans[k]?.pennation ?? 0, tendinous: [tend(part.origin), tend(part.insertion)] });
    u0 = u1;
  });
  const spanAt = (u: number) => spans.findIndex((s2, k) => u <= s2.u1 || k === spans.length - 1);

  // ---- the insertion's order: reversed against the origin (a twist), or turned to pair untwisted
  // The layout overrides (perPart, converge, blend) apply only to the records in `only` when it is given: the trapezius
  // candidate must not lay the other sheets per part (eleventh pass, GATE.md §0.78).
  const lay: typeof sheetOverride = !sheetOverride.only || sheetOverride.only.includes(rec.id) ? sheetOverride : {};
  const conv = lay.converge ?? ((lay.perPart ?? topo.perPart ?? false) && K > 1);
  const convO = conv ? topo.converge?.origin ?? [] : [], convI = conv ? topo.converge?.insertion ?? [] : [];
  const oPl = placeClosed(oE, spans, spanAt, nu, !!topo.laminar?.origin, convO);
  let iPl = placeClosed(iE, spans, spanAt, nu, !!topo.laminar?.insertion, convI);
  const O = oPl.arc.map((a) => pointOn(oE, a));
  let I = iPl.arc.map((a) => pointOn(iE, a));
  const declared = parts.length === 1 && Math.abs((parts[0].arch as { twist?: { deg: number } }).twist?.deg ?? 0) >= 90;
  const chordO = sub(toU(O[nu - 1]), toU(O[0])), chordI = sub(toU(I[nu - 1]), toU(I[0]));
  const alongU = norm(sub(toU(I[nu >> 1]), toU(O[nu >> 1])));
  const perp = (v: V3, t: V3) => sub(v, mul(t, dot(v, t)));
  let reversed = dot(perp(chordO, alongU), perp(chordI, alongU)) < 0;
  // Several parts (their order is fixed): reversed only where the straight paths in the chart do cross. The chord
  // test alone misreads an insertion edge lying along the fibres (gluteus maximus: Gerdy's tubercle, then the
  // gluteal tuberosity 0.4 m up the thigh) as a reversal, and the turn then swung the sheet through the hip.
  if (K > 1 && reversed) {
    const seg = (j: number) => [toU(O[j]), toU(I[j])] as const;
    const side = (a: V3, b: V3, c: V3) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let crossings = 0;
    for (let a = 0; a < nu; a++) for (let b = a + 1; b < nu; b++) {
      const [p, q] = seg(a), [r, t] = seg(b);
      if (side(p, q, r) * side(p, q, t) < 0 && side(r, t, p) * side(r, t, q) < 0) crossings++;
    }
    reversed = crossings > 0;
  }
  if (K === 1) {
    // One part: its insertion's order is free; turned to pair untwisted, then reversed if the record declares a twist.
    if (reversed !== declared) {
      iE.v.reverse();
      const e2 = measureEdge(iE.v, K, false);
      Object.assign(iE, e2);
      iPl = placeClosed(iE, spans, spanAt, nu, false);
      I = iPl.arc.map((a) => pointOn(iE, a));
    }
    reversed = declared;
  }

  // ---- the chart in the unwrapped coordinates: path by path, with the ribbon's turn where reversed
  const Ou = O.map(toU), Iu = I.map(toU);
  if (sheetOverride.log) sheetOverride.log.push({ id: rec.id, toU, Ou, Iu, O, I, iChain: iE.v.map((v) => [v.label, toU(v.p)]), oChain: oE.v.map((v) => [v.label, toU(v.p)]) });
  const mid = new Float64Array(nu * n1 * 3), init = new Float64Array(nu * n1 * 3);
  const put = (a: Float64Array, j: number, s: number, p: V3) => a.set(p, (j * n1 + s) * 3);
  const get = (a: Float64Array, j: number, s: number): V3 => [a[(j * n1 + s) * 3], a[(j * n1 + s) * 3 + 1], a[(j * n1 + s) * 3 + 2]];
  const Oc = Ou[nu >> 1], Ic = Iu[nu >> 1], T = norm(sub(Ic, Oc));
  const AO = norm(perp(sub(Ou[nu - 1], Ou[0]), T)), NO = cross(T, AO);
  const AI = norm(perp(sub(Iu[nu - 1], Iu[0]), T)), NI = cross(T, AI);
  let phi = Math.atan2(dot(cross(AO, AI), T), dot(AO, AI));
  const deep = sheetOverride.deep?.[rec.id] ?? topo.deep ?? "last";
  if (reversed) {
    // Outward in the unwrapped coordinates is +r (the third). Halfway through the turn the across direction is
    // A(φ/2) = cos(φ/2)·AO + sin(φ/2)·NO; the last edge (+A) passes deep when that points inward.
    const half = (p: number) => Math.sin(p / 2) * NO[2];
    const want = deep === "last" ? -1 : 1;
    if (Math.sign(half(phi)) !== want) phi = phi - 2 * Math.PI * Math.sign(phi);
  }
  const from = reversed ? topo.twistFrom ?? 0.55 : 0;
  const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < nu; j++) {
    const dO = sub(Ou[j], Oc), dI = sub(Iu[j], Ic);
    const xo = dot(dO, AO), yo = dot(dO, NO), zo = dot(dO, T), xi = dot(dI, AI), yi = dot(dI, NI), zi = dot(dI, T);
    for (let s = 0; s < n1; s++) {
      const t = s / ns;
      // Untwisted: each path straight across the chart (corresponding points paired; no frame turn to shear it).
      if (!reversed) { put(init, j, s, fromU(mix(Ou[j], Iu[j], t))); continue; }
      const w = smoothstep(from, 1, t), th = phi * w;
      const A = add(mul(AO, Math.cos(th)), mul(NO, Math.sin(th))), N = cross(T, A);
      const c = mix(Oc, Ic, t), x = xo + (xi - xo) * t, y = yo + (yi - yo) * t, z = zo + (zi - zo) * t;
      const q = add(add(add(c, mul(A, x)), mul(N, y)), mul(T, z));
      put(init, j, s, fromU(q));
    }
    put(init, j, 0, O[j]);
    put(init, j, ns, I[j]);
  }
  const usePlanes = !sheetOverride.noPlanes && (sheetOverride.planes ?? topo.planes ?? true);
  // Per part: the boundaries (each part's last path, shared with the next) stay as laid above, straight in the chart.
  const bounds: number[] = [];
  const perPart = (lay.perPart ?? topo.perPart ?? false) && K > 1 && !reversed;
  if (perPart) {
    for (let k = 0; k + 1 < K; k++) bounds.push(Math.max(...Array.from({ length: nu }, (_, j) => j).filter((j) => spanAt(U[j]) === k)));
    // The boundaries as the whole sheet's relaxation lays them ("relaxed"), or straight in the chart ("straight":
    // the parts then bend away from a straight joint and the normals turn 97–158° across it, §0.70).
    if ((sheetOverride.perPartBounds ?? "relaxed") === "relaxed") relaxChart(init, nu, n1, toU, fromU);
    // Blended joins (eleventh pass, GATE.md §0.77): the whole sheet's relaxed chart, to which the paths next to each
    // boundary are drawn back after the parts are laid, so a part's direction turns into its neighbour's over
    // B paths each side rather than at one held path.
    const B = lay.blend ?? topo.blend ?? 0;
    let whole: Float64Array | null = null;
    if (B > 0) { whole = Float64Array.from(init); if ((sheetOverride.perPartBounds ?? "relaxed") !== "relaxed") relaxChart(whole, nu, n1, toU, fromU); }
    const edges = [0, ...bounds, nu - 1];
    for (let k = 0; k < K; k++) {
      const ja = edges[k], jb = edges[k + 1];
      if (jb - ja < 2) continue;
      const sub2 = pathsOf(init, n1, ja, jb), m = jb - ja + 1;
      relaxChart(sub2, m, n1, toU, fromU);
      if (usePlanes) planeStations(sub2, m, n1, (j) => j === 0 || j === m - 1);
      putPaths(init, sub2, n1, ja, jb);
    }
    // blendTaper (twelfth pass, GATE.md §0.83; experimental): the blend full over the origin half, where the parts lie
    // edge to edge, falling to none at the insertion, where they are apart (the whole sheet's chart carries the
    // one-chart convergence hook there, §0.83).
    const taper = (s: number) => (!lay.blendTaper || s <= ns / 2 ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (s - ns / 2)) / (ns / 2)));
    if (whole) for (const bj of bounds) for (let j = Math.max(1, bj - B); j <= Math.min(nu - 2, bj + B); j++) {
      for (let s = 0; s < n1; s++) {
        const w = (1 - Math.abs(j - bj) / (B + 1)) * taper(s);
        for (let q = (j * n1 + s) * 3; q < (j * n1 + s + 1) * 3; q++) init[q] = w * whole[q] + (1 - w) * init[q];
      }
    }
  } else {
    if (!reversed) relaxChart(init, nu, n1, toU, fromU);
    if (usePlanes) planeStations(init, nu, n1);
  }
  mid.set(init);

  // ---- pins: every point on an edge (exactly), and the cover points (the deep face on them)
  const pins: Pin[] = [], labels: string[] = [];
  for (const [pl, e, s] of [[oPl, oE, 0], [iPl, iE, ns]] as const) {
    for (const [j, a] of pl.taken) {
      const v = e.v.find((x, i) => x.point && Math.abs(e.arc[i] - a) < 1e-9)!;
      pins.push({ node: j * n1 + s, p: v.p, deep: false });
      labels.push(v.label);
    }
  }
  const coverPts = [...oP.cover, ...iP.cover, ...oPl.missed.map((v) => ({ p: v.p, label: v.label })), ...iPl.missed.map((v) => ({ p: v.p, label: v.label }))];
  const taken = new Set(pins.map((p) => p.node));
  for (const c of coverPts) {
    let best = -1, bd = Infinity;
    for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) {
      const d = dist(get(init, j, s), c.p);
      if (d < bd && !taken.has(j * n1 + s)) { bd = d; best = j * n1 + s; }
    }
    if (best < 0) continue;
    taken.add(best);
    pins.push({ node: best, p: c.p, deep: true });
    labels.push(c.label);
  }
  const pinAt = new Map(pins.map((p) => [p.node, p]));
  const held = heldBy(pins, nu, n1);

  // ---- normals: along × across, central differences
  const normal = new Float64Array(nu * n1 * 3);
  const endRule = sheetOverride.endNormals ?? topo.endNormals ?? true;
  const normalsOf = () => {
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      const ds = sub(get(mid, j, Math.min(ns, s + 1)), get(mid, j, Math.max(0, s - 1)));
      const du = sub(get(mid, Math.min(nu - 1, j + 1), s), get(mid, Math.max(0, j - 1), s));
      let n = cross(ds, du);
      if (len(n) < 1e-12) n = s > 0 ? get(normal, j, s - 1) : [0, 0, 1];
      normal.set(norm(n), (j * n1 + s) * 3);
    }
    // The end rows take the next station's normal: their one-sided differences along an irregular attachment line
    // turned 35–60° from it (serratus anterior), and the two faces of the thin end quads crossed over.
    if (endRule) for (let j = 0; j < nu; j++) { normal.set(get(normal, j, 1), j * n1 * 3); normal.set(get(normal, j, ns - 1), (j * n1 + ns) * 3); }
  };
  // Which face is superficial: the one whose normal points away from the axis, over the belly.
  const outerOf = () => {
    let a = 0;
    for (let j = 1; j < nu - 1; j++) for (let s = Math.floor(n1 * 0.2); s < n1 * 0.8; s++) a += dot(get(normal, j, s), radial(get(mid, j, s)));
    return (a < 0 ? -1 : 1) as 1 | -1;
  };

  // ---- thickness
  const half = new Float64Array(nu * n1), prof = new Float64Array(nu * n1);
  // Across: nearly even, thin at the two borders (the paths are evenly spaced, by index).
  const across = (j: number) => (j === 0 || j === nu - 1 ? 0 : Math.sin((Math.PI / 2) * Math.min(1, (2 * Math.min(j, nu - 1 - j)) / (nu - 1) * 2)) ** ACROSS_POW);
  const known = parts.map((p) => referenceVolume(rec.id, p));
  for (let j = 0; j < nu; j++) {
    const a = flesh[2 * j], b = flesh[2 * j + 1], arch = spans[spanAt(U[j])].arch;
    for (let s = 0; s < n1; s++) {
      const t = (s / ns - a) / (b - a || 1), bp = bellyProfile(arch.type === "convergent" ? arch : { type: "flat" } as never, t);
      prof[j * n1 + s] = s === 0 || s === ns ? 0 : bp * across(j);
    }
  }
  // Each part's thickness for its own volume (its share of the target over its share of the area).
  const partScale = new Float64Array(K).fill(1);
  const cellArea = (j: number, s: number) => len(cross(sub(get(mid, j + 1, s), get(mid, j, s)), sub(get(mid, j, s + 1), get(mid, j, s))));
  const fitParts = () => {
    if (K < 2 || !known.every((k) => k)) return;
    const area = new Float64Array(K);
    for (let j = 0; j + 1 < nu; j++) for (let s = 0; s + 1 < n1; s++) area[spanAt((U[j] + U[j + 1]) / 2)] += cellArea(j, s) * (prof[j * n1 + s] + prof[(j + 1) * n1 + s]) / 2;
    const tot = known.reduce((x, k) => x + k!.v, 0), atot = area.reduce((x, y) => x + y, 0);
    for (let k = 0; k < K; k++) partScale[k] = area[k] > 0 ? (known[k]!.v / tot) / (area[k] / atot) : 1;
  };
  let target = L.target;
  if (!target) {
    const tMean = ESTIMATED_THICKNESS[rec.id]?.v ?? ESTIMATED_THICKNESS[`*${spans[0].arch.type}`].v;
    let area = 0;
    for (let j = 0; j + 1 < nu; j++) for (let s = 0; s + 1 < n1; s++) if (s / ns >= fleshMid[0] && s / ns <= fleshMid[1]) area += cellArea(j, s);
    target = area * tMean * 0.8 * (L.opts.volume ?? 1);
  }
  let bendCapped = 0, squeezed = 0;
  const cap = new Float64Array(nu * n1).fill(Infinity);
  const bendCaps = () => {
    cap.fill(Infinity);
    for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) {
      const p = get(mid, j, s), n = get(normal, j, s);
      let R = Infinity;
      for (const [a, b] of [[get(mid, j, s - 1), get(mid, j, s + 1)], ...(j > 0 && j < nu - 1 ? [[get(mid, j - 1, s), get(mid, j + 1, s)]] : [])] as [V3, V3][]) {
        const h = Math.abs(dot(sub(mix(a, b, 0.5), p), n)), d = (dist(a, p) + dist(b, p)) / 2;
        if (h > 1e-9) R = Math.min(R, (d * d) / (2 * h));
      }
      cap[j * n1 + s] = BEND_SHARE * R;
    }
    // The normals' turn between neighbours: along a step of length L the faces advance L ± h·(Δn·t), so a face runs
    // backwards where h·|Δn·t| > L, although the mid-surface is straight (gluteus maximus at its origin: 2 mm steps,
    // the normal turning 40°, 10 mm thick).
    if (sheetOverride.turnCap ?? true) for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      for (const [j2, s2] of [[j, s + 1], [j + 1, s]] as const) {
        if (j2 >= nu || s2 > ns || ((j2 !== j) && (j === 0 || j2 === nu - 1))) continue;
        const a = get(mid, j, s), b = get(mid, j2, s2), L = dist(a, b);
        if (L < 1e-9) continue;
        const t = mul(sub(b, a), 1 / L), dn = Math.abs(dot(sub(get(normal, j2, s2), get(normal, j, s)), t));
        if (dn < 1e-9) continue;
        const c = (BEND_SHARE * L) / dn;
        for (const i of [j * n1 + s, j2 * n1 + s2]) if (c < cap[i]) cap[i] = c;
      }
    }
  };
  const room = new Float64Array(nu * n1).fill(Infinity);
  // Only for the last fit, on the surface as it finally lies: the drape rounds are laid as before.
  let flushNow = false, statsNow = false;
  const setHalf = (k0: number) => {
    bendCapped = 0;
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      const i = j * n1 + s;
      let h = s === 0 || s === ns ? END_H : Math.max(k0 * partScale[spanAt(U[j])] * prof[i], TENDON_H * across(j), END_H);
      if (h > cap[i]) { h = Math.max(END_H, cap[i]); bendCapped++; }
      if (h > room[i]) h = Math.max(END_H, room[i]);
      half[i] = h;
    }
    // Thickness may change by at most SLOPE per unit distance between neighbouring nodes: lowered only (every cap
    // still holds), so a single capped node no longer stands beside one at full thickness (gluteus maximus over the
    // sacrum alternated 5 and 40 mm node to node, and the two faces crossed).
    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (const dir of [1, -1]) for (let jj = 0; jj < nu; jj++) for (let ss = 0; ss < n1; ss++) {
        const j = dir > 0 ? jj : nu - 1 - jj, s = dir > 0 ? ss : ns - ss, i = j * n1 + s;
        for (const [dj, ds] of [[-dir, 0], [0, -dir]]) {
          const j2 = j + dj, s2 = s + ds;
          // The side margins are thin by construction and do not limit their neighbours; the ends do, so the sheet
          // tapers into its attachment lines (serratus anterior: full thickness one station from a skewed end line
          // crossed the faces of neighbouring paths there).
          if (j2 < 1 || j2 >= nu - 1 || j < 1 || j >= nu - 1 || s < 1 || s >= ns) continue;
          const lim = half[j2 * n1 + s2] + SLOPE * dist(get(mid, j, s), get(mid, j2, s2));
          if (half[i] > lim + 1e-9) { half[i] = lim; changed = true; }
        }
      }
      if (!changed) break;
    }
    // The warp floor: each quad's corners together at least as thick as its warp (raised only, never at the side
    // margins, which the mesh draws on the mid-surface).
    // Never above the bend limit (the deep face folds along the length there instead: gluteus maximus over the ilium).
    // "scaled" (twelfth pass, an A/B only): the floor bounded by the fitted thickness alone (FLOOR_TIMES ×), without the
    // absolute FLOOR_ADD that the volume fit cannot lower.
    const floorMode = sheetOverride.warpFloor ?? true;
    const before = half.slice(), ceil = (i: number) => Math.max(before[i], Math.min(cap[i], floorMode === "scaled" ? before[i] * FLOOR_TIMES : Math.max(before[i] * FLOOR_TIMES, before[i] + FLOOR_ADD)));
    const stats = statsNow ? sheetOverride.floorStats : undefined;
    const quadCrosses = (j: number, s: number) => {
      const c = [[j, s], [j + 1, s], [j, s + 1], [j + 1, s + 1]] as const;
      const h = c.map(([jj, ss]) => (jj > 0 && jj < nu - 1 ? half[jj * n1 + ss] : 0));
      const T = (k: number) => add(get(mid, c[k][0], c[k][1]), mul(get(normal, c[k][0], c[k][1]), h[k]));
      const Bt = (k: number) => add(get(mid, c[k][0], c[k][1]), mul(get(normal, c[k][0], c[k][1]), -h[k]));
      const top: Tri[] = [[T(0), T(2), T(1)], [T(1), T(2), T(3)]], bot: Tri[] = [[Bt(1), Bt(3), Bt(0)], [Bt(0), Bt(3), Bt(2)]];
      return top.some((x) => bot.some((y) => trisCross(x, y)));
    };
    let crossNoFloor = 0;
    if (stats) for (let j = 0; j + 1 < nu; j++) for (let s = 0; s < ns; s++) if (quadCrosses(j, s)) crossNoFloor++;
    if (floorMode) for (let pass = 0; pass < 6; pass++) {
      let raised = false;
      for (let j = 0; j + 1 < nu; j++) for (let s = 0; s < ns; s++) {
        const c = [[j, s], [j + 1, s], [j, s + 1], [j + 1, s + 1]] as const;
        const n = norm(c.reduce<V3>((a, [jj, ss]) => add(a, get(normal, jj, ss)), [0, 0, 0]));
        // The faces as the mesh draws them (meshOf: each corner along its own normal, the margins on the mid-surface;
        // the top quad split 1–2, the bottom 0–3): raised until no top triangle crosses a bottom one.
        const live = [0, 1, 2, 3].filter((k) => c[k][0] > 0 && c[k][0] < nu - 1);
        if (!live.length) continue;
        void n;
        for (let step = 0; step < 12; step++) {
          const h = c.map(([jj, ss]) => (jj > 0 && jj < nu - 1 ? half[jj * n1 + ss] : 0));
          const T = (k: number) => add(get(mid, c[k][0], c[k][1]), mul(get(normal, c[k][0], c[k][1]), h[k]));
          const Bt = (k: number) => add(get(mid, c[k][0], c[k][1]), mul(get(normal, c[k][0], c[k][1]), -h[k]));
          const top: Tri[] = [[T(0), T(2), T(1)], [T(1), T(2), T(3)]], bot: Tri[] = [[Bt(1), Bt(3), Bt(0)], [Bt(0), Bt(3), Bt(2)]];
          if (!top.some((x) => bot.some((y) => trisCross(x, y)))) break;
          let moved = false;
          for (const k of live) {
            const i = c[k][0] * n1 + c[k][1], v = Math.min(ceil(i), half[i] * 1.15 + WARP_GAP);
            if (v > half[i] + 1e-9) { half[i] = v; moved = true; }
          }
          if (!moved) break;
          raised = true;
        }
        raised = true;
      }
      if (!raised) break;
    }
    if (stats) {
      let raisedQ = 0, still = 0;
      const raisedAt: FloorStats["raisedAt"] = [];
      for (let j = 0; j + 1 < nu; j++) for (let s = 0; s < ns; s++) {
        const corners = [[j, s], [j + 1, s], [j, s + 1], [j + 1, s + 1]];
        if (corners.some(([jj, ss]) => half[jj * n1 + ss] > before[jj * n1 + ss] + 1e-9)) raisedQ++;
        if (quadCrosses(j, s)) still++;
      }
      for (let j = 1; j < nu - 1; j++) for (let s = 0; s < n1; s++) {
        const i = j * n1 + s;
        if (half[i] <= before[i] + 1e-9) continue;
        // The node's worst neighbouring quad: its warp, and that against its mean edge.
        let warp = 0, per = 0;
        for (const [j0, s0] of [[j - 1, s - 1], [j, s - 1], [j - 1, s], [j, s]]) {
          if (j0 < 0 || s0 < 0 || j0 + 1 >= nu || s0 + 1 > ns) continue;
          const p00 = get(mid, j0, s0), p10 = get(mid, j0 + 1, s0), p01 = get(mid, j0, s0 + 1), p11 = get(mid, j0 + 1, s0 + 1);
          const n = norm(add(add(get(normal, j0, s0), get(normal, j0 + 1, s0)), add(get(normal, j0, s0 + 1), get(normal, j0 + 1, s0 + 1))));
          const w = Math.abs(dot(sub(add(p00, p11), add(p10, p01)), n)) / 2, e = (dist(p00, p10) + dist(p01, p11) + dist(p00, p01) + dist(p10, p11)) / 4;
          if (w > warp) { warp = w; per = w / (e || 1); }
        }
        raisedAt.push({ j, s, addMm: (half[i] - before[i]) * 1000, warpMm: warp * 1000, warpPerEdge: per });
      }
      sheetOverride.floorStats![rec.id] = {
        nodes: (nu - 2) * n1, raised: raisedAt.length, before: Array.from(before), after: Array.from(half),
        volBefore: volumeOf(mid, normal, before, nu, n1), volAfter: volumeOf(mid, normal, half, nu, n1), target,
        quadsRaised: raisedQ, quadsStillCrossing: still, quadsCrossingNoFloor: crossNoFloor, raisedAt,
      };
    }
    // The end rows flush on the bone as settling will leave them (its flushEnd rule, the same margin), before the
    // volume is fitted: the warp floor raised end nodes lying in bone (trapezius: one to 4 mm), the fit counted them,
    // and settling then thinned them to 0.01 mm, 3.3% of the volume (tenth pass, GATE.md §0.69; fixed §0.75).
    if (flushNow) for (let j = 0; j < nu; j++) for (const s of [0, ns]) { const i = j * n1 + s; half[i] = flushHalf(ob, mid, normal, i, half[i], SETTLE_MARGIN); }
  };

  // ---- drape: out along the normal to clear the bone beneath (and below the bone above), smoothed over the chart
  const D = new Float64Array(nu * n1 * 3);
  // Sphere-traced: the first surface along a ray from p (t ≥ 0), within DEPTH.
  const firstHit = (p: V3, d: V3): number => {
    let t = 0;
    for (let it = 0; it < 200 && t < DEPTH; it++) {
      const q = add(p, mul(d, t)), x = ob.dist(q[0], q[1], q[2]);
      if (x < 0.0002) return t;
      t += Math.max(x * 0.9, 0.0002);
    }
    return Infinity;
  };
  const exitUp = (p: V3, d: V3): number => {
    for (let t = 0.0005; t < DEPTH; t += 0.0005) { const q = add(p, mul(d, t)); if (ob.dist(q[0], q[1], q[2]) >= 0) return t; }
    return DEPTH;
  };
  let outer: 1 | -1 = 1;
  let edgeMoved = 0;
  const pushOut = (final: boolean) => {
    squeezed = 0;
    if (sheetOverride.noDrape) return;
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      const i = j * n1 + s, o = i * 3;
      const pin = pinAt.get(i);
      if (pin) {
        if (pin.deep) { const n = get(normal, j, s), t = add(pin.p, mul(n, half[i] * outer)); for (let c = 0; c < 3; c++) D[o + c] = t[c] - init[o + c]; }
        continue;
      }
      const p = add(get(init, j, s), [D[o], D[o + 1], D[o + 2]] as V3);
      let n = mul(get(normal, j, s), outer);
      if (dot(n, radial(p)) < -0.2) n = mul(n, -1);
      const h = half[i], need = h + GAP;
      let move = 0;
      const d0 = ob.dist(p[0], p[1], p[2]);
      // endNearest (twelfth pass, GATE.md §0.84; experimental): an end node that starts in bone leaves by the nearest
      // surface. Along the normal it can cross the whole bone (latissimus: the insertion chord lies 0.3–2.7 mm in the
      // humerus and six end nodes came out ~21 mm away, behind the shaft).
      if (d0 < 0 && lay.endNearest && (s === 0 || s === ns)) {
        let q = p;
        for (let it = 0; it < 8; it++) { const x = ob.dist(q[0], q[1], q[2]); if (x >= need) break; const g = ob.away(q); if (len(g) === 0) break; q = add(q, mul(g, need - x)); }
        for (let c = 0; c < 3; c++) D[o + c] += q[c] - p[c];
        if (final) edgeMoved = Math.max(edgeMoved, Math.hypot(D[o], D[o + 1], D[o + 2]));
        continue;
      }
      if (d0 < 0) move = exitUp(p, n) + need;
      else {
        const below = firstHit(p, mul(n, -1)), above = firstHit(p, n);
        if (below < need) move = need - below;
        if (above - move < need) {
          // Between two bones: midway, and no thicker than the room.
          if (below + above < 2 * need) { move = (above - below) / 2; squeezed++; if (final) room[i] = Math.max(END_H, (below + above) / 2 - GAP); }
          else move = Math.min(move, above - need);
        }
      }
      // And each face clear of the nearest bone, whichever way it lies.
      for (const sg of [1, -1]) {
        const q = add(add(p, mul(n, move)), mul(n, sg * h)), x = ob.dist(q[0], q[1], q[2]);
        if (x < GAP && (s === 0 || s === ns || sg < 0)) { const g = ob.away(q); if (len(g) > 0) { const m = (GAP - x); for (let c = 0; c < 3; c++) D[o + c] += g[c] * m; } }
      }
      for (let c = 0; c < 3; c++) D[o + c] += n[c] * move;
      if ((s === 0 || s === ns) && final) edgeMoved = Math.max(edgeMoved, Math.hypot(D[o], D[o + 1], D[o + 2]));
    }
  };
  // Each neighbour weighted by 1/(its spacing)² in the laid chart: where the paths run 1 mm apart (a tendon strip)
  // and the stations 5 mm, the push evens out across far more than along, so the strip is not crumpled.
  const wNb = new Float64Array(nu * n1 * 4);
  for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
    const i = j * n1 + s, p = get(init, j, s);
    const w = (jj: number, ss: number) => (jj < 0 || jj >= nu || ss < 0 || ss > ns ? 0 : 1 / Math.max(1e-8, dist(p, get(init, jj, ss)) ** 2));
    wNb.set([w(j, s - 1), w(j, s + 1), w(j - 1, s), w(j + 1, s)], i * 4);
  }
  const smoothD = () => {
    if (sheetOverride.noDrape) return;
    const nx = new Float64Array(D);
    for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) {
      const i = j * n1 + s;
      if (pinAt.has(i)) continue;
      const nb = [i - 1, i + 1, i - n1, i + n1], wt = wNb.subarray(i * 4, i * 4 + 4);
      let W = 0;
      for (let k = 0; k < 4; k++) W += wt[k];
      for (let c = 0; c < 3; c++) {
        let a = 0;
        for (let k = 0; k < 4; k++) if (wt[k] > 0) a += wt[k] * D[nb[k] * 3 + c];
        nx[i * 3 + c] = D[i * 3 + c] * (1 - SMOOTH) + (a / W) * SMOOTH;
      }
    }
    D.set(nx);
  };
  const apply = () => { for (let k = 0; k < mid.length; k++) mid[k] = init[k] + D[k]; for (const p of pins) if (!p.deep) mid.set(p.p, p.node * 3); };
  // The drape's last steps as an upper envelope: smoothed, but no node lower (along its normal) than its push put
  // it, so a bump lifts its neighbours rather than standing alone (the bend limit then caps the thickness there:
  // gluteus maximus over the ilium had caps of 7–9 mm beside 60).
  const envelope = (iters: number) => {
    if (sheetOverride.noDrape || sheetOverride.noEnvelope || !(sheetOverride.envelope ?? topo.envelope ?? true)) return;
    for (let it = 0; it < iters; it++) {
      pushOut(false);
      const Dp = D.slice();
      smoothD();
      for (let j = 0; j < nu; j++) for (let s2 = 0; s2 < n1; s2++) {
        const i = j * n1 + s2, o = i * 3, n = mul(get(normal, j, s2), outer);
        const up = (Dp[o] - D[o]) * n[0] + (Dp[o + 1] - D[o + 1]) * n[1] + (Dp[o + 2] - D[o + 2]) * n[2];
        if (up > 0) for (let c = 0; c < 3; c++) D[o + c] += n[c] * up;
      }
      // A deep pin (an attachment under the belly) draws the sheet down round it smoothly, not one node alone
      // (gluteus maximus's sacrotuberous origin creased the sheet 110°).
      for (const pin of pins) {
        if (!pin.deep) continue;
        const pj = Math.floor(pin.node / n1), ps = pin.node % n1, Dp: V3 = [D[pin.node * 3], D[pin.node * 3 + 1], D[pin.node * 3 + 2]];
        for (let j = 0; j < nu; j++) for (let s2 = 1; s2 < ns; s2++) {
          const i = j * n1 + s2;
          if (i === pin.node || pinAt.has(i)) continue;
          const d = dist(get(mid, j, s2), get(mid, pj, ps));
          if (d >= PIN_SPREAD) continue;
          // Toward the pin's own displacement along this node's normal, where the pin lies deeper.
          const n = mul(get(normal, j, s2), outer), a = dot(sub(Dp, [D[i * 3], D[i * 3 + 1], D[i * 3 + 2]] as V3), n);
          if (a >= 0) continue;
          const w = (1 - (d / PIN_SPREAD) ** 2) ** 2;
          for (let c = 0; c < 3; c++) D[i * 3 + c] += n[c] * a * w;
        }
      }
      apply(); normalsOf();
    }
  };

  let k0 = 0.004, volume = 0;
  // The scale for the volume, the surface held.
  const fitVolume = (round: number) => {
    let power = 1, kLast = 0, vLast = 0;
    for (let it = 0; it < 12; it++) {
      setHalf(k0);
      volume = volumeOf(mid, normal, half, nu, n1);
      if (sheetOverride.log) sheetOverride.log.push({ iter: rec.id, round, it, k0, vol: volume / target });
      if (Math.abs(volume / target - 1) < 0.003) break;
      if (kLast > 0 && Math.abs(Math.log(k0 / kLast)) > 1e-4 && volume > 0 && vLast > 0) power = Math.min(2, Math.max(0.3, Math.log(volume / vLast) / Math.log(k0 / kLast)));
      kLast = k0; vLast = volume;
      k0 *= Math.min(3, Math.max(0.33, (target / Math.max(volume, 1e-12)) ** (1 / power)));
    }
  };
  apply(); normalsOf(); outer = outerOf();
  for (let round = 0; round < ROUNDS; round++) {
    setHalf(k0);
    for (let it = 0; it < DRAPE; it++) {
      pushOut(false); apply(); normalsOf();
      if (it < DRAPE - 1) { smoothD(); apply(); normalsOf(); }
    }
    envelope(ENVELOPE);
    pushOut(true); apply(); normalsOf();
    if (round === 0) fitParts();
    bendCaps();
    fitVolume(round);
  }
  // Last: the surface clear for the final thickness, the bend limit on it as it is, then the volume measured.
  setHalf(k0);
  envelope(ENVELOPE);
  pushOut(true); apply(); normalsOf();
  // The end zones laid straight, row by row, between the attachment row and the first interior row: each path keeps
  // its share of the way, so the order across the sheet at the attachment carries into the belly without crossing.
  const E = sheetOverride.endBlend ?? topo.endBlend ?? 0;
  if (E > 0) {
    for (const [s0, s1, dir] of [[0, E + 1, 1], [ns, ns - E - 1, -1]] as const) {
      for (let j = 0; j < nu; j++) {
        const a = get(mid, j, s0), b = get(mid, j, s1);
        const L: number[] = [0];
        for (let k = 1; k <= E + 1; k++) L.push(L[k - 1] + dist(get(mid, j, s0 + dir * (k - 1)), get(mid, j, s0 + dir * k)));
        for (let k = 1; k <= E; k++) put(mid, j, s0 + dir * k, mix(a, b, L[k] / (L[E + 1] || 1)));
      }
    }
    normalsOf();
  }
  // The volume refitted on the surface as it now stands (the last clearance moved it after the rounds' fit:
  // gluteus maximus ended at 0.920 of its target), the bend limit included.
  flushNow = sheetOverride.flushEnds ?? true;
  bendCaps(); fitVolume(ROUNDS);
  statsNow = true;
  setHalf(k0);
  statsNow = false;
  volume = volumeOf(mid, normal, half, nu, n1);
  if (sheetOverride.log) sheetOverride.log.push({ thick: rec.id, k0, partScale: [...partScale], prof: [...prof], cap: [...cap], spanJ: Array.from({ length: nu }, (_, j) => spanAt(U[j])) });

  // ---- the report
  const inBone = [...oP.lists.flat(), ...iP.lists.flat()].flatMap((l) => l.pts.map((p, q) => ({ label: `${l.label}.${q}`, d: ob.exact(p[0], p[1], p[2]) })))
    .concat([...oP.cover, ...iP.cover].map((c) => ({ label: c.label, d: ob.exact(c.p[0], c.p[1], c.p[2]) })))
    .concat([...oP.apo, ...iP.apo].map((x) => ({ label: `${x.label}.0`, d: ob.exact(x.fixed[0], x.fixed[1], x.fixed[2]) })))
    .filter((x) => x.d < 0).map((x) => ({ label: x.label, depthMm: +(-x.d * 1000).toFixed(2) }));
  const belly = parts.length > 1 ? rec.id : parts[0].id;
  sheetDiag.push({
    id: rec.id, belly, side, axis: topo.axis, originChain: oE.v.map((v) => v.label), insertionChain: iE.v.map((v) => v.label),
    cover: pins.filter((p) => p.deep).map((p) => labels[pins.indexOf(p)]), missed: [...oPl.missed, ...iPl.missed].map((v) => v.label),
    reversed, twistDeg: reversed ? +((phi * 180) / Math.PI).toFixed(1) : 0, deep: reversed ? deep : "", boundaries: bounds, squeezed, bendCapped, edgeMovedMm: +(edgeMoved * 1000).toFixed(2),
    pointsInBone: inBone, volume, target, scale: k0,
    aponeuroses: [...oP.apo, ...iP.apo].map((x) => ({ ...x, lengthMm: +(dist(x.fixed, mix(x.junction[0], x.junction[1], 0.5)) * 1000).toFixed(1) })),
  });

  // Flesh as the paths are now laid (unchanged from the record: the layout keeps each path's ends).
  return { id: rec.id, belly, side, nu, ns, mid, normal, outer, half, flesh, spans, target, estimated: L.estimated || !L.target, volume, pins, hold: held.reach, ...(endRule ? { endNormals: "inner" as const } : {}) };
}
