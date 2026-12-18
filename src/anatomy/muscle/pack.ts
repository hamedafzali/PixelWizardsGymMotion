import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { add, cross, dot, mix, mul, norm, sub } from "../../vec.js";
import { COMPARTMENT_LIST } from "../reference/compartments.js";
import type { MuscleRecord } from "../reference/muscles/types.js";
import { remeasure, repin, slabVolumes, U, type MuscleField } from "./fascicles.js";
import type { Obstacles } from "./obstacles.js";
import { packRings, packShifts, raysOf, starTarget, STAR_MARGIN, PACK_WEIGHT_MIN } from "./star.js";

// Packing a limb segment's muscles round its bone (DESIGN.md §4.4). Built one
// by one, each muscle only knows the bones; here they are laid in together.
//
// The segment is cut by planes square to its bone. In each plane every muscle
// passing through has a place (a site) and an area to fill, the area its own
// cross-section had there. The plane is shared out as a power diagram: a
// point belongs to the muscle whose site it is nearest, each site's reach
// weighted so its cell comes out at its area, and no cell reaching farther
// from its site than its weight allows (so the outside of the limb is round,
// not a box). Sites move to the middle of their cells, are drawn in towards
// the bone, as the deep fascia draws a limb's muscles together, and are held
// loosely to the side of the bone the muscle's own path lies on. Each plane
// starts from its neighbour's answer, so cells change smoothly along the limb.
//
// A muscle's cell in each plane is then read back as its cross-section there:
// chords across the cell's long direction give the mid-surface and thickness.
// Towards its ends and outside the segment a muscle goes back to its own
// wrapped path, so tendons still reach their attachments.

export interface Segment {
  region: "thigh" | "arm";
  /** The joint centres at the segment's ends. */
  from: V3;
  to: V3;
  /** The stretch between them that is packed (fractions): clear of the joints, which are zones of their own (§4.5.2). */
  range: [number, number];
  /** The records packed in this segment, where it takes only some of its region's (the hip divider). */
  only?: readonly string[];
}

export function segmentsOf(sk: Skeleton, side: 0 | 1): Segment[] {
  return [
    { region: "thigh", from: sk.hip[side], to: sk.knee[side], range: [0.2, 0.9] },
    { region: "arm", from: sk.shoulder[side], to: sk.elbow[side], range: [0.3, 0.9] },
  ];
}

/**
 * The hip divider (star sections only): a second pass over the top of the thigh, run on the muscles the thigh divider has
 * already packed. The thigh divider starts at 0.2, below where adductor brevis and pectineus lie (t about 0 to 0.25), and
 * moving its start up was unstable; this pass has its own range and fades out where the thigh divider fades in.
 * The range is authored (sa34), not tuned.
 *
 * It packs only the two muscles lying wholly or mostly above 0.2. Adding adductor longus, the gracilis or adductor magnus
 * made the male body's collision rounds squeeze the inferior gemellus (overlap sums of 800 mm) or the perturbed reference
 * bodies swing (to 480 mm); the vasti and hamstrings did worse. The membership is authored (sa34), tuned.
 */
const HIP_MEMBERS = ["adductor-brevis", "pectineus", "adductor-longus"];
const HIP_RANGE: [number, number] = [0.02, 0.32];
export function hipSegmentsOf(sk: Skeleton, side: 0 | 1): Segment[] {
  return [{ region: "thigh", from: sk.hip[side], to: sk.knee[side], range: HIP_RANGE, only: HIP_MEMBERS }];
}

/** Whether a record's compartment belongs to the segment. */
export function inSegment(rec: MuscleRecord, seg: Segment): boolean {
  return COMPARTMENT_LIST.some((c) => c.id === rec.compartment && c.region === seg.region) && (!seg.only || seg.only.includes(rec.id));
}

