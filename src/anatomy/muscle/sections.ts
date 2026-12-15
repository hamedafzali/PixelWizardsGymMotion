import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { add, cross, dist, dot, len, mix, mul, norm, sub } from "../../vec.js";
import { ESTIMATED_THICKNESS } from "../reference/muscles/volume.js";
import type { Architecture, MusclePart, MuscleRecord } from "../reference/muscles/types.js";
import type { Obstacles } from "./obstacles.js";
import { ASPECT, CONTOUR_AREA, GAP, NARROWING, U, V, at, bellyProfile, heldBy, smooth, volumeOf, type Ends, type FieldOptions, type MuscleField, type Pin, type Span } from "./fascicles.js";

// Seventh-pass candidate (GATE.md §0.44, scratch only): sections built in the muscle's own "tube" coordinates.
// The baseline wraps each path in 3D on its own, which lets neighbouring paths cross (the sixth pass's main
// defect: crossed rungs at build). Here
//   1. a spine runs from the origin's middle to the insertion's middle, wrapped clear of what lies beneath and
//      smoothed: it is a coordinate system only, never the muscle's surface;
//   2. a rotation-minimising frame (T along, A across, N = T × A) runs along it, turned from the origin's edge to
//      the insertion's edge gradually (a declared twist, the latissimus's, weighted toward the insertion);
//   3. each path is laid out in (σ along, x across): σ goes monotonically from its own origin to its own insertion,
//      x is kept in order across, so sections can't cross or turn over in that plane by construction;
//   4. its height (along N) is a taut string over what lies beneath, kept a half thickness clear, moved only
//      along N, so the order across set in 3 survives;
//   5. the ends are the attachments' own points; a point end is a short tendon strip across it (the middle path
//      on the point), not every path collapsed onto one point; an end station is thin (END_H), not scaled away;
//   6. thickness from the architecture's profile, held inside the discrete offset limit of both directions
//      (finite: a straight rung gets a large finite limit), the volume reached by a secant on its scale.

/** Points on the spine (authored). */
const M = 64;
/** Of the room the bend allows, how much the thickness may take (authored). */
const BEND_SHARE = 0.7;
/** Half thickness at an end station, m (authored: an end lies on the bone, ≤ 0.05 mm). */
const END_H = 0.00005;
/** The bend limit where a rung or a path is straight, m (authored: finite, so nothing is unbounded). */
const STRAIGHT = 0.05;
/** How round the section's contour is, by architecture: the power on V (authored; 1 is the baseline's superellipse). */
const CONTOUR_POW: Record<Architecture["type"], number> = { fusiform: 1, strap: 0.6, flat: 0.5, convergent: 0.7, unipennate: 0.85, bipennate: 0.85, multipennate: 0.85 };
/** Height search: step and farthest, m (authored). */
const SCAN = 0.0005, DEPTH = 0.04;
const PROBE = 0.006;
/** Stations over which a sheet goes from its clean edge to the attachment's own points (authored). */
const END_RAMP = 4;
/** Rounds of smoothing the way up across a sheet (authored). */
const SHEET_SMOOTH = 12;
/** Most a section may lean along the muscle, Δσ over Δx between neighbouring paths (authored: 1, 45°). */
const SLOPE = 1;
const HOLD_REACH = 4;
const wendland = (d: number) => { const r = d / HOLD_REACH; return r >= 1 ? 0 : (1 - r) ** 4 * (4 * r + 1); };

export interface Layout {
  rec: MuscleRecord; parts: MusclePart[]; sk: Skeleton; side: 0 | 1; ob: Obstacles; opts: FieldOptions;
  nu: number; ns: number; ends: Ends[]; spans: Span[]; spanAt: (u: number) => number; arch: Architecture;
  pins: Pin[]; cover: V3[]; tO: Float64Array; tI: Float64Array; flesh: Float64Array; fleshMid: [number, number];
  target: number; estimated: boolean; pointEnd: boolean[];
}

/** What the construction did to one field (read by the stage tool). */
export interface SectionDiag {
  id: string; side: number; twistDeg: number; declaredDeg: number; reversed: boolean; shear: number;
  invertedCells: number; endInverted: number; rounds?: number; mode?: string; capped: number; volumeShort: number; spine: number; superficial: number;
}
export const sectionDiag: SectionDiag[] = [];