/** Planes along the segment. */
const NT = 56;
/** Lines a cell is measured with. */
const SWEEP = 40;
/** The fascial gap left between neighbours, each side giving half (§4.4: 0.5–1 mm). */
const FASCIA = 0.0008;
/** How far a site is drawn towards the bone each round. */
const PULL = 0.0008;
/** How far a star field's site may lie from the muscle's built position in the plane, m. Authored (sa28). */
const SITE_LEASH = 0.025;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type V2 = [number, number];

interface Cell {
  /** Index of the field. */
  m: number;
  area: number;
  /** How hard it is drawn in: 1 for the deepest. */
  pull: number;
  anchor: V2;
  across: V2;
  out: V2;
  x: number;
  y: number;
  /** Middle of the cell as solved (star fields only, sa23). */
  cx?: number;
  cy?: number;
  /** The site's weight: its reach squared. */
  w: number;
}

/** What a plane's answer leaves behind for one muscle. */
interface Section {
  x: number;
  y: number;
  w: number;
  d: V2;
  hand: number;
  mid: V3[];
  half: number[];
  /** Normal at each path, in the plane. */
  n: V3[];
}

/** One packed plane, for tests and diagnostics: positions are in the plane, metres from the bone's middle. */
export interface PlaneReport {
  region: Segment["region"];
  plane: number;
  /** Where along the segment (0 at `from`, 1 at `to`). */
  t: number;
  /** Radius of the bone's disc, fascial gap included. */
  bone: number;
  cells: { field: number; belly: string; area: number; site: [number, number]; reach: number; section: { mid: [number, number][]; half: number[]; normal: [number, number] } | null }[];
}

/**
 * Lays `fields` (deepest first, each built on the bones alone) in together along the segment.
 * Changes them in place.
 */