class Tube {
  cum: number[] = [];
  L = 0;
  constructor(readonly C: V3[], readonly T: V3[], readonly A: V3[]) {
    let s = 0;
    C.forEach((p, i) => { if (i) s += dist(C[i - 1], p); this.cum.push(s); });
    this.L = s;
  }
  frame(sg: number): { c: V3; t: V3; a: V3; n: V3 } {
    const { C, T, A, cum } = this, m = C.length;
    let c: V3, t: V3, a: V3;
    if (sg <= 0) { c = add(C[0], mul(T[0], sg)); t = T[0]; a = A[0]; }
    else if (sg >= this.L) { c = add(C[m - 1], mul(T[m - 1], sg - this.L)); t = T[m - 1]; a = A[m - 1]; }
    else {
      let i = 0;
      while (i < m - 2 && cum[i + 1] < sg) i++;
      const w = (sg - cum[i]) / (cum[i + 1] - cum[i] || 1);
      c = mix(C[i], C[i + 1], w); t = norm(mix(T[i], T[i + 1], w)); a = mix(A[i], A[i + 1], w);
    }
    a = norm(sub(a, mul(t, dot(a, t))));
    return { c, t, a, n: cross(t, a) };
  }
  project(p: V3): [number, number, number] {
    const { C, cum } = this, m = C.length;
    let best = Infinity, sg = 0;
    for (let i = 0; i + 1 < m; i++) {
      const d = sub(C[i + 1], C[i]), l2 = dot(d, d) || 1e-18;
      let u = dot(sub(p, C[i]), d) / l2;
      if (i > 0) u = Math.max(0, u);
      if (i < m - 2) u = Math.min(1, u);
      const q = add(C[i], mul(d, u)), e = dist(p, q);
      if (e < best) { best = e; sg = cum[i] + u * Math.sqrt(l2); }
    }
    const f = this.frame(sg), r = sub(p, f.c);
    return [sg, dot(r, f.a), dot(r, f.n)];
  }
  point(sg: number, x: number, y: number): V3 {
    const f = this.frame(sg);
    return add(f.c, add(mul(f.a, x), mul(f.n, y)));
  }
}

const angleIn = (v: V3, r: V3, t: V3) => Math.atan2(dot(v, cross(t, r)), dot(v, r));
const wrapPi = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };

export function sectionField(L: Layout): MuscleField {
  const { rec, parts, ob, opts, nu, ns, ends, spans, spanAt, arch, cover, tO, tI, flesh, fleshMid, pointEnd } = L;
  const n1 = ns + 1;
  let target = L.target;
  const pins: Pin[] = L.pins.map((p) => ({ ...p }));
  const diag: SectionDiag = { id: rec.id, side: L.side, twistDeg: 0, declaredDeg: 0, reversed: false, shear: 0, invertedCells: 0, endInverted: 0, capped: 0, volumeShort: 0, spine: 0, superficial: 1 };

  // ---- the end points of each path: the attachments' own (as the baseline's straight core starts)
  const O: V3[] = [], I: V3[] = [];
  for (let j = 0; j < nu; j++) { const k = spanAt(U[j]); O.push(at(ends[k].o, tO[j])); I.push(at(ends[k].i, tI[j])); }
  const pinAt = (node: number) => pins.find((p) => p.node === node && !p.deep);
  for (let j = 0; j < nu; j++) { const a = pinAt(j * n1), b = pinAt(j * n1 + ns); if (a) O[j] = a.p; if (b) I[j] = b.p; }
  const meanOf = (q: V3[]) => mul(q.reduce(add, [0, 0, 0] as V3), 1 / q.length);

  // ---- a first thickness, for the spine's clearance and the first heights
  const Ls = dist(meanOf(O), meanOf(I)) || 0.01;
  const wEnds = Math.max(dist(O[0], O[nu - 1]), dist(I[0], I[nu - 1]));
  const est = target || Ls * Math.max(wEnds, 0.01) * (ESTIMATED_THICKNESS[rec.id]?.v ?? ESTIMATED_THICKNESS[`*${arch.type}`].v);
  const A0 = est / (Ls * Math.max(0.2, fleshMid[1] - fleshMid[0]));
  const hSpindle = Math.sqrt(A0 / (4 * CONTOUR_AREA * ASPECT[arch.type]));
  const h0 = wEnds > ASPECT[arch.type] * 2 * hSpindle ? A0 / (2 * CONTOUR_AREA * wEnds) : hSpindle;

  // ---- 1. the spine
  const a0 = meanOf(O), b0 = meanOf(I);
  const Cs: V3[] = Array.from({ length: M }, (_, i) => mix(a0, b0, i / (M - 1)));
  for (let it = 0; it < 80; it++) for (let i = 1; i < M - 1; i++) {
    Cs[i] = add(Cs[i], mul(sub(mix(Cs[i - 1], Cs[i + 1], 0.5), Cs[i]), 0.6));
    const want = (h0 + GAP) * Math.min(1, Math.min(i, M - 1 - i) / (0.12 * M));
    for (let rep = 0; rep < 2; rep++) {
      const d = ob.dist(Cs[i][0], Cs[i][1], Cs[i][2]);
      if (d >= want) break;
      Cs[i] = add(Cs[i], mul(ob.away(Cs[i]), want - d));
    }
  }
  for (let it = 0; it < 4; it++) { const was = Cs.map((p) => [...p] as V3); for (let i = 1; i < M - 1; i++) Cs[i] = mix(was[i], mix(was[i - 1], was[i + 1], 0.5), 0.5); }
  const Ts: V3[] = Cs.map((_, i) => norm(sub(Cs[Math.min(M - 1, i + 1)], Cs[Math.max(0, i - 1)])));

  // ---- 2. the frame: rotation-minimising (double reflection), then turned from edge to edge
  const perp = (v: V3, t: V3) => sub(v, mul(t, dot(v, t)));
  const chordO = perp(sub(O[nu - 1], O[0]), Ts[0]), chordI = perp(sub(I[nu - 1], I[0]), Ts[M - 1]);
  const okO = len(chordO) > 0.002, okI = len(chordI) > 0.002;
  let r0: V3;
  if (okO) r0 = norm(chordO);
  else if (okI) r0 = norm(perp(chordI, Ts[0]));
  else { let w = cross(Ts[0], ob.away(Cs[M >> 1])); if (len(w) < 1e-6) w = cross(Ts[0], Math.abs(Ts[0][1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]); r0 = norm(w); }
  if (len(r0) < 1e-9) r0 = norm(cross(Ts[0], [0, 0, 1]));
  const R: V3[] = [r0];
  for (let i = 0; i + 1 < M; i++) {
    const v1 = sub(Cs[i + 1], Cs[i]), c1 = dot(v1, v1);
    let r = R[i], t = Ts[i];
    if (c1 > 1e-18) { r = sub(r, mul(v1, (2 / c1) * dot(v1, r))); t = sub(t, mul(v1, (2 / c1) * dot(v1, t))); }
    const v2 = sub(Ts[i + 1], t), c2 = dot(v2, v2);
    if (c2 > 1e-18) r = sub(r, mul(v2, (2 / c2) * dot(v2, r)));
    R.push(norm(perp(r, Ts[i + 1])));
  }
  const declared = arch.type === "convergent" ? arch.twist?.deg ?? 0 : 0;
  diag.declaredDeg = declared;
  let thO = okO ? 0 : okI ? angleIn(chordI, R[M - 1], Ts[M - 1]) : 0;
  let thI = okI ? angleIn(chordI, R[M - 1], Ts[M - 1]) : thO;
  let delta = wrapPi(thI - thO);
  // An insertion paired backwards with no twist declared: pair it the other way (the paths then run untwisted).
  if (okO && okI && Math.abs(delta) > Math.PI / 2 && declared < 90 && spans.length === 1) {
    I.reverse();
    for (const p of pins) if (!p.deep && p.node % n1 === ns) p.node = (nu - 1 - Math.floor(p.node / n1)) * n1 + ns;
    delta = wrapPi(delta + Math.PI);
    thI = thO + delta;
    diag.reversed = true;
  }
  diag.twistDeg = (delta * 180) / Math.PI;
  const As: V3[] = R.map((r, i) => {
    const t = i / (M - 1), w = declared >= 90 ? smooth(0.25, 1, t) : smooth(0, 1, t), th = thO + delta * w;
    return norm(add(mul(r, Math.cos(th)), mul(cross(Ts[i], r), Math.sin(th))));
  });
  const tube = new Tube(Cs, Ts, As);
  diag.spine = tube.L;

  // ---- 3. the layout in (σ, x)
  const pO = O.map((p) => tube.project(p)), pI = I.map((p) => tube.project(p));
  const sgO = pO.map((p) => p[0]), sgI = pI.map((p) => Math.max(p[0], tube.L * 0.05));
  for (let j = 0; j < nu; j++) if (sgI[j] < sgO[j] + 0.1 * tube.L) sgI[j] = sgO[j] + 0.1 * tube.L;
  const mO = sgO.reduce((a, b) => a + b, 0) / nu, mI = sgI.reduce((a, b) => a + b, 0) / nu;
  const SG = new Float64Array(nu * n1), XB = new Float64Array(nu * n1), ZB = new Float64Array(nu * n1);
  let rampLen = 3;
  const ramp = (s: number) => smooth(0, rampLen, Math.min(s, ns - s));
  const layoutSigma = (g: number) => {
    for (const len0 of [3, 5, 8, 12]) {
      rampLen = len0;
      for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
        const t = s / ns, own = sgO[j] + (sgI[j] - sgO[j]) * t, common = mO + (mI - mO) * t;
        SG[j * n1 + s] = own + (common - own) * g * ramp(s);
      }
      // Every path forward along the spine, station to station: else the ramp is too short for this shear.
      let ok = true;
      for (let j = 0; j < nu && ok; j++) for (let s = 1; s < n1; s++) if (SG[j * n1 + s] <= SG[j * n1 + s - 1]) { ok = false; break; }
      if (ok) return;
    }
  };
  for (let s = 0; s < n1; s++) {
    const t = s / ns;
    for (let j = 0; j < nu; j++) XB[j * n1 + s] = pO[j][1] + (pI[j][1] - pO[j][1]) * t;
    // Kept in order across away from the ends (the ends are the attachments' own points, as drawn).
    const w = Math.max(0.001, XB[(nu - 1) * n1 + s] - XB[s]), gap = (0.25 * w) / (nu - 1) * ramp(s);
    if (gap > 0) {
      let before = 0, after = 0;
      for (let j = 0; j < nu; j++) before += XB[j * n1 + s];
      for (let j = 1; j < nu; j++) XB[j * n1 + s] = Math.max(XB[j * n1 + s], XB[(j - 1) * n1 + s] + gap);
      for (let j = 0; j < nu; j++) after += XB[j * n1 + s];
      for (let j = 0; j < nu; j++) XB[j * n1 + s] -= (after - before) / nu;
    }
  }
  const sup = (() => {
    let a = 0;
    for (let i = Math.floor(M * 0.2); i < M * 0.8; i++) { const f = tube.frame(tube.cum[i]); a += ob.dist(...(add(f.c, mul(f.n, PROBE)) as [number, number, number])) - ob.dist(...(add(f.c, mul(f.n, -PROBE)) as [number, number, number])); }
    return a < 0 ? -1 : 1;
  })();
  diag.superficial = sup;
  for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) ZB[j * n1 + s] = sup * (pO[j][2] + (pI[j][2] - pO[j][2]) * (s / ns));

  // Cells in (σ, x) that turned over: the domain check. Shear toward common sections until none do.
  const X = new Float64Array(nu * n1);
  const inverted = (x: Float64Array, from: number, to: number) => {
    let n = 0;
    for (let j = 0; j + 1 < nu; j++) for (let s = from; s < to; s++) {
      const a = j * n1 + s, b = (j + 1) * n1 + s, c = j * n1 + s + 1;
      if ((SG[c] - SG[a]) * (x[b] - x[a]) - (x[c] - x[a]) * (SG[b] - SG[a]) <= 0) n++;
    }
    return n;
  };
  // A section runs across the muscle: at a station away from the ends, neighbouring paths may differ along the
  // spine by no more than SLOPE times their spacing across (sheets whose attachments run along the muscle).
  const slope = () => {
    let worst = 0;
    for (let s = 1; s < ns; s++) if (ramp(s) >= 0.999) for (let j = 1; j < nu; j++) {
      const a = (j - 1) * n1 + s, b = j * n1 + s, dx = Math.abs(XB[b] - XB[a]), ds = Math.abs(SG[b] - SG[a]);
      worst = Math.max(worst, ds / Math.max(dx, 1e-4));
    }
    return worst;
  };
  let g = 0;
  for (; g <= 1.0001; g += 0.125) { layoutSigma(g); if (inverted(XB, 1, ns - 1) === 0 && slope() <= SLOPE) break; }
  diag.shear = Math.min(1, g);
  if (g > 1.0001) layoutSigma(1);

  // ---- which construction: a sheet (several parts side by side, or a flat or fan muscle at least half as wide
  // at its origin as it is long) is laid as the ruled surface between its two ordered edges; everything else in
  // the spine's tube coordinates.
  const sheet = spans.length > 1 || ((arch.type === "flat" || arch.type === "convergent") && dist(O[0], O[nu - 1]) > 0.5 * Ls);
  diag.mode = sheet ? "sheet" : "tube";

  // ---- thickness along the muscle
  const H = new Float64Array(n1).fill(h0), widen = new Float64Array(n1), wGeo = new Float64Array(n1);
  // Sheet: the plain ruled surface, its rung directions, and widths along it.
  const RB = new Float64Array(nu * n1 * 3), across: V3[] = [];
  if (sheet) {
    // An end's own points may lie out of order across (parts' attachments chained, an area's corners): the sheet
    // is laid between clean edges — the points in order along their chord, their offsets from it smoothed — and
    // reaches the points themselves over the last END_RAMP stations at each end.
    const clean = (E: V3[]): V3[] => {
      const a = E[0], c = sub(E[nu - 1], a), cc = dot(c, c);
      if (cc < 1e-6) return E.map((p) => [...p] as V3);
      const t = E.map((p) => dot(sub(p, a), c) / cc);
      const off = E.map((p, j) => sub(sub(p, a), mul(c, t[j])));
      for (let r = 0; r < 4; r++) { const was = off.map((o) => [...o] as V3); for (let j = 1; j < nu - 1; j++) off[j] = mul(add(add(was[j - 1], mul(was[j], 2)), was[j + 1]), 0.25); }
      const tt = [...t], gap = 0.3 / (nu - 1);
      tt[0] = 0;
      for (let j = 1; j < nu; j++) tt[j] = Math.max(tt[j], tt[j - 1] + gap);
      const top = tt[nu - 1];
      return tt.map((x, j) => add(add(a, mul(c, x / top)), off[j]));
    };
    const Oc = clean(O), Ic = clean(I);
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      const r0 = smooth(0, END_RAMP, s), r1 = smooth(0, END_RAMP, ns - s);
      const p = add(add(mix(Oc[j], Ic[j], s / ns), mul(sub(O[j], Oc[j]), 1 - r0)), mul(sub(I[j], Ic[j]), 1 - r1));
      RB.set(p, (j * n1 + s) * 3);
    }
    const R3 = (j: number, s: number): V3 => [RB[(j * n1 + s) * 3], RB[(j * n1 + s) * 3 + 1], RB[(j * n1 + s) * 3 + 2]];
    for (let s = 0; s < n1; s++) { let w = 0; for (let j = 1; j < nu; j++) w += dist(R3(j - 1, s), R3(j, s)); wGeo[s] = w; across.push(sub(R3(nu - 1, s), R3(0, s))); }
    // A rung with no width (a point end) takes the nearest rung's direction.
    const good = across.map((a) => len(a) > 0.001);
    for (let s = 0; s < n1; s++) {
      if (good[s]) { across[s] = norm(across[s]); continue; }
      let k = -1;
      for (let d = 1; d < n1 && k < 0; d++) { if (s - d >= 0 && good[s - d]) k = s - d; else if (s + d < n1 && good[s + d]) k = s + d; }
      across[s] = k >= 0 ? norm(sub(R3(nu - 1, k), R3(0, k))) : tube.frame(tube.L * (s / ns)).a;
    }
  } else for (let s = 0; s < n1; s++) wGeo[s] = XB[(nu - 1) * n1 + s] - XB[s];
  const Lp = sheet ? (() => { let l = 0; for (let j = 0; j < nu; j++) l += dist(O[j], I[j]) / nu; return l; })() || 0.01 : tube.L || 0.01;
  const q = NARROWING[arch.type], cp = CONTOUR_POW[arch.type];
  const Vc = V.map((v) => v ** cp);
  if (!target) {
    const tMean = ESTIMATED_THICKNESS[rec.id]?.v ?? ESTIMATED_THICKNESS[`*${arch.type}`].v;
    const area = (wGeo.reduce((a, w) => a + w, 0) / n1) * Lp * (fleshMid[1] - fleshMid[0]);
    target = Math.max(area * tMean * 0.8, Lp * (0.075 * Lp) ** 2 * 0.5) * (opts.volume ?? 1);
  }
  const wRef = Math.max(0.005, ...Array.from(wGeo, (w, s) => (bellyProfile(arch, (s / ns - fleshMid[0]) / (fleshMid[1] - fleshMid[0])) > 0.5 ? w : 0)));
  const tendonArea = Math.max(5e-6, (0.03 * target) / Lp);
  const profile = (kk: number) => {
    for (let s = 0; s < n1; s++) {
      const t = (s / ns - fleshMid[0]) / (fleshMid[1] - fleshMid[0]), b = bellyProfile(arch, t);
      const body = kk * b * (wRef / Math.max(wGeo[s], 0.006)) ** q;
      const end = s / ns < 0.5 ? 0 : 1, band = pointEnd[end] ? 3 : 6;
      const wT = Math.max(wGeo[s], Math.sqrt((band * tendonArea) / CONTOUR_AREA));
      const tendon = Math.max(0.0007, tendonArea / (CONTOUR_AREA * wT * 2));
      const h = Math.max(body, tendon), aspect = ASPECT[arch.type] * b + band * (1 - b);
      H[s] = s === 0 || s === ns ? END_H : h;
      widen[s] = Math.max(0, (body > tendon ? aspect * 2 * h : wT) - wGeo[s]);
    }
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) X[j * n1 + s] = XB[j * n1 + s] + (U[j] - 0.5) * widen[s];
  };

  // ---- the map: a base point on the muscle's layout and the way up from it (superficial), node by node
  const BASE = new Float64Array(nu * n1 * 3), UP = new Float64Array(nu * n1 * 3);
  const vget = (a: Float64Array, v: number): V3 => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]];
  let supSheet = 1;
  const layoutMap = () => {
    if (!sheet) {
      for (let v = 0; v < nu * n1; v++) { const f = tube.frame(SG[v]); BASE.set(add(f.c, mul(f.a, X[v])), v * 3); UP.set(mul(f.n, sup), v * 3); }
      return;
    }
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) { const v = j * n1 + s; BASE.set(add(vget(RB, v), mul(across[s], (U[j] - 0.5) * widen[s])), v * 3); }
    const B3 = (j: number, s: number) => vget(BASE, j * n1 + s);
    let agree = 0;
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      let n = cross(sub(B3(j, Math.min(ns, s + 1)), B3(j, Math.max(0, s - 1))), sub(B3(Math.min(nu - 1, j + 1), s), B3(Math.max(0, j - 1), s)));
      if (len(n) < 1e-12) n = cross(norm(sub(I[j], O[j])), across[s]);
      n = norm(n);
      UP.set(n, (j * n1 + s) * 3);
      if (s > ns * 0.2 && s < ns * 0.8 && j > 0 && j < nu - 1) { const p = B3(j, s); agree += ob.dist(...(add(p, mul(n, PROBE)) as [number, number, number])) - ob.dist(...(add(p, mul(n, -PROBE)) as [number, number, number])); }
    }
    // One side for the whole sheet: each normal turned to agree with the sheet's mean, then smoothed over its
    // neighbours (a sheet whose layout ripples would otherwise send neighbouring nodes up opposite ways).
    const mean: V3 = [0, 0, 0];
    for (let v = 0; v < nu * n1; v++) { const n = vget(UP, v); const sg = v === 0 || dot(n, mean) >= 0 ? 1 : -1; for (let c = 0; c < 3; c++) mean[c] += sg * n[c]; }
    for (let v = 0; v < nu * n1; v++) if (dot(vget(UP, v), mean) < 0) for (let c = 0; c < 3; c++) UP[v * 3 + c] *= -1;
    for (let r = 0; r < SHEET_SMOOTH; r++) {
      const was = UP.slice();
      for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
        const acc: V3 = [0, 0, 0];
        for (const [jj, ss] of [[j, s], [j, s], [j - 1, s], [j + 1, s], [j, s - 1], [j, s + 1]]) { if (jj < 0 || jj >= nu || ss < 0 || ss > ns) continue; const w = vget(was, jj * n1 + ss); for (let c = 0; c < 3; c++) acc[c] += w[c]; }
        UP.set(norm(acc), (j * n1 + s) * 3);
      }
    }
    supSheet = agree < 0 ? -1 : 1;
    if (dot(mean, mean) > 0) { let ag = 0; for (let j = 1; j < nu - 1; j++) for (let s = Math.ceil(ns * 0.2); s < ns * 0.8; s++) { const p = B3(j, s), n = vget(UP, j * n1 + s); ag += ob.dist(...(add(p, mul(n, PROBE)) as [number, number, number])) - ob.dist(...(add(p, mul(n, -PROBE)) as [number, number, number])); } supSheet = ag < 0 ? -1 : 1; }
    for (let k = 0; k < UP.length; k++) UP[k] *= supSheet;
  };
  if (sheet) ZB.fill(0);

  // ---- 4. heights: a taut string over what lies beneath, each node moved along its way up only
  const Z = new Float64Array(nu * n1), W = new Float64Array(nu * n1 * 3), zmin = new Float64Array(nu * n1);
  const fixedNode = new Set(pins.filter((p) => !p.deep).map((p) => p.node));
  // At an end, the attachment's own points set how clear of the bone the end can be (a point drawn inside a
  // simplified bone keeps its depth: its neighbours across the end aren't lifted out round it into a spike).
  const endAllow = [0, ns].map((s0) => Math.min(...pins.filter((p) => !p.deep && p.node % n1 === s0).map((p) => ob.exact(p.p[0], p.p[1], p.p[2]) - GAP), Infinity));
  const depth = sheet ? 2 * DEPTH : DEPTH;
  const wantAt = (j: number, s: number) => {
    const full = H[s] * Vc[j] * 1.05 + GAP, e = s < ns / 2 ? 0 : 1, r = smooth(0, 3, Math.min(s, ns - s));
    return r * full + (1 - r) * Math.min(full, endAllow[e]);
  };
  /** The lowest height from z0 up at which a point is `want` clear of everything (or the clearest one found). */
  const floorAt = (base: V3, up: V3, want: number, z0: number) => {
    let z = z0, best = -Infinity, bestZ = z;
    for (; z <= z0 + depth; z += SCAN) {
      const p = add(base, mul(up, z)), d = ob.dist(p[0], p[1], p[2]);
      if (d >= want) return z;
      if (d > best) { best = d; bestZ = z; }
    }
    return bestZ;
  };
  const heights = () => {
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      const v = j * n1 + s;
      zmin[v] = fixedNode.has(v) ? ZB[v] : floorAt(vget(BASE, v), vget(UP, v), wantAt(j, s), ZB[v]);
    }
    for (let v = 0; v < nu * n1; v++) Z[v] = zmin[v];
    for (let it = 0; it < 300; it++) for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) {
      const v = j * n1 + s;
      if (fixedNode.has(v)) continue;
      Z[v] = Math.max(zmin[v], 0.5 * (Z[v - 1] + Z[v + 1]));
    }
    for (let it = 0; it < 4; it++) {
      const was = new Float64Array(Z);
      for (let j = 1; j < nu - 1; j++) for (let s = 0; s < n1; s++) {
        const v = j * n1 + s;
        if (fixedNode.has(v)) continue;
        Z[v] = Math.max(zmin[v], 0.8 * was[v] + 0.1 * (was[v - n1] + was[v + n1]));
      }
    }
  };

  // ---- deep pins: the rest of each area lies under the deep face, at the node nearest on the layout
  let deepPinsMade = false;
  const deepPins = () => {
    if (deepPinsMade) return;
    deepPinsMade = true;
    const taken = new Set(pins.map((p) => p.node));
    for (const p of cover) {
      let best = -1, bd = Infinity;
      const pt = sheet ? null : tube.project(p);
      for (let j = 0; j < nu; j++) for (let s = 1; s < ns; s++) {
        const v = j * n1 + s, d = pt ? Math.hypot(SG[v] - pt[0], X[v] - pt[1]) : dist(vget(BASE, v), p);
        if (d < bd && !taken.has(v)) { bd = d; best = v; }
      }
      if (best < 0) continue;
      taken.add(best);
      pins.push({ node: best, p, deep: true });
    }
  };
  // A warp carrying each deep pin's node onto its place, its neighbours smoothly with it: in (σ, x, z) for a
  // tube, in space along the layout plus z for a sheet. Nodes other than the pins stay clear of the bone (zmin).
  const warp = () => {
    W.fill(0);
    const n = pins.length;
    if (!n) return;
    const held = heldBy(pins, nu, n1);
    const delta = pins.map((p) => {
      if (!p.deep) return [0, 0, 0];
      const v = p.node, h = H[v % n1] * Vc[Math.floor(v / n1)];
      if (!sheet) { const [sg, x, y] = tube.project(p.p); return [sg - SG[v], x - X[v], sup * y + h - Z[v]]; }
      const up = vget(UP, v), want = add(p.p, mul(up, h)), d = sub(want, add(vget(BASE, v), mul(up, Z[v])));
      return [d[0], d[1], d[2]];
    });
    const lam = Array.from({ length: n }, (_, a) => [0, 1, 2].map((c) => { let x = 0; for (let b = 0; b < n; b++) x += held.inv[a * n + b] * delta[b][c]; return x; }));
    for (let v = 0; v < nu * n1; v++) {
      if (!held.reach[v]) continue;
      const j = Math.floor(v / n1), s = v % n1;
      for (let a = 0; a < n; a++) {
        const pj = Math.floor(pins[a].node / n1), ps = pins[a].node % n1, w = wendland(Math.hypot(j - pj, s - ps));
        if (w) for (let c = 0; c < 3; c++) W[v * 3 + c] += w * lam[a][c];
      }
    }
    // Where the warp moved a node along the layout, its floor is measured again where it now is.
    for (let v = 0; v < nu * n1; v++) {
      if (fixedNode.has(v) || deepNode.has(v)) continue;
      let base: V3, up: V3;
      if (!sheet) { if (Math.abs(W[v * 3]) + Math.abs(W[v * 3 + 1]) < 1e-4) continue; const f = tube.frame(SG[v] + W[v * 3]); base = add(f.c, mul(f.a, X[v] + W[v * 3 + 1])); up = mul(f.n, sup); }
      else { up = vget(UP, v); const w = vget(W, v), tang = sub(w, mul(up, dot(w, up))); if (len(tang) < 1e-4) continue; base = add(vget(BASE, v), tang); }
      zmin[v] = floorAt(base, up, wantAt(Math.floor(v / n1), v % n1), Math.min(zmin[v], Z[v]) - 0.003);
    }
  };
  const deepNode = new Set<number>();
  const compose = (v: number): V3 => {
    if (!sheet) {
      const z = deepNode.has(v) ? Z[v] + W[v * 3 + 2] : Math.max(zmin[v], Z[v] + W[v * 3 + 2]);
      return tube.point(SG[v] + W[v * 3], X[v] + W[v * 3 + 1], sup * z);
    }
    const up = vget(UP, v), w = vget(W, v), dz = dot(w, up), tang = sub(w, mul(up, dz));
    const z = deepNode.has(v) ? Z[v] + dz : Math.max(zmin[v], Z[v] + dz);
    return add(add(vget(BASE, v), tang), mul(up, z));
  };

  // ---- 6. build at a thickness scale: mid-surface, normals, thickness within the bend limit, volume
  const mid = new Float64Array(nu * n1 * 3), normal = new Float64Array(nu * n1 * 3), half = new Float64Array(nu * n1);
  let capped = 0;
  const P = (j: number, s: number): V3 => [mid[(j * n1 + s) * 3], mid[(j * n1 + s) * 3 + 1], mid[(j * n1 + s) * 3 + 2]];
  const Nn = (j: number, s: number): V3 => [normal[(j * n1 + s) * 3], normal[(j * n1 + s) * 3 + 1], normal[(j * n1 + s) * 3 + 2]];
  const build = (kk: number, layout: boolean) => {
    profile(kk);
    layoutMap();
    if (layout) { heights(); deepPins(); for (const p of pins) if (p.deep) deepNode.add(p.node); warp(); }
    for (let v = 0; v < nu * n1; v++) mid.set(compose(v), v * 3);
    for (const p of pins) if (!p.deep) mid.set(p.p, p.node * 3);
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      const ds = sub(P(j, Math.min(ns, s + 1)), P(j, Math.max(0, s - 1))), du = sub(P(Math.min(nu - 1, j + 1), s), P(Math.max(0, j - 1), s));
      let n = cross(ds, du);
      if (len(n) < 1e-12) n = vget(UP, j * n1 + s);
      normal.set(norm(n), (j * n1 + s) * 3);
    }
    capped = 0;
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) {
      let lim = STRAIGHT;
      for (const [k2, s2] of [[j - 1, s], [j + 1, s], [j, s - 1], [j, s + 1]]) {
        if (k2 < 0 || k2 >= nu || s2 < 0 || s2 > ns) continue;
        const dp = sub(P(k2, s2), P(j, s)), dn = sub(Nn(k2, s2), Nn(j, s)), pp = dot(dp, dp), pn = Math.abs(dot(dp, dn));
        if (pn > 1e-15) lim = Math.min(lim, (BEND_SHARE * pp) / pn);
      }
      const want = H[s] * Vc[j];
      half[j * n1 + s] = Math.min(want, lim);
      if (want > lim * 1.0001 && s > 0 && s < ns) capped++;
    }
    return volumeOf(mid, normal, half, nu, n1);
  };

  let k0 = Math.max(h0, 0.002), volume = 0;
  const secant = () => {
    let power = 1.5, kLast = 0, vLast = 0;
    for (let it = 0; it < 12; it++) {
      volume = build(k0, false);
      if (Math.abs(volume / target - 1) < 0.004) break;
      if (kLast > 0 && Math.abs(Math.log(k0 / kLast)) > 1e-4 && volume > 0 && vLast > 0) power = Math.min(2.5, Math.max(0.6, Math.log(volume / vLast) / Math.log(k0 / kLast)));
      kLast = k0; vLast = volume;
      k0 *= Math.min(3, Math.max(0.33, (target / Math.max(volume, 1e-9)) ** (1 / power)));
    }
  };
  // Heights depend on thickness and thickness on the volume: again until the scale settles, then the heights
  // once more at the final thickness, so the clearance is the final thickness's.
  let rounds = 0;
  for (; rounds < 6; rounds++) {
    const was = k0;
    build(k0, true);
    secant();
    if (rounds > 0 && Math.abs(k0 / was - 1) < 0.02) break;
  }
  volume = build(k0, true);
  diag.rounds = rounds;

  // Which face is superficial: the normals' side when they point the way up.
  let agree = 0;
  for (let v = 0; v < nu * n1; v++) agree += dot(vget(normal, v), vget(UP, v));
  const outer: 1 | -1 = agree < 0 ? -1 : 1;
  diag.superficial = sheet ? supSheet : sup;
  diag.invertedCells = sheet ? 0 : inverted(X, 1, ns - 1);
  diag.endInverted = sheet ? 0 : inverted(X, 0, ns) - diag.invertedCells;
  diag.capped = capped;
  diag.volumeShort = Math.max(0, 1 - volume / target);
  sectionDiag.push(diag);
  const held = heldBy(pins, nu, n1);
  return { id: rec.id, belly: parts.length > 1 ? rec.id : parts[0].id, side: L.side, nu, ns, mid, normal, outer, half, flesh, spans, target, estimated: L.estimated, volume, pins, hold: held.reach };
}