export function packSegment(fields: MuscleField[], seg: Segment, bones: Obstacles, observe?: (plane: PlaneReport) => void): void {
  const axis = sub(seg.to, seg.from), L = Math.hypot(...axis), a = norm(axis);
  const e1 = norm(cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), e2 = cross(a, e1);
  const [t0, t1] = seg.range;
  const tau = (i: number) => t0 + ((t1 - t0) * i) / (NT - 1);

  // The bone in each plane: its middle and the radius of a disc of its area, smoothed along.
  const centre: V3[] = [], rb: number[] = [];
  for (let i = 0; i < NT; i++) {
    const p = add(seg.from, mul(a, tau(i) * L)), h = 0.003;
    let n = 0, c: V3 = [0, 0, 0];
    for (let x = -0.045; x <= 0.045; x += h) for (let y = -0.045; y <= 0.045; y += h) {
      const q = add(p, add(mul(e1, x), mul(e2, y)));
      if (bones.exact(q[0], q[1], q[2]) < 0) { c = add(c, q); n++; }
    }
    centre.push(n ? mul(c, 1 / n) : p);
    rb.push(Math.sqrt((n * h * h) / Math.PI));
  }
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < NT - 1; i++) {
    centre[i] = mix(centre[i], mix(centre[i - 1], centre[i + 1], 0.5), 0.5);
    rb[i] = 0.5 * rb[i] + 0.25 * (rb[i - 1] + rb[i + 1]);
  }
  const to3 = (i: number, x: number, y: number): V3 => add(centre[i], add(mul(e1, x), mul(e2, y)));
  const dir3 = (v: V2): V3 => add(mul(e1, v[0]), mul(e2, v[1]));

  // ---- each muscle as it stands, station by station: where along the segment, how much of it is flesh, its area
  const P = (f: MuscleField, j: number, s: number): V3 => { const o = (j * (f.ns + 1) + s) * 3; return [f.mid[o], f.mid[o + 1], f.mid[o + 2]]; };
  const N = (f: MuscleField, j: number, s: number): V3 => { const o = (j * (f.ns + 1) + s) * 3; return [f.normal[o], f.normal[o + 1], f.normal[o + 2]]; };
  const traces = fields.map((f) => {
    const { nu, ns } = f, n1 = ns + 1;
    let fa = 0, fb = 0;
    for (let j = 0; j < nu; j++) { fa += f.flesh[2 * j] / nu; fb += f.flesh[2 * j + 1] / nu; }
    const mids: V3[] = [];
    for (let s = 0; s < n1; s++) {
      let c: V3 = [0, 0, 0];
      for (let j = 0; j < nu; j++) c = add(c, P(f, j, s));
      mids.push(mul(c, 1 / nu));
    }
    const slabs = slabVolumes(f);
    return mids.map((mid, s) => {
      const t = dot(sub(mid, seg.from), a) / L;
      // Packed wherever it is in the segment, tendon as well as flesh: a station left as it was built
      // would lie across its neighbours' cells. Only the segment's own ends blend back to the build.
      let w = smooth(t0, t0 + 0.1, t) * (1 - smooth(t1 - 0.1, t1, t));
      void fa; void fb;
      // Its area in a plane square to the bone: the volume it has per length of bone here.
      const s0 = Math.max(0, s - 1), s1 = Math.min(ns, s + 1);
      let vol = 0;
      for (let k = s0; k < s1; k++) vol += slabs[k];
      const run = Math.max(Math.abs(dot(sub(mids[s1], mids[s0]), a)), 0.5 * Math.hypot(...sub(mids[s1], mids[s0])));
      const area = vol / (run || 1);
      const ac = sub(P(f, nu - 1, s), P(f, 0, s)), nm = N(f, nu >> 1, s);
      // Where the muscle's width runs along the bone rather than round it (the vastus medialis obliquus, from a
      // line down the shaft), a plane square to the bone cuts it lengthwise and its cell there would turn it a
      // quarter turn from its attachments: such a station is left as built, packing fading out as the width turns.
      // It still has its cell in the plane (its neighbours must keep out of it), but each of its nodes is only
      // kept inside that cell, where it is, rather than read back from it (writeBack).
      const wide = Math.hypot(...ac), flat = wide < 0.003 ? 1 : Math.hypot(dot(ac, e1), dot(ac, e2)) / wide;
      return { t, w, round: smooth(0.45, 0.75, flat), area, mid, across: [dot(ac, e1), dot(ac, e2)] as V2, out: [dot(nm, e1), dot(nm, e2)] as V2 };
    });
  });
  /** The muscle in plane i, from the stations either side of it. */
  const gain = fields.map(() => 1);
  const inPlane = (m: number, i: number): Cell | null => {
    const tr = traces[m], t = tau(i);
    for (let s = 1; s < tr.length; s++) {
      const p = tr[s - 1], q = tr[s];
      if ((p.t - t) * (q.t - t) > 0 || p.t === q.t) continue;
      const k = (t - p.t) / (q.t - p.t), w = p.w + (q.w - p.w) * k, area = (p.area + (q.area - p.area) * k) * gain[m];
      if (w < 0.05 || area < 3e-6) return null;
      const mid = mix(p.mid, q.mid, k), rel = sub(mid, centre[i]);
      const anchor: V2 = [dot(rel, e1), dot(rel, e2)];
      return { m, area, pull: 1 - 0.8 * (m / Math.max(1, fields.length - 1)), anchor, across: [p.across[0] + (q.across[0] - p.across[0]) * k, p.across[1] + (q.across[1] - p.across[1]) * k], out: [p.out[0] + (q.out[0] - p.out[0]) * k, p.out[1] + (q.out[1] - p.out[1]) * k], x: 0, y: 0, w: area / Math.PI };
    }
    return null;
  };

  // ---- one plane
  /** The stretch of the line o + λn inside cell c: [λ0, λ1], or null. */
  const chord = (cells: Cell[], c: Cell, r: number, ox: number, oy: number, nx: number, ny: number): [number, number] | null => {
    // Its own reach.
    const px = ox - c.x, py = oy - c.y, b = px * nx + py * ny, disc = b * b - (px * px + py * py - c.w);
    if (disc <= 0) return null;
    let lo = -b - Math.sqrt(disc), hi = -b + Math.sqrt(disc);
    // Its neighbours.
    for (const k of cells) {
      if (k === c) continue;
      const gx = k.x - c.x, gy = k.y - c.y;
      const rhs = k.x * k.x + k.y * k.y - c.x * c.x - c.y * c.y - k.w + c.w - 2 * (ox * gx + oy * gy), g = 2 * (nx * gx + ny * gy);
      if (Math.abs(g) < 1e-12) { if (rhs < 0) return null; continue; }
      if (g > 0) hi = Math.min(hi, rhs / g);
      else lo = Math.max(lo, rhs / g);
      if (hi <= lo) return null;
    }
    // The bone: the longer of what it leaves.
    const bb = ox * nx + oy * ny, bd = bb * bb - (ox * ox + oy * oy - r * r);
    if (bd > 0) {
      const b0 = -bb - Math.sqrt(bd), b1 = -bb + Math.sqrt(bd);
      const before = Math.min(hi, b0) - lo, after = hi - Math.max(lo, b1);
      if (before <= 0 && after <= 0) return null;
      if (before >= after) hi = Math.min(hi, b0);
      else lo = Math.max(lo, b1);
    }
    return hi > lo ? [lo, hi] : null;
  };
  /** Whether (x, y) is in cell c: inside its reach, outside the bone, nearer its site (weighted) than every neighbour's. */
  const within = (cells: Cell[], c: Cell, r: number, x: number, y: number): boolean => {
    if ((x - c.x) ** 2 + (y - c.y) ** 2 > c.w || x * x + y * y < r * r) return false;
    const mine = (x - c.x) ** 2 + (y - c.y) ** 2 - c.w;
    for (const k of cells) if (k !== c && (x - k.x) ** 2 + (y - k.y) ** 2 - k.w < mine) return false;
    return true;
  };
  /** A cell's area, middle and second moments, by lines along y. */
  const measure = (cells: Cell[], c: Cell, r: number) => {
    const reach = Math.sqrt(c.w), dx = (2 * reach) / SWEEP;
    let A = 0, mx = 0, my = 0;
    const rows: [number, number, number][] = [];
    for (let q = 0; q < SWEEP; q++) {
      const X = c.x - reach + (q + 0.5) * dx, ch = chord(cells, c, r, X, 0, 0, 1);
      if (!ch) continue;
      const l = ch[1] - ch[0];
      A += l * dx;
      mx += l * dx * X;
      my += l * dx * 0.5 * (ch[0] + ch[1]);
      rows.push([X, ch[0], ch[1]]);
    }
    if (A <= 0) return { A: 0, cx: c.x, cy: c.y, major: [1, 0] as V2, aniso: 0 };
    const cx = mx / A, cy = my / A;
    let xx = 0, yy = 0, xy = 0;
    for (const [X, y0, y1] of rows) {
      const u0 = y0 - cy, u1 = y1 - cy;
      xx += (y1 - y0) * (X - cx) ** 2;
      yy += (u1 ** 3 - u0 ** 3) / 3;
      xy += ((X - cx) * (u1 * u1 - u0 * u0)) / 2;
    }
    const th = 0.5 * Math.atan2(2 * xy, xx - yy);
    return { A, cx, cy, major: [Math.cos(th), Math.sin(th)] as V2, aniso: Math.hypot(xx - yy, 2 * xy) / (xx + yy || 1) };
  };

  const anyStar = fields.some((f) => f.star);
  const starGoal = fields.map((f) => (f.star ? starTarget(f) : 0));
  let solved: (Section | null)[][] = Array.from({ length: NT }, () => fields.map(() => null));
  /** Each plane's cells as last solved, to keep nodes inside their own (writeBack). */
  const cellsAt: ({ r: number; cells: Cell[] } | null)[] = Array.from({ length: NT }, () => null);
  let last: (Section | null)[][] | null = null;
  const solve = (i: number, from: number | null) => {
    const r = rb[i] + FASCIA, cells: Cell[] = [];
    for (let m = 0; m < fields.length; m++) {
      const c = inPlane(m, i);
      if (!c) continue;
      const prev = last?.[i][m] ?? (from === null ? null : solved[from][m]);
      if (prev) { c.x = prev.x; c.y = prev.y; c.w = prev.w; }
      else {
        // New here: on its own side of the bone, the deeper the nearer.
        const th = Math.atan2(c.anchor[1], c.anchor[0]), rad = r + Math.sqrt(c.area / Math.PI) * 0.6 + 0.004 * cells.length;
        c.x = Math.cos(th) * rad; c.y = Math.sin(th) * rad;
      }
      cells.push(c);
    }
    const rounds = last ? 60 : from === null ? 400 : 120;
    for (let it = 0; it < rounds; it++) {
      const got = cells.map((c) => measure(cells, c, r));
      cells.forEach((c, k) => {
        const g = got[k];
        c.w = Math.max(1e-6, c.w + (0.6 * (c.area - g.A)) / Math.PI);
        if (g.A <= 0) return;
        let x = c.x + 0.5 * (g.cx - c.x), y = c.y + 0.5 * (g.cy - c.y);
        const d = Math.hypot(x, y) || 1e-9;
        // Drawn in, and round towards its own side.
        const want = Math.atan2(c.anchor[1], c.anchor[0]);
        let turn = want - Math.atan2(y, x);
        turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
        const dth = 0.03 * turn, nd = Math.max(r + 0.002, d - PULL * c.pull);
        const th = Math.atan2(y, x) + dth;
        c.x = Math.cos(th) * nd; c.y = Math.sin(th) * nd;
        // A star field's site stays within SITE_LEASH of where the muscle was built: a neighbour's big cell does not drive it out of the limb.
        if (fields[c.m].star) {
          const lx = c.x - c.anchor[0], ly = c.y - c.anchor[1], ll = Math.hypot(lx, ly);
          if (ll > SITE_LEASH) { c.x = c.anchor[0] + (lx * SITE_LEASH) / ll; c.y = c.anchor[1] + (ly * SITE_LEASH) / ll; }
        }
      });
    }
    cellsAt[i] = { r, cells: cells.map((c) => ({ ...c })) };
    if (anyStar) for (const c of cellsAt[i]!.cells) {
      const g = measure(cells, cells.find((x) => x.m === c.m)!, r);
      // the middle of the cell, or where the cell is notched by the bone and the middle lies outside it, the point of the cell nearest to it
      let best: V2 = [g.cx, g.cy];
      if (!within(cells, c, r, g.cx, g.cy)) {
        let bd = Infinity;
        const reach = Math.sqrt(c.w);
        for (let q = 0; q < 48; q++) for (let k = 1; k <= 24; k++) {
          const x = c.x + Math.cos((2 * Math.PI * q) / 48) * reach * (k / 24), y = c.y + Math.sin((2 * Math.PI * q) / 48) * reach * (k / 24);
          const d = (x - g.cx) ** 2 + (y - g.cy) ** 2;
          if (d < bd && within(cells, c, r, x, y)) { bd = d; best = [x, y]; }
        }
      }
      c.cx = best[0]; c.cy = best[1];
    }
    // Read each cell back as a cross-section.
    for (const c of cells) {
      const g = measure(cells, c, r), prev = last?.[i][c.m] ?? (from === null ? null : solved[from][c.m]);
      let base: V2 = prev ? prev.d : c.across;
      const bl = Math.hypot(base[0], base[1]);
      base = bl > 1e-6 ? [base[0] / bl, base[1] / bl] : [-c.y, c.x].map((v) => v / (Math.hypot(c.x, c.y) || 1)) as V2;
      const sgn = g.major[0] * base[0] + g.major[1] * base[1] < 0 ? -1 : 1, k = Math.min(1, 3 * g.aniso);
      let d: V2 = [g.major[0] * sgn * k + base[0] * 0.35, g.major[1] * sgn * k + base[1] * 0.35];
      const dl = Math.hypot(d[0], d[1]) || 1;
      d = [d[0] / dl, d[1] / dl];
      let hand = prev ? prev.hand : 0;
      if (!hand) {
        const ol = Math.hypot(c.out[0], c.out[1]), o: V2 = ol > 0.3 ? c.out : [g.cx, g.cy];
        hand = -d[1] * o[0] + d[0] * o[1] < 0 ? -1 : 1;
      }
      const n: V2 = [-d[1] * hand, d[0] * hand];
      // Its extent along d, then a chord at each path.
      const reach = Math.sqrt(c.w);
      let k0 = Infinity, k1 = -Infinity;
      for (let q = 0; q <= 96; q++) {
        const kk = -reach + (2 * reach * q) / 96;
        if (chord(cells, c, r, g.cx + d[0] * kk, g.cy + d[1] * kk, n[0], n[1])) { k0 = Math.min(k0, kk); k1 = Math.max(k1, kk); }
      }
      if (!(k1 > k0)) continue;
      const mid: V3[] = [], half: number[] = [];
      let held: [number, number] = [0, 0];
      for (let j = 0; j < U.length; j++) {
        const kk = k0 + (k1 - k0) * Math.min(0.995, Math.max(0.005, U[j]));
        const ox = g.cx + d[0] * kk, oy = g.cy + d[1] * kk;
        const ch = chord(cells, c, r, ox, oy, n[0], n[1]) ?? held;
        held = ch;
        const lam = 0.5 * (ch[0] + ch[1]), edge = j === 0 || j === U.length - 1;
        mid.push(to3(i, ox + n[0] * lam, oy + n[1] * lam));
        half.push(edge ? 0 : Math.max(0, 0.5 * (ch[1] - ch[0]) - FASCIA / 2));
      }
      solved[i][c.m] = { x: c.x, y: c.y, w: c.w, d, hand, mid, half, n: mid.map(() => dir3(n)) };
    }
    if (observe) {
      const local = (p: V3): V2 => [dot(sub(p, centre[i]), e1), dot(sub(p, centre[i]), e2)];
      observe({
        region: seg.region, plane: i, t: tau(i), bone: r,
        cells: cells.map((c) => {
          const sec = solved[i][c.m];
          return { field: c.m, belly: fields[c.m].belly, area: c.area, site: [c.x, c.y] as V2, reach: Math.sqrt(c.w), section: sec ? { mid: sec.mid.map(local), half: [...sec.half], normal: [dot(sec.n[0], e1), dot(sec.n[0], e2)] as V2 } : null };
        }),
      });
    }
  };
  // ---- the planes, then back onto each muscle's stations; again with each muscle's cells grown or
  // shrunk by what its volume still lacks, since reading cells back as thirteen chords loses a little.
  const orig = fields.map((f) => ({ mid: new Float64Array(f.mid), half: new Float64Array(f.half), normal: new Float64Array(f.normal) }));
  const PASSES = 3;
  for (let pass = 0; pass < PASSES; pass++) {
    const start = NT >> 1;
    solve(start, null);
    for (let i = start + 1; i < NT; i++) solve(i, i - 1);
    for (let i = start - 1; i >= 0; i--) solve(i, i + 1);
    fields.forEach((f, m) => {
      f.mid.set(orig[m].mid); f.half.set(orig[m].half); f.normal.set(orig[m].normal);
      if (f.star) { if (pass === PASSES - 1) starWriteBack(f, m); }
      else if (writeBack(f, m)) {
        remeasure(f);
        gain[m] *= Math.min(1.4, Math.max(0.7, f.target / (f.volume || f.target)));
      }
    });
    last = solved;
    solved = Array.from({ length: NT }, () => fields.map(() => null));
  }

  /**
   * A star field keeps its rings (star.ts): the plane answer is only a target. Each ring's centre moves towards its cell's centroid
   * and each ray's radius towards the cell's boundary along the ray (the bone's disc and the neighbours' cells bounding it), both
   * in the planes either side of the ring and weighted by how far inside the packed range the ring is. A ring with no cell in
   * either plane (a muscle the solver left out: too small or not through the plane) is left as built.
   */
  function starWriteBack(f: MuscleField, m: number): void {
    const n1 = f.ns + 1, tr = traces[m], R = raysOf(f);
    const weight = new Array(n1).fill(0), raw: (V3 | null)[] = new Array(n1).fill(null), at2: ({ p: number; c: Cell; r: number; cells: Cell[] }[])[] = [];
    for (let s = 0; s < n1; s++) {
      const { t, w, round } = tr[s], list: { p: number; c: Cell; r: number; cells: Cell[] }[] = [];
      at2.push(list);
      if (w * round <= PACK_WEIGHT_MIN || R.free[s].every((x) => x <= 0)) continue;
      const g = Math.min(NT - 1, Math.max(0, ((t - t0) / (t1 - t0)) * (NT - 1))), i = Math.min(NT - 2, Math.floor(g)), k = g - i;
      for (const [p, wk] of [[i, 1 - k], [i + 1, k]] as const) {
        const cl = cellsAt[p], c = cl?.cells.find((x) => x.m === m);
        if (cl && c && c.cx !== undefined) list.push({ p, c, r: cl.r, cells: cl.cells });
        void wk;
      }
      if (!list.length) continue;
      weight[s] = w * round;
      let v: V3 = [0, 0, 0];
      for (const q of list) {
        const rel = sub(R.C[s], centre[q.p]), ox = dot(rel, e1), oy = dot(rel, e2);
        v = add(v, add(mul(e1, q.c.cx! - ox), mul(e2, q.c.cy! - oy)));
      }
      raw[s] = mul(v, 1 / list.length);
    }
    const shift = packShifts(R, raw, weight, a);
    const want: number[][] = [];
    for (let s = 0; s < n1; s++) {
      const row = new Array(R.D[s].length).fill(NaN);
      want.push(row);
      if (weight[s] <= PACK_WEIGHT_MIN) continue;
      const Cn = add(R.C0[s], shift[s]), g = Math.min(NT - 1, Math.max(0, ((tr[s].t - t0) / (t1 - t0)) * (NT - 1))), k = g - Math.floor(Math.min(NT - 2, g));
      for (let c = 0; c < row.length; c++) {
        const D = R.D[s][c], px = dot(D, e1), py = dot(D, e2), lam = Math.hypot(px, py);
        if (lam < 0.3) continue;
        let sum = 0, wsum = 0;
        for (const q of at2[s]) {
          const rel = sub(Cn, centre[q.p]), ox = dot(rel, e1), oy = dot(rel, e2), nx = px / lam, ny = py / lam;
          const ch = chord(q.cells, q.c, 0, ox, oy, nx, ny);
          if (!ch || ch[0] > 0 || ch[1] <= 0) continue; // the ring's centre is outside the cell on this ray: no target
          let hi = ch[1];
          // the bone's disc, if the ray meets it first
          const bb = ox * nx + oy * ny, bd = bb * bb - (ox * ox + oy * oy - q.r * q.r);
          if (bd > 0) { const b0 = -bb - Math.sqrt(bd); if (b0 > 0) hi = Math.min(hi, b0); }
          const wk = q.p === Math.floor(Math.min(NT - 2, g)) ? 1 - k : k;
          sum += wk * Math.max(0, hi - FASCIA / 2) / lam; wsum += wk;
        }
        if (wsum > 0) row[c] = sum / wsum;
      }
    }
    packRings(f, R, shift, want, weight, bones, STAR_MARGIN, starGoal[m]);
  }

  function writeBack(f: MuscleField, m: number): boolean {
    const { nu, ns } = f, n1 = ns + 1, tr = traces[m], at = solved;
    const mid = new Float64Array(f.mid), half = new Float64Array(f.half), normal = new Float64Array(f.normal);
    let touched = false;
    for (let s = 0; s < n1; s++) {
      const { t, w } = tr[s];
      if (w <= 0) continue;
      const g = Math.min(NT - 1, Math.max(0, ((t - t0) / (t1 - t0)) * (NT - 1))), i = Math.min(NT - 2, Math.floor(g));
      const A = at[i][m] ?? at[i + 1][m], B = at[i + 1][m] ?? at[i][m];
      if (!A || !B) continue;
      const k = g - i;
      touched = true;
      for (let j = 0; j < nu; j++) {
        // An attachment's node stays on it, its neighbours give way less the nearer they are (fascicles.ts, pins).
        const free = 1 - f.hold[j * n1 + s], w = tr[s].w * tr[s].round * free;
        const o = (j * n1 + s) * 3, p = mix(P(f, j, s), mix(A.mid[j], B.mid[j], k), w), n = norm(mix(N(f, j, s), norm(mix(A.n[j], B.n[j], k)), w));
        mid.set(p, o);
        normal.set(n, o);
        half[j * n1 + s] = f.half[j * n1 + s] * (1 - w) + (A.half[j] + (B.half[j] - A.half[j]) * k) * w;
        const keep = tr[s].w * (1 - tr[s].round) * free;
        if (keep > 0.01) inCell(m, mid, normal, half, o, j * n1 + s, keep);
      }
    }
    if (touched) { f.mid.set(mid); f.half.set(half); f.normal.set(normal); repin(f); }
    return touched;
  }

  /**
   * Keeps one node of muscle m (mid at o, its half thickness at h) inside m's own cell in the plane at the node's
   * own place along the bone: across the cell, along its normal as it lies in the plane, the node is moved to
   * the middle of what of the cell its two faces span and thinned to fit. Weighted by `keep`.
   */
  function inCell(m: number, mid: Float64Array, normal: Float64Array, half: Float64Array, o: number, h: number, keep: number): void {
    const q: V3 = [mid[o], mid[o + 1], mid[o + 2]], t = dot(sub(q, seg.from), a) / L;
    const i = Math.round(((t - t0) / (t1 - t0)) * (NT - 1));
    const at = i >= 0 && i < NT ? cellsAt[i] : null, c = at?.cells.find((x) => x.m === m);
    if (!at || !c) return;
    const nn: V2 = [normal[o] * e1[0] + normal[o + 1] * e1[1] + normal[o + 2] * e1[2], normal[o] * e2[0] + normal[o + 1] * e2[1] + normal[o + 2] * e2[2]];
    const nl = Math.hypot(nn[0], nn[1]);
    if (nl < 0.3) return; // its normal runs along the bone: the plane cannot say how thick it may be
    const rel = sub(q, centre[i]), ox = dot(rel, e1), oy = dot(rel, e2);
    const ch = chord(at.cells, c, at.r, ox, oy, nn[0] / nl, nn[1] / nl);
    if (!ch) return;
    // In the plane the faces are at ±half·nl; the cell spans [ch0, ch1] (both in plane units).
    const hv = half[h] * nl, lo = Math.max(-hv, ch[0]), hi = Math.min(hv, ch[1]);
    if (lo >= -hv && hi <= hv && lo === -hv && hi === hv) return; // inside already
    const hw = hi > lo ? (hi - lo) / 2 : 0, mc = hi > lo ? (lo + hi) / 2 : Math.min(Math.max(0, ch[0]), ch[1]);
    const shift = (mc / nl) * keep;
    for (let k = 0; k < 3; k++) mid[o + k] += normal[o + k] * shift;
    half[h] = half[h] * (1 - keep) + Math.max(0, hw / nl - FASCIA / 2) * keep;
  }
}
