import type { V3 } from "../../types.js";
import { cross, dot, len, norm, sub } from "../../vec.js";
import { volumeOf, type MuscleField } from "./fascicles.js";
import { flippedSections, invertedSections } from "../validate/folds.js";
import { meshOf } from "./mesh.js";
import type { Obstacles } from "./obstacles.js";

// Star-shaped sections (opt-in: FieldOptions.sections === "star"; first prototyped as sa18). Each belly's raw field is
// regularised so that, by construction, no section can cross itself, twist or meet its neighbours:
//   1. a smooth muscle line through the rings' centroids, with rotation-minimising frames along it;
//   2. each ring resampled into its station plane (square to the line) as a star-shaped polygon, 24 rays at fixed
//      angles (uniform in the plane's own normalised axes, so a flat ring keeps its resolution), radius the
//      outline's outermost crossing;
//   3. the rings kept small enough that neighbouring station planes do not meet inside them (radii clamped locally);
//   4. radii scaled per station (the original ring's area) and then as a whole, so the volume stays as it was;
//   5. pinned nodes put back on their pins by moving the node's top/bottom pair together.
// Every constant below is authored for this prototype, not sourced.

/** Passes of [1 2 1]/4 smoothing of the muscle line through the ring centroids (ends fixed). Authored. */
const LINE_PASSES = 2;
/** Passes of [1 2 1]/4 smoothing of the across angle along the line. Authored. */
const ANGLE_PASSES = 2;
/** Most the across direction may turn between neighbouring stations, rad (the twist limit is 45 degrees). Authored. */
const ANGLE_STEP = (25 * Math.PI) / 180;
/** Rings whose across chord is under this share of the longest are tendon ends: their angle is taken from neighbours. Authored. */
const CHORD_SMALL = 0.02;
/** Least distance of a ring point from the ring's centre, m, so a tendon's end stays valid. Authored. */
const MIN_RADIUS = 5e-5;
/** Share of the distance at which two neighbouring station planes would meet that a ring may reach. Authored. */
const PLANE_SAFETY = 0.8;
/** Stations over which a kept end ring's plane (and the line) is blended into the line-square plane. Authored. */
const END_BLEND = 3;
/** Most stations an end's blend may be lengthened to, so that the end ring's undulation is carried inwards at most this far. Authored. */
const END_BLEND_MAX = 6;
/** Share of the station spacing by which the carried undulation may drop between neighbouring stations. Authored. */
const UNDULATION_STEP = 0.6;
/** A kept end ring whose normal (the line's direction less the ring's long axis) is shorter than this is left as it was. Authored. */
const END_NORMAL_MIN = 0.3;
/** Rounds of clamping and putting the vertex mean back on the line. Authored. */
const RECENTRE = 3;
/** Grid (per side) of the candidate ray origins searched inside the outline of a ring whose pins are not in order. Authored. */
const ORIGIN_GRID = 12;
/** Limits of the per-station area correction. Authored. */
const AREA_CLAMP: [number, number] = [0.5, 2];
/** Rounds (4 normally) of rescaling all radii to land the volume on its target (the volume the builder left, unless it misses the target by more than VOLUME_SNAP). Authored. */
const VOLUME_ITER = 8;
/** A builder volume within this share of the target is kept as it was; one further off is brought to the target. Authored (sa24: was 0.03; a builder volume 3.1 % under, as the female trapezius, was carried through as the goal). */
const VOLUME_SNAP = 0.025;
/** The rescale stops once the volume is within this share of its target. Authored (0.002 and 0.01 each lose one fold-passing belly to the neighbours they change; 0.005 keeps 118). */
const VOLUME_TOL = 0.005;
/** Clearance a star build keeps from the obstacles, m (the settle's own margin, SETTLE_MARGIN, duplicated: fascicles.ts imports this file). Authored. */
const BUILD_MARGIN = 0.0004;
/** Rounds of moving the ring centres out of obstacles in a build, and the most each round moves a centre as a share of the ring's mean radius. Authored. */
const BUILD_SHIFTS = 12;
const BUILD_SHIFT_SHARE = 1;
/** A build round that moves no ring by more than this, m, ends the rounds (authored sa27: a tenth of a millimetre, well under the bone margin). */
const BUILD_SHIFT_STOP = 0.0001;
/** Pin shift, m, beyond which moving a pinned node is counted as a conflict (reporting only). Authored. */
/** Shares of the build's bone-clearance centre shift tried, largest first, until no inverted section is added. Authored (sa25). */
const BUILD_SHARES = [1, 0.5, 0.25, 0];
export const PIN_CONFLICT = 0.0005;

export interface StarInfo {
  /** How far each pinned node had to be moved to return to its pin, m. */
  pinShift: number[];
  /** How far the deep pins' targets are from where the ring left them (not moved), m. */
  deepShift: number[];
  /** Stations whose rings were clamped for neighbouring planes. */
  clamped: number;
  /** Rings whose pinned vertices could not be kept in angular order (a pin conflict left in the field). */
  unresolved: number;
  /** Volume after over before. */
  volumeRatio: number;
}

/** Points around a ring: 2 * (ACROSS - 1) with ACROSS = 13 (not imported: fascicles.ts imports this file). */
const ARO = 24;
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sc = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const smoothAlong = (v: number[], passes: number, fixEnds = true) => {
  for (let p = 0; p < passes; p++) {
    const w = v.slice();
    for (let i = fixEnds ? 1 : 0; i < v.length - (fixEnds ? 1 : 0); i++) w[i] = 0.25 * v[Math.max(0, i - 1)] + 0.5 * v[i] + 0.25 * v[Math.min(v.length - 1, i + 1)];
    for (let i = 0; i < v.length; i++) v[i] = w[i];
  }
};

/** The outermost crossing of the ray from o at angle psi with a closed 2D polygon (0 if it misses). */
function outermost(poly: [number, number][], o: [number, number], dx: number, dy: number): number {
  let best = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    const ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-18) continue;
    const wx = p[0] - o[0], wy = p[1] - o[1];
    const t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den;
    if (t > 0 && u >= 0 && u <= 1 && t > best) best = t;
  }
  return best;
}

const area2 = (p: [number, number][]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

/** Regularises one field in place; returns what it had to do. */
export function starSections(f: MuscleField, ob?: Obstacles, margin = BUILD_MARGIN): StarInfo {
  const n1 = f.ns + 1, nu = f.nu;
  const node = (j: number, s: number) => (j * n1 + s) * 3;
  const get = (a: Float64Array, j: number, s: number): V3 => [a[node(j, s)], a[node(j, s) + 1], a[node(j, s) + 2]];
  const volume0 = f.volume;
  // An end ring that holds pinned points keeps the ring it was: the attachment's own curve is not a star about anything.
  const keep = new Array(n1).fill(false);
  // A deep pin is a point of the deep face: that ring vertex stays exactly where it was (the face is the bottom one when `outer` is +1).
  const pinned: number[][] = Array.from({ length: n1 }, () => []);
  for (const pin of f.pins) if (pin.deep) { const j = Math.floor(pin.node / (f.ns + 1)), c = j === 0 || j === f.nu - 1 ? j : f.outer === 1 ? 24 - j : j; pinned[pin.node % (f.ns + 1)].push(c); }
  for (const pin of f.pins) if (!pin.deep && (pin.node % n1 === 0 || pin.node % n1 === n1 - 1)) keep[pin.node % n1] = true;
  // original rings, c = 0..23
  const P: V3[][] = [];
  for (let s = 0; s < n1; s++) {
    const r: V3[] = [];
    for (let c = 0; c < ARO; c++) {
      const j = c <= nu - 1 ? c : ARO - c, sign = c > 0 && c < nu - 1 ? 1 : c > nu - 1 ? -1 : 0;
      const m = get(f.mid, j, s), n = get(f.normal, j, s), h = f.half[j * n1 + s] * sign;
      r.push([m[0] + n[0] * h, m[1] + n[1] * h, m[2] + n[2] * h]);
    }
    P.push(r);
  }
  // 1. the line
  const cen = P.map((r) => r.reduce((a, p) => add3(a, sc(p, 1 / ARO)), [0, 0, 0] as V3));
  const L = cen.map((c) => [...c] as V3);
  for (let p = 0; p < LINE_PASSES; p++) {
    const w = L.map((c) => [...c] as V3);
    for (let s = 1; s < n1 - 1; s++) for (let k = 0; k < 3; k++) w[s][k] = 0.25 * L[s - 1][k] + 0.5 * L[s][k] + 0.25 * L[s + 1][k];
    for (let s = 0; s < n1; s++) L[s] = w[s];
  }
  const Ls = L.map((c) => [...c] as V3);
  // The kept end rings are oblique to the line when they are long attachment curves: bend the line over the first/last
  // END_BLEND stations so that its direction at the end is square to the ring's plane, and blend the station planes the same way.
  const nEnd: (V3 | null)[] = [null, null];
  /** Per kept end: stations blended, and each ring vertex's offset from the ring's plane (along its normal), carried inwards. */
  const endK = [END_BLEND, END_BLEND], endH: number[][] = [[], []];
  const Lb: V3[] = Ls.map((c) => [...c] as V3);
  for (const e of [0, 1]) {
    const s0 = e === 0 ? 0 : n1 - 1;
    if (!keep[s0]) continue;
    const c0 = cen[s0], dirv = norm(e === 0 ? sub(Ls[1], Ls[0]) : sub(Ls[n1 - 1], Ls[n1 - 2]));
    // the ring's longest axis (power iteration on its covariance)
    let ax: V3 = [1, 0, 0];
    { let far = 0; for (const p of P[s0]) { const d = len(sub(p, c0)); if (d > far) { far = d; ax = sub(p, c0); } } ax = norm(ax); }
    for (let it = 0; it < 30; it++) { let a: V3 = [0, 0, 0]; for (const p of P[s0]) { const d = sub(p, c0); a = add3(a, sc(d, dot(d, ax))); } if (len(a) < 1e-18) break; ax = norm(a); }
    let nv = sub(dirv, sc(ax, dot(ax, dirv)));
    // a ring that lies along the line (its long axis is the line's) has no plane square to the line: the line's own direction is used
    nv = len(nv) < END_NORMAL_MIN ? dirv : norm(nv);
    nEnd[e] = nv;
    {
      endH[e] = P[s0].map((p) => dot(sub(p, c0), nv));
      const hmax = Math.max(...endH[e].map(Math.abs)), d1 = len(sub(Ls[e === 0 ? 1 : n1 - 2], c0));
      endK[e] = Math.max(END_BLEND, Math.min(END_BLEND_MAX, Math.ceil(hmax / (UNDULATION_STEP * Math.max(d1, 1e-6))) - 1));
    }
    for (let k = 1; k <= endK[e]; k++) {
      const s = e === 0 ? k : n1 - 1 - k;
      if (s <= 0 || s >= n1 - 1 || pinned[s].length) continue;
      const w = 1 - (k - 1) / endK[e], q = add3(c0, sc(nv, dot(sub(Ls[s], c0), nv)));
      Lb[s] = add3(Ls[s], sc(sub(q, Ls[s]), w));
    }
  }
  const Lc: V3[] = Lb.map((c, s) => (pinned[s].length ? Ls[s] : c));
  const T: V3[] = Lc.map((_, s) => norm(sub(Lc[Math.min(n1 - 1, s + 1)], Lc[Math.max(0, s - 1)])));
  // the station planes' normals: the line's direction, but at a kept end the ring's own, blended inwards
  const N: V3[] = T.map((t) => [...t] as V3);
  for (const e of [0, 1]) if (nEnd[e]) for (let k = 0; k <= endK[e]; k++) {
    const s = e === 0 ? k : n1 - 1 - k, v = k / (endK[e] + 1);
    if (s < 0 || s >= n1) continue;
    const t = N[s], m = add3(sc(nEnd[e] as V3, 1 - v), sc(t, v));
    N[s] = norm(dot(m, t) >= 0 ? m : sc(m, -1));
  }
  // rotation-minimising frame (double reflection) about the planes' normals
  const E1: V3[] = [], E2: V3[] = [];
  {
    const t0 = N[0], seed: V3 = Math.abs(t0[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    let e1 = norm(sub(seed, sc(t0, dot(seed, t0))));
    E1.push(e1); E2.push(cross(t0, e1));
    for (let s = 1; s < n1; s++) {
      const v1 = sub(Lc[s], Lc[s - 1]), c1 = dot(v1, v1);
      if (c1 < 1e-18) { e1 = norm(sub(e1, sc(N[s], dot(e1, N[s])))); E1.push(e1); E2.push(cross(N[s], e1)); continue; }
      const rL = sub(e1, sc(v1, (2 / c1) * dot(v1, e1))), tL = sub(N[s - 1], sc(v1, (2 / c1) * dot(v1, N[s - 1])));
      const v2 = sub(N[s], tL), c2 = dot(v2, v2);
      e1 = c2 < 1e-18 ? rL : sub(rL, sc(v2, (2 / c2) * dot(v2, rL)));
      e1 = norm(sub(e1, sc(N[s], dot(e1, N[s]))));
      E1.push(e1); E2.push(cross(N[s], e1));
    }
  }
  // the across angle of each ring relative to the frame, unwrapped, smoothed, rate-limited
  const chord: V3[] = P.map((r, s) => { const a = sub(r[0], r[nu - 1]); return sub(a, sc(N[s], dot(a, N[s]))); });
  const clen = chord.map(len), cmax = Math.max(...clen);
  const phi: number[] = chord.map((a, s) => Math.atan2(dot(a, E2[s]), dot(a, E1[s])));
  const good = clen.map((l) => l >= CHORD_SMALL * cmax);
  if (!good.some(Boolean)) good.fill(true);
  for (let s = 0; s < n1; s++) if (!good[s]) {
    let a = s - 1, b = s + 1;
    while (a >= 0 && !good[a]) a--;
    while (b < n1 && !good[b]) b++;
    phi[s] = a >= 0 ? phi[a] : phi[b];
  }
  for (let s = 1; s < n1; s++) { let d = phi[s] - phi[s - 1]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; phi[s] = phi[s - 1] + d; }
  smoothAlong(phi, ANGLE_PASSES);
  for (let s = 1; s < n1; s++) phi[s] = phi[s - 1] + Math.max(-ANGLE_STEP, Math.min(ANGLE_STEP, phi[s] - phi[s - 1]));
  const X: V3[] = [], Y: V3[] = [];
  let votes = 0;
  const nbar: V3[] = P.map((r, s) => { let a: V3 = [0, 0, 0]; for (let j = 1; j < nu - 1; j++) a = add3(a, sub(r[j], r[ARO - j])); return sub(a, sc(N[s], dot(a, N[s]))); });
  for (let s = 0; s < n1; s++) {
    const x = add3(sc(E1[s], Math.cos(phi[s])), sc(E2[s], Math.sin(phi[s])));
    X.push(x);
    votes += dot(nbar[s], cross(N[s], x));
  }
  const sigma = votes >= 0 ? 1 : -1;
  for (let s = 0; s < n1; s++) Y.push(sc(cross(N[s], X[s]), sigma));
  // 2. rings in the station planes
  const psi = Array.from({ length: ARO }, (_, c) => (Math.PI * c) / 12);
  const origP = P.map((r) => r.map((p) => [...p] as V3));
  const orig2: [number, number][][] = P.map((r, s) => r.map((p) => { const d = sub(p, Ls[s]); return [dot(d, X[s]), dot(d, Y[s])] as [number, number]; }));
  const A = orig2.map((q) => Math.max(MIN_RADIUS, ...q.map((v) => Math.abs(v[0]))));
  // Shear: the ring's slant (y on x), so a slanted ring's top and bottom points are paired across it, not along its slant.
  const BETA = orig2.map((q) => { let sxx = 0, sxy = 0; for (const v of q) { sxx += v[0] * v[0]; sxy += v[0] * v[1]; } return sxx > 1e-18 ? sxy / sxx : 0; });
  smoothAlong(BETA, 1);
  {
    // the across edge runs along (1, BETA) in the section's axes, i.e. at phi + sigma * atan(BETA): keep that direction's turn per station within ANGLE_STEP too
    const gam = BETA.map((v) => Math.atan(v));
    for (let s = 1; s < n1; s++) {
      const want = phi[s - 1] + sigma * gam[s - 1] + Math.max(-ANGLE_STEP, Math.min(ANGLE_STEP, phi[s] + sigma * gam[s] - (phi[s - 1] + sigma * gam[s - 1])));
      gam[s] = sigma * (want - phi[s]);
    }
    for (let s = 0; s < n1; s++) BETA[s] = Math.tan(Math.max(-1.4, Math.min(1.4, gam[s])));
  }
  const B = orig2.map((q, s) => Math.max(MIN_RADIUS, ...q.map((v) => Math.abs(v[1] - BETA[s] * v[0]))));
  smoothAlong(A, 1); smoothAlong(B, 1);
  const lam: number[][] = [];
  /** Per station: the ray angles (uniform unless pinned vertices set them), the pinned ray indices, the ray origin, whether pins are ordered. */
  const angs: number[][] = [], fixedAt: number[][] = [], origin: [number, number][] = [];
  let unordered = 0, centreMoved = 0;
  const wrap2 = (a: number) => { while (a <= 0) a += 2 * Math.PI; while (a > 2 * Math.PI) a -= 2 * Math.PI; return a; };
  const inside = (poly: [number, number][], p: [number, number]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > p[1]) !== (poly[j][1] > p[1]) && p[0] < ((poly[j][0] - poly[i][0]) * (p[1] - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
  for (let s = 0; s < n1; s++) {
    const poly = orig2[s].map((v) => [v[0] / A[s], (v[1] - BETA[s] * v[0]) / B[s]] as [number, number]);
    // the ray origin starts at the outline's own vertex mean and is moved to put the ring's vertex mean there
    const mu: [number, number] = [poly.reduce((a, v) => a + v[0], 0) / ARO, poly.reduce((a, v) => a + v[1], 0) / ARO];
    const o: [number, number] = [mu[0], mu[1]];
    let ang = psi, fixed: number[] = [];
    const pc = !keep[s] ? [...new Set(pinned[s])].sort((x, y) => x - y) : [];
    if (pc.length) {
      // Rays through the pinned vertices: the pins' angles about the origin must run in the ring's own order. If they do not from
      // the vertex mean, the origin is moved (within the outline, nearest first) to the nearest point from which they do.
      // entries (ring index, angle): the pins' angles about q, and (when `anchors`) the two across-edge rays at 0 and pi, which keep
      // the section's across direction from twisting; null unless they run in the ring's order, once round
      const anglesAt = (q: [number, number], anchors: boolean): { c: number; a: number }[] | null => {
        if (pc.some((c) => Math.hypot(poly[c][0] - q[0], poly[c][1] - q[1]) < 1e-6)) return null;
        const e = pc.map((c) => ({ c, a: Math.atan2(poly[c][1] - q[1], poly[c][0] - q[0]) }));
        if (anchors) for (const c of [0, ARO / 2]) if (!pc.includes(c)) e.push({ c, a: c === 0 ? 0 : Math.PI });
        e.sort((x, y) => x.c - y.c);
        let tot = 0;
        for (let k = 0; k < e.length; k++) { const d = e[(k + 1) % e.length].a - e[k].a; tot += e.length === 1 ? 2 * Math.PI : Math.abs(d) <= 1e-4 ? 3 * Math.PI : wrap2(d); }
        return Math.abs(tot - 2 * Math.PI) < 1e-6 ? e : null;
      };
      let th: { c: number; a: number }[] | null = null;
      const xs = poly.map((v) => v[0]), ys = poly.map((v) => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const cand: [number, number][] = [[mu[0], mu[1]]];
      { const g: [number, number][] = [];
        for (let i = 0; i <= ORIGIN_GRID; i++) for (let j = 0; j <= ORIGIN_GRID; j++) { const q: [number, number] = [x0 + ((x1 - x0) * i) / ORIGIN_GRID, y0 + ((y1 - y0) * j) / ORIGIN_GRID]; if (inside(poly, q)) g.push(q); }
        g.sort((u, v) => Math.hypot(u[0] - mu[0], u[1] - mu[1]) - Math.hypot(v[0] - mu[0], v[1] - mu[1]));
        cand.push(...g); }
      for (const anchors of [true, false]) {
        for (const q of cand) { const t = anglesAt(q, anchors); if (t) { th = t; if (q[0] !== mu[0] || q[1] !== mu[1]) { o[0] = q[0]; o[1] = q[1]; centreMoved++; } break; } }
        if (th) break;
      }
      if (th) {
        // the entries' angles unwrapped to increase from the first; the other rays spread evenly between them
        const un = [th[0].a];
        for (let k = 1; k < th.length; k++) un.push(un[k - 1] + (th.length === 1 ? 2 * Math.PI : wrap2(th[k].a - th[k - 1].a)));
        ang = new Array(ARO);
        for (let k = 0; k < th.length; k++) {
          const c0 = th[k].c, c1 = k + 1 < th.length ? th[k + 1].c : th[0].c + ARO, a0 = un[k], a1 = k + 1 < th.length ? un[k + 1] : un[0] + 2 * Math.PI;
          for (let c = c0; c < c1; c++) ang[c % ARO] = a0 + ((a1 - a0) * (c - c0)) / (c1 - c0);
        }
        fixed = pc;
      } else unordered++;
    }
    let l: number[] = [];
    const rays = () => ang.map((p, c) => Math.max(outermost(poly, o, Math.cos(p), Math.sin(p)), MIN_RADIUS / Math.max(MIN_RADIUS, Math.hypot(A[s] * Math.cos(p), B[s] * Math.sin(p) + BETA[s] * A[s] * Math.cos(p)))));
    if (!fixed.length) for (let it = 0; it < 4; it++) {
      l = rays();
      let mx = 0, my = 0;
      ang.forEach((p, c) => { mx += (o[0] + l[c] * Math.cos(p)) / ARO; my += (o[1] + l[c] * Math.sin(p)) / ARO; });
      o[0] -= mx - mu[0]; o[1] -= my - mu[1];
    }
    l = rays();
    for (const c of fixed) l[c] = Math.max(Math.hypot(poly[c][0] - o[0], poly[c][1] - o[1]), 1e-9);
    lam.push(l); angs.push(ang); fixedAt.push(fixed); origin.push([o[0], o[1]]);
  }
  // smooth the radii around and along (a station with its own ray angles is smoothed around only, its pinned rays not at all; the
  // stations next to it do not borrow its radii)
  for (let s = 0; s < n1; s++) { const l = lam[s], w = l.map((_, c) => (fixedAt[s].includes(c) ? l[c] : 0.25 * l[(c + ARO - 1) % ARO] + 0.5 * l[c] + 0.25 * l[(c + 1) % ARO])); for (let c = 0; c < ARO; c++) l[c] = w[c]; }
  { const own = (s: number) => fixedAt[s].length > 0;
    const w = lam.map((l, s) => (s === 0 || s === n1 - 1 || own(s) ? l.slice() : l.map((v, c) => { const a = own(s - 1) ? v : lam[s - 1][c], b = own(s + 1) ? v : lam[s + 1][c]; return 0.25 * a + 0.5 * v + 0.25 * b; })));
    for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) lam[s][c] = w[s][c]; }
  // real 2D points (in the plane about the line point), the vertex mean put on the line
  // the bisector plane between each pair of neighbouring stations: its point, its normal, and the side this station lies on (+1 behind it)
  const bis: { M: V3; B: V3; sgn: number }[][] = Array.from({ length: n1 }, () => []);
  for (let s = 0; s + 1 < n1; s++) {
    const M = sc(add3(Lc[s], Lc[s + 1]), 0.5), B = norm(add3(N[s], N[s + 1]));
    bis[s].push({ M, B, sgn: 1 }); bis[s + 1].push({ M, B, sgn: -1 });
  }
  const pts2 = (s: number, k: number, clampR: number): [number, number][] => {
    const o = origin[s], own = fixedAt[s].length > 0;
    let q = angs[s].map((p, c) => { const u = o[0] + k * lam[s][c] * Math.cos(p), v = o[1] + k * lam[s][c] * Math.sin(p); return [A[s] * u, B[s] * v + BETA[s] * A[s] * u] as [number, number]; });
    // the vertex mean is put on the line, except for a ring holding pinned vertices: it stays where its pins are
    const mean: [number, number] = own ? [0, 0] : [q.reduce((a, v) => a + v[0], 0) / ARO, q.reduce((a, v) => a + v[1], 0) / ARO];
    q = q.map((v) => [v[0] - mean[0], v[1] - mean[1]]);
    const ctr: [number, number] = own ? [A[s] * o[0], B[s] * o[1] + BETA[s] * A[s] * o[0]] : [0, 0];
    const clampQ = (): void => {
      // Each vertex may reach only as far as the bisector planes between this station and its neighbours (the ring stays between them).
      const C3 = add3(add3(Lc[s], sc(X[s], ctr[0])), sc(Y[s], ctr[1]));
      q = q.map((v, c) => {
        const dx = v[0] - ctr[0], dy = v[1] - ctr[1], r = Math.hypot(dx, dy);
        if (r < 1e-12 || fixedAt[s].includes(c)) return v;
        const u = add3(sc(X[s], dx / r), sc(Y[s], dy / r));
        let lim = r;
        for (const pl of bis[s]) {
          const dd = pl.sgn * dot(u, pl.B), g = -pl.sgn * dot(sub(C3, pl.M), pl.B);
          if (dd > 1e-9) lim = Math.min(lim, g <= 0 ? MIN_RADIUS : (PLANE_SAFETY * g) / dd);
        }
        return lim < r ? [ctr[0] + (dx * lim) / r, ctr[1] + (dy * lim) / r] : v;
      });
    };
    if (clampR < Infinity) {
      clampQ();
      // clamping moves the vertex mean: put it back on the line (clamping again, then a last shift), so that the line direction the
      // fold test reads from the rings' centroids is the one the planes were laid for
      if (!own) for (let it = 0; it < RECENTRE; it++) {
        const m: [number, number] = [q.reduce((a, v) => a + v[0], 0) / ARO, q.reduce((a, v) => a + v[1], 0) / ARO];
        q = q.map((v) => [v[0] - m[0], v[1] - m[1]]);
        if (it < RECENTRE - 1) clampQ();
      }
    }
    return q;
  };
  // 3. how far a ring may reach before neighbouring planes meet
  const reach: number[] = new Array(n1).fill(Infinity);
  for (let s = 0; s + 1 < n1; s++) {
    const d = len(sub(Lc[s + 1], Lc[s])), ang = Math.acos(Math.max(-1, Math.min(1, dot(N[s], N[s + 1]))));
    const rho = ang < 1e-9 ? Infinity : d / (2 * Math.tan(ang / 2));
    reach[s] = Math.min(reach[s], PLANE_SAFETY * rho); reach[s + 1] = Math.min(reach[s + 1], PLANE_SAFETY * rho);
  }
  // 4. radii: area per station, then as a whole
  const area0 = orig2.map((q) => area2(q));
  const gain = new Array(n1).fill(1);
  {
    const ar = Array.from({ length: n1 }, (_, s) => area2(pts2(s, 1, Infinity)));
    for (let s = 0; s < n1; s++) gain[s] = ar[s] > 0 && area0[s] > 0 ? Math.min(AREA_CLAMP[1], Math.max(AREA_CLAMP[0], Math.sqrt(area0[s] / ar[s]))) : 1;
    smoothAlong(gain, 1);
  }
  let kk = 1, clamped = 0, unresolved = 0;
  /**
   * A pinned vertex keeps its own place, so its angle about the ring may not fall between its neighbours' fixed angles. Each
   * unpinned vertex that is then out of order is put at the middle angle between its neighbours (the outline's crossing there);
   * returns the rings still out of order (a pin conflict).
   */
  const reorder = (s: number, k: number): number => {
    const fixed = new Set(pinned[s]);
    const q = (c: number): [number, number] => { const d = sub(P[s][c], Ls[s]); return [dot(d, X[s]), dot(d, Y[s])]; };
    const wrap = (a: number) => { while (a <= -Math.PI) a += 2 * Math.PI; while (a > Math.PI) a -= 2 * Math.PI; return a; };
    let bad = true;
    for (let pass = 0; pass < 6 && bad; pass++) {
      const v = Array.from({ length: ARO }, (_, c) => q(c));
      const m: [number, number] = [v.reduce((a, x) => a + x[0], 0) / ARO, v.reduce((a, x) => a + x[1], 0) / ARO];
      const th = v.map((x) => Math.atan2(x[1] - m[1], x[0] - m[0]));
      bad = false;
      for (let c = 0; c < ARO; c++) {
        const a = wrap(th[c] - th[(c + ARO - 1) % ARO]), b = wrap(th[(c + 1) % ARO] - th[c]);
        if (a > 1e-3 && b > 1e-3) continue;
        bad = true;
        if (fixed.has(c)) continue;
        const t0 = th[(c + ARO - 1) % ARO], t1 = th[(c + 1) % ARO], mid = t0 + wrap(t1 - t0) / 2;
        const r = outermost(orig2[s], m, Math.cos(mid), Math.sin(mid)) * k;
        const rr = Math.max(MIN_RADIUS, Math.min(r, reach[s]));
        P[s][c] = add3(add3(Ls[s], sc(X[s], m[0] + rr * Math.cos(mid))), sc(Y[s], m[1] + rr * Math.sin(mid)));
      }
    }
    return bad ? 1 : 0;
  };
  const fill = () => {
    clamped = 0; unresolved = 0;
    for (let s = 0; s < n1; s++) {
      if (keep[s]) { for (let c = 0; c < ARO; c++) P[s][c] = origP[s][c]; continue; }
      const q = pts2(s, kk * gain[s], reach[s]);
      for (let c = 0; c < ARO; c++) P[s][c] = add3(add3(Lc[s], sc(X[s], q[c][0])), sc(Y[s], q[c][1]));
      if (!pinned[s].length) for (const e of [0, 1]) {
        const k = e === 0 ? s : n1 - 1 - s;
        if (nEnd[e] && k >= 1 && k <= endK[e]) for (let c = 0; c < ARO; c++) P[s][c] = add3(P[s][c], sc(N[s], endH[e][c] * (1 - k / (endK[e] + 1))));
      }
      for (const c of pinned[s]) P[s][c] = origP[s][c];
      if (pinned[s].length && !fixedAt[s].length) unresolved += reorder(s, kk * gain[s]);
    }
    store();
    f.volume = volumeOf(f.mid, f.normal, f.half, nu, n1);
  };
  const store = () => {
    for (let s = 0; s < n1; s++) {
      for (let j = 1; j < nu - 1; j++) {
        const t = P[s][j], b = P[s][ARO - j], d = sub(t, b), h = len(d) / 2, o = node(j, s);
        const m = sc(add3(t, b), 0.5), n = h > 1e-9 ? sc(d, 1 / (2 * h)) : get(f.normal, j, s);
        f.mid.set(m, o); f.normal.set(n, o); f.half[j * n1 + s] = h;
      }
      for (const [j, c] of [[0, 0], [nu - 1, nu - 1]] as const) {
        const o = node(j, s), nj = node(j === 0 ? 1 : nu - 2, s);
        f.mid.set(P[s][c], o);
        f.normal.set(f.normal.subarray(nj, nj + 3), o);
      }
    }
  };
  const snap = f.target > 0 && Math.abs(volume0 / f.target - 1) > VOLUME_SNAP;
  for (let it = 0; it < (snap ? VOLUME_ITER : 4); it++) {
    fill();
    const target = snap ? f.target : volume0 || f.target;
    if (Math.abs(f.volume / target - 1) < VOLUME_TOL) break;
    kk *= Math.sqrt(target / Math.max(f.volume, 1e-12));
  }
  // 4b. bone-aware (sa22): ring centres out of the obstacles within their planes, each ray's radius limited to its clear distance,
  // the volume restored on the rays that were not limited
  if (ob) {
    // sa25: the bone clearance may add an inverted section (the trapezius' insertion end); the largest share of the centre shift that adds none is taken
    const was = { mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) };
    const inv0 = invertedSections(meshOf(f, false)).length;
    for (const share of BUILD_SHARES) {
      f.mid.set(was.mid); f.normal.set(was.normal); f.half.set(was.half);
      clearBuilt(f, ob.bonesOnly(), margin, snap ? f.target : volume0 || f.target, share);
      if (invertedSections(meshOf(f, false)).length <= inv0) break;
    }
  }
  // 5. pins: the node's pair moves together onto its pin
  const { pinShift, deepShift } = snapPins(f);
  f.volume = volumeOf(f.mid, f.normal, f.half, nu, n1);
  unresolved += unordered;
  f.star = true;
  f.starGoal = snap ? f.target : volume0 || f.target;
  return { pinShift, deepShift, clamped, unresolved, volumeRatio: f.volume / (volume0 || 1) };
}

// Radial settling (sa21, opt-in with the rest of this file). A star field keeps each ring's centre and the direction of each of its
// 24 rays; settling and collision change only the radii along the rays, so a ring stays star-shaped and in its plane.

/** Step of the search along a ray for a radius that clears the obstacles, m. Authored. */
const RAY_STEP = 0.0002;
/** Most a radius may move to clear an obstacle, as a share of its radius (a ray along a bone's surface would otherwise run far). Authored. */
const RAY_SHARE = 0.5;
/** Most a radius may move towards its packing cell's boundary, as a share of its built radius (sa25: was RAY_SHARE, 0.5). Authored. */
const PACK_RAY_SHARE = 10;
/** Rounds of restoring the volume by rescaling the free radii. Authored (sa24: 8 to 16, so that the female trapezius, 0.969 after settling, is restored to 0.987). */
const RADIAL_ROUNDS = 16;
/** Most the free radii are rescaled in one round. Authored. */
const RADIAL_RESCALE: [number, number] = [0.8, 1.25];

/** One ring's rays: centre, directions, radii as they are, how far each may reach, and whether each may move at all. */
export interface Rays { C: V3[]; C0: V3[]; D: V3[][]; r: number[][]; rmax: number[][]; free: number[][]; /** least radius each ray may be given (see bandFloor) */ fl?: number[][]; /** a shifted ring carries a held vertex (free < 1) only by its free share (packing, sa23) */ follow?: true }

/** The rings of a field as 24 points each (the field's mid-surface plus or minus its half thickness along the normal). */
export function ringPoints(f: MuscleField): V3[][] {
  const n1 = f.ns + 1, nu = f.nu, P: V3[][] = [];
  for (let s = 0; s < n1; s++) {
    const r: V3[] = [];
    for (let c = 0; c < ARO; c++) {
      const j = c <= nu - 1 ? c : ARO - c, sign = c > 0 && c < nu - 1 ? 1 : c > nu - 1 ? -1 : 0, o = (j * n1 + s) * 3, h = f.half[j * n1 + s] * sign;
      r.push([f.mid[o] + f.normal[o] * h, f.mid[o + 1] + f.normal[o + 1] * h, f.mid[o + 2] + f.normal[o + 2] * h]);
    }
    P.push(r);
  }
  return P;
}

/**
 * A star field that reaches collision with a ring turned inside out (a laid layout whose rings were disturbed after the build: the
 * rings' normals are not the mid-surface's, so a refit of them can turn a thin ring over) is mended before the rounds begin, which only
 * guard against turning more rings over and could never turn one back. Each run of such stations (ends excluded) is redrawn between the
 * nearest rings either side of it that wind the muscle's way, each ring point a straight blend of its two anchors' (a pinned node is left
 * where it is). The mend is kept only if it leaves fewer rings turned over than it found, and none newly.
 */
export function mendFlipped(f: MuscleField): void {
  const n1 = f.ns + 1, nu = f.nu, bad = flippedSections(meshOf(f, false)).filter((s) => s > 0 && s < n1 - 1);
  if (!bad.length) return;
  const count = () => new Set([...invertedSections(meshOf(f, false)), ...flippedSections(meshOf(f, false))]).size;
  const before = count(), was = { mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) };
  const P = ringPoints(f), isBad = new Set(bad);
  for (const s of bad) {
    let a = s - 1, b = s + 1;
    while (isBad.has(a)) a--;
    while (isBad.has(b)) b++;
    const w = (s - a) / (b - a);
    for (let j = 0; j < nu; j++) {
      const o = (j * n1 + s) * 3, free = 1 - f.hold[j * n1 + s];
      if (free <= 0) continue;
      // each ring point goes to its blend of the anchors' by the node's free share, as a pinned node's neighbours give way (fascicles.ts, pins)
      const at = (c: number): V3 => [0, 1, 2].map((k) => P[s][c][k] + (P[a][c][k] + (P[b][c][k] - P[a][c][k]) * w - P[s][c][k]) * free) as V3;
      if (j === 0 || j === nu - 1) { f.mid.set(at(j), o); continue; }
      const t = at(j), u = at(ARO - j), d = sub(t, u), h = len(d) / 2;
      f.mid.set([0, 1, 2].map((k) => (t[k] + u[k]) / 2), o);
      if (h > 1e-9) f.normal.set([d[0] / (2 * h), d[1] / (2 * h), d[2] / (2 * h)], o);
      f.half[j * n1 + s] = h;
    }
  }
  f.volume = volumeOf(f.mid, f.normal, f.half, nu, n1);
  if (count() >= before) { f.mid.set(was.mid); f.normal.set(was.normal); f.half.set(was.half); f.volume = volumeOf(f.mid, f.normal, f.half, nu, n1); }
}

/** How far each ray may reach before the bisector planes between neighbouring stations (the station planes are square to the line of centres), never below the radius it has. */
function planeLimits(C: V3[], D: V3[][], r: number[][]): number[][] {
  const n1 = C.length;
  const T = C.map((_, s) => norm(sub(C[Math.min(n1 - 1, s + 1)], C[Math.max(0, s - 1)])));
  const rmax = r.map((rs) => rs.map(() => Infinity));
  for (let s = 0; s + 1 < n1; s++) {
    const M = sc(add3(C[s], C[s + 1]), 0.5), B = norm(add3(T[s], T[s + 1]));
    for (const [t, sgn] of [[s, 1], [s + 1, -1]] as const) for (let c = 0; c < ARO; c++) {
      const dd = sgn * dot(D[t][c], B), g = -sgn * dot(sub(C[t], M), B);
      if (dd > 1e-9) rmax[t][c] = Math.min(rmax[t][c], g <= 0 ? MIN_RADIUS : (PLANE_SAFETY * g) / dd);
    }
  }
  // never below the radius the ray has now
  for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) rmax[s][c] = isFinite(rmax[s][c]) ? Math.max(r[s][c], rmax[s][c]) : r[s][c] * 4;
  return rmax;
}

/** The rays of a field's rings about each ring's vertex mean; `free` is how far each may move (1 - the pins' hold; 0 for the end stations). */
export function raysOf(f: MuscleField): Rays {
  const n1 = f.ns + 1, nu = f.nu, P = ringPoints(f);
  const C = P.map((r) => r.reduce((a, p) => add3(a, sc(p, 1 / ARO)), [0, 0, 0] as V3));
  const D: V3[][] = [], r: number[][] = [], free: number[][] = [];
  for (let s = 0; s < n1; s++) {
    const d: V3[] = [], rr: number[] = [], fr: number[] = [];
    for (let c = 0; c < ARO; c++) {
      const v = sub(P[s][c], C[s]), l = len(v), j = c <= nu - 1 ? c : ARO - c;
      d.push(l > 1e-9 ? sc(v, 1 / l) : [0, 0, 0]); rr.push(l);
      fr.push(s === 0 || s === n1 - 1 || l <= 1e-9 ? 0 : 1 - f.hold[j * n1 + s]);
    }
    D.push(d); r.push(rr); free.push(fr);
  }
  const rmax = planeLimits(C, D, r);
  return { C, C0: C.map((c) => [...c] as V3), D, r, rmax, free };
}

/** Writes radii back into the field: each node whose ring points moved gets its mid-surface, normal and half thickness from them. */
export function putRadii(f: MuscleField, R: Rays, r: number[][]): void {
  const n1 = f.ns + 1, nu = f.nu;
  for (let s = 1; s < n1 - 1; s++) {
    // a ring whose centre moved carries a held vertex (free < 1) only by its free share: a pinned vertex stays where its pin holds it
    const q = (c: number): V3 => (R.free[s][c] >= 1 || !R.follow ? add3(R.C[s], sc(R.D[s][c], r[s][c])) : add3(add3(R.C0[s], sc(sub(R.C[s], R.C0[s]), R.free[s][c])), sc(R.D[s][c], r[s][c])));
    for (let j = 0; j < nu; j++) {
      const c1 = j, c2 = ARO - j, shifted = R.C[s][0] !== R.C0[s][0] || R.C[s][1] !== R.C0[s][1] || R.C[s][2] !== R.C0[s][2];
      const moved = shifted || r[s][c1] !== R.r[s][c1] || (j > 0 && j < nu - 1 && r[s][c2] !== R.r[s][c2]);
      if (!moved) continue;
      const o = (j * n1 + s) * 3;
      if (j === 0 || j === nu - 1) { f.mid.set(q(c1), o); continue; }
      const t = q(c1), b = q(c2), d = sub(t, b), h = len(d) / 2;
      f.mid.set(sc(add3(t, b), 0.5), o);
      if (h > 1e-9) f.normal.set(sc(d, 1 / (2 * h)), o);
      f.half[j * n1 + s] = h;
    }
  }
  f.volume = volumeOf(f.mid, f.normal, f.half, nu, n1);
}

/** Most the interpolated distance to the obstacles changes per unit of distance (1 for a true distance; a little more for its trilinear lattice). Authored (sa27). */
const EDGE_SLOPE = 1.2;

/**
 * Moves each free radius that ends nearer to an obstacle than `margin` to the nearest radius along its own ray that clears it
 * (inwards first on a tie), within [MIN_RADIUS, rmax]; if none clears it the best radius tried. Returns the radii and which were moved.
 */
export class ClearMemo {
  /** Per ray: a lower bound of its distance to the obstacles (NaN: none), and the five radii (itself, the two stations beside it, the two rays beside it) it held when measured. */
  readonly lb: Float64Array;
  readonly snap: Float64Array;
  /** Per ray: the centres of the rings its stencil lies on (the ring before, its own, the ring after) when it was measured. */
  readonly ctr: Float64Array;
  constructor(n1: number) { this.lb = new Float64Array(n1 * ARO).fill(NaN); this.snap = new Float64Array(n1 * ARO * 5); this.ctr = new Float64Array(n1 * ARO * 9); }
}

export function clearRadii(R: Rays, r: number[][], ob: Obstacles, margin: number, limited: boolean[][], edges = false, fresh = false, memo?: ClearMemo, cap?: number[][]): void {
  const n1 = R.C.length, cur = new Float64Array(5);
  const ex = new Float64Array(4 * 3);
  // the point at radius x along ray c of ring s, written into out[o..o+2]
  const put = (out: Float64Array, o: number, s: number, c: number, x: number) => { const C = R.C[s], D = R.D[s][c]; out[o] = C[0] + D[0] * x; out[o + 1] = C[1] + D[1] * x; out[o + 2] = C[2] + D[2] * x; };
  const q = new Float64Array(3);
  const at = (s: number, c: number, x: number) => {
    put(q, 0, s, c, x);
    let d = ob.dist(q[0], q[1], q[2]);
    if (!edges) return d;
    // the middles of the edges the vertex lies on (to the next and previous ring, and round the ring), which the bone check also reads
    let m = 0;
    if (s - 1 >= 0) put(ex, 3 * m++, s - 1, c, r[s - 1][c]);
    if (s + 1 < n1) put(ex, 3 * m++, s + 1, c, r[s + 1][c]);
    put(ex, 3 * m++, s, (c + 1) % ARO, r[s][(c + 1) % ARO]);
    put(ex, 3 * m++, s, (c + ARO - 1) % ARO, r[s][(c + ARO - 1) % ARO]);
    // an edge's middle is half the edge from the vertex: a vertex clear of the bone by more than that (times the lattice's slope) leaves every middle clear
    let longest = 0;
    for (let e = 0; e < m; e++) { const a = ex[3 * e] - q[0], b = ex[3 * e + 1] - q[1], g = ex[3 * e + 2] - q[2]; longest = Math.max(longest, Math.sqrt(a * a + b * b + g * g)); }
    if (d - EDGE_SLOPE * longest * 0.5 >= margin) return d - EDGE_SLOPE * longest * 0.5;
    for (let e = 0; e < m; e++) d = Math.min(d, ob.dist((q[0] + ex[3 * e]) / 2, (q[1] + ex[3 * e + 1]) / 2, (q[2] + ex[3 * e + 2]) / 2));
    return d;
  };
  for (let s = 0; s < r.length; s++) for (let c = 0; c < ARO; c++) {
    const fr = R.free[s][c];
    if (fr <= 0 || (fresh && limited[s][c])) continue;
    const r0 = r[s][c];
    let i = 0;
    if (memo) {
      // A ray measured clear stays clear while the radii of its stencil have not moved, between them, more than the distance it was clear by (less the lattice's slope).
      i = s * ARO + c;
      cur[0] = r0; cur[1] = s > 0 ? r[s - 1][c] : 0; cur[2] = s < n1 - 1 ? r[s + 1][c] : 0; cur[3] = r[s][(c + 1) % ARO]; cur[4] = r[s][(c + ARO - 1) % ARO];
      if (memo.lb[i] === memo.lb[i]) {
        // (a memo kept across calls, as the collision step's, also counts how far the three rings' centres have moved since)
        let moved = 0, shifted = 0;
        for (let k = 0; k < 5; k++) moved = Math.max(moved, Math.abs(cur[k] - memo.snap[i * 5 + k]));
        for (let k = 0; k < 3; k++) {
          const C = R.C[Math.min(n1 - 1, Math.max(0, s + k - 1))], o = i * 9 + k * 3;
          shifted = Math.max(shifted, Math.hypot(C[0] - memo.ctr[o], C[1] - memo.ctr[o + 1], C[2] - memo.ctr[o + 2]));
        }
        if (memo.lb[i] - EDGE_SLOPE * (moved + shifted) >= margin) continue;
      }
    }
    const d0 = at(s, c, r0);
    if (d0 >= margin) {
      if (memo) {
        memo.lb[i] = d0; memo.snap.set(cur, i * 5);
        for (let k = 0; k < 3; k++) { const C = R.C[Math.min(n1 - 1, Math.max(0, s + k - 1))]; memo.ctr.set(C, i * 9 + k * 3); }
      }
      continue;
    }
    if (memo) memo.lb[i] = NaN;
    const top = Math.min(R.rmax[s][c], R.r[s][c] * (1 + RAY_SHARE), cap ? Math.max(r0, cap[s][c]) : Infinity), bot = Math.max(MIN_RADIUS, R.r[s][c] * (1 - RAY_SHARE), R.fl ? R.fl[s][c] : 0);
    let best = r0, bestD = d0, found = -1;
    for (let k = 1; ; k++) {
      const lo = r0 - k * RAY_STEP, hi = r0 + k * RAY_STEP;
      if (lo < bot && hi > top) break;
      for (const x of [lo, hi]) {
        if (x < bot || x > top) continue;
        const d = at(s, c, x);
        if (d >= margin) { found = x; break; }
        if (d > bestD) { bestD = d; best = x; }
      }
      if (found >= 0) break;
    }
    const to = found >= 0 ? found : best;
    r[s][c] = r0 + (to - r0) * fr;
    limited[s][c] = true;
  }
}

/**
 * Share of the in-plane offset between two neighbouring rings' centres that a radius may not be reduced below (authored, sa22). A band
 * between rings s and s+1 cannot fold while every radius of both exceeds the centres' offset, so a radius that was above that is not
 * taken below it (a radius that began below it is left as it was).
 */
const BAND_K = 1;
/** Stations over which a ring's centre shift is ramped up from a fixed end ring (authored, sa22). */
const END_RAMP = 3;
/** Share of a ring's mean radius its centre may move within the ring's plane to clear an obstacle. Authored. */
const SHIFT_SHARE = 0;
/** Samples through each node's thickness read when shifting (the bone check's own count, validate/bone.ts THICK_STEPS), and the paths of a ring's half (ACROSS - 1). */
const CHORD_STEPS = 8;
const NU_HALF = 12;
/** Passes of [1 2 1]/4 smoothing of the centre shifts along the line. Authored. */
const SHIFT_PASSES = 2;

/** Fills R.fl: for each ray, min(its radius now, BAND_K times the larger in-plane offset of its ring's centre from its neighbours'). */
function bandFloor(R: Rays): void {
  const n1 = R.C.length, T = R.C.map((_, s) => norm(sub(R.C[Math.min(n1 - 1, s + 1)], R.C[Math.max(0, s - 1)])));
  const off = (a: number, b: number) => { const d = sub(R.C[b], R.C[a]), t = norm(add3(T[a], T[b])); return len(sub(d, sc(t, dot(d, t)))); };
  R.fl = R.r.map((rs, s) => { const o = BAND_K * Math.max(s > 0 ? off(s - 1, s) : 0, s + 1 < n1 ? off(s, s + 1) : 0); return rs.map((v) => Math.min(v, o)); });
}

/**
 * Moves each ring's centre within its own plane (rigidly: every ray's direction kept) away from the obstacles its vertices
 * are in, the mean push of those vertices, then smooths the shifts along the line. The planes and rays are untouched.
 */
function shiftRings(R: Rays, ob: Obstacles, margin: number, share = SHIFT_SHARE, accumulate = false): number {
  const n1 = R.C.length, T = R.C.map((_, s) => norm(sub(R.C[Math.min(n1 - 1, s + 1)], R.C[Math.max(0, s - 1)])));
  const t: V3[] = [];
  for (let s = 0; s < n1; s++) {
    let acc: V3 = [0, 0, 0], k = 0, fmin = 1;
    // a ring all of whose points (vertices and chords lie within its largest radius of the centre) are clear of the obstacles is skipped
    const rmax = Math.max(...R.r[s]), dc = ob.dist(R.C[s][0], R.C[s][1], R.C[s][2]);
    if (dc - EDGE_SLOPE * rmax >= margin) { t.push([0, 0, 0]); continue; }
    for (let c = 0; c < ARO; c++) {
      fmin = Math.min(fmin, R.free[s][c]);
      const q = add3(R.C[s], sc(R.D[s][c], R.r[s][c])), d = ob.dist(q[0], q[1], q[2]);
      if (d >= margin) continue;
      const g = ob.away(q);
      acc = add3(acc, sc(g, margin - d)); k++;
    }
    // and the points through the thickness (the chord from a top vertex to its bottom one), which the bone check also reads
    for (let j = 1; j < NU_HALF; j++) for (let m = 1; m < CHORD_STEPS; m++) {
      const a = add3(R.C[s], sc(R.D[s][j], R.r[s][j])), b = add3(R.C[s], sc(R.D[s][ARO - j], R.r[s][ARO - j])), w = m / CHORD_STEPS;
      const q: V3 = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w], d = ob.dist(q[0], q[1], q[2]);
      if (d >= margin) continue;
      acc = add3(acc, sc(ob.away(q), margin - d)); k++;
    }
    if (!k || fmin <= 0) { t.push([0, 0, 0]); continue; }
    let v = sc(acc, 1 / k);
    v = sub(v, sc(T[s], dot(v, T[s])));
    const rm = R.r[s].reduce((a, b) => a + b, 0) / ARO, cap = share * rm, l = len(v), ts = sc(v, (l > cap ? cap / l : 1) * fmin);
    t.push(ts);
  }
  for (let p = 0; p < SHIFT_PASSES; p++) {
    const w = t.map((v) => [...v] as V3);
    for (let s = 1; s < n1 - 1; s++) for (let k = 0; k < 3; k++) w[s][k] = 0.25 * t[s - 1][k] + 0.5 * t[s][k] + 0.25 * t[s + 1][k];
    for (let s = 0; s < n1; s++) t[s] = w[s];
  }
  // the end rings are fixed: a neighbouring ring's shift is ramped up from them (END_RAMP stations), so that no band to a fixed ring is sheared
  for (let s = 0; s < n1; s++) { const k = Math.min(s, n1 - 1 - s) / END_RAMP; if (k < 1) t[s] = sc(t[s], k); }
  R.C = (accumulate ? R.C : R.C0).map((c, s) => (R.free[s].every((x) => x > 0) ? add3(c, t[s]) : c));
  return Math.max(0, ...t.map(len));
}

/**
 * Settling for a star field: only the radii change. The ends are thinned as before (`flush`), the free radii that went into an
 * obstacle (or nearer than `margin`) are moved along their rays, and the volume is restored by rescaling the radii that were not
 * moved by an obstacle; a push that would add an inverted section is taken in part, as for the other fields.
 */
export function settleStar(f: MuscleField, ob: Obstacles, margin: number, flush: () => void, inverted: () => number): void {
  const V0 = f.volume, was = { mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) };
  const inv0 = inverted();
  flush();
  const R = raysOf(f), n1 = f.ns + 1;
  const run = (share: number) => {
    f.mid.set(was.mid); f.normal.set(was.normal); f.half.set(was.half); flush();
    R.C = R.C0;
    if (SHIFT_SHARE > 0) shiftRings(R, ob, margin);
    bandFloor(R);
    const r = R.r.map((rs) => rs.slice()), limited = r.map((rs) => rs.map(() => false)), memo = new ClearMemo(n1);
    clearRadii(R, r, ob, margin, limited, false, false, memo);
    for (let round = 0; round < RADIAL_ROUNDS; round++) {
      const sh = r.map((rs, s) => rs.map((v, c) => R.r[s][c] + (v - R.r[s][c]) * share));
      putRadii(f, R, sh);
      if (Math.abs(f.volume / V0 - 1) < VOLUME_TOL) break;
      const k = Math.max(RADIAL_RESCALE[0], Math.min(RADIAL_RESCALE[1], Math.sqrt(V0 / Math.max(f.volume, 1e-12))));
      for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) if (!limited[s][c] && R.free[s][c] > 0) r[s][c] = Math.max(Math.max(MIN_RADIUS, R.r[s][c] * (1 - RAY_SHARE), R.fl ? R.fl[s][c] : 0), Math.min(Math.min(R.rmax[s][c], R.r[s][c] * (1 + RAY_SHARE)), r[s][c] + (r[s][c] * k - r[s][c]) * R.free[s][c]));
      clearRadii(R, r, ob, margin, limited, false, false, memo);
    }
    const out = r.map((rs, s) => rs.map((v, c) => R.r[s][c] + (v - R.r[s][c]) * share));
    putRadii(f, R, out);
  };
  for (const share of [1, 0.5, 0.25, 0]) {
    run(share);
    if (inverted() <= inv0) return;
  }
}

/**
 * Bone clearance inside the build (sa22): the rings' centres are moved within their planes away from the obstacles, each free radius
 * is moved to the nearest radius along its ray that clears them, and the volume is restored to `target` (VOLUME_TOL) by rescaling
 * the radii the obstacles did not limit. The rays' directions and the held (pinned) radii are not touched.
 */
function clearBuilt(f: MuscleField, ob: Obstacles, margin: number, target: number, share = 1): void {
  const R = raysOf(f), n1 = f.ns + 1;
  for (let it = 0; it < BUILD_SHIFTS; it++) {
    // each round adds to the shift so far (the rings translate rigidly, so their radii are unchanged)
    // (a round that finds nothing near an obstacle moves nothing, and so would every round after it)
    if (shiftRings(R, ob, margin, BUILD_SHIFT_SHARE, true) <= BUILD_SHIFT_STOP) break;
  }
  // a share of the centre shift (the inversion guard in starSections takes the largest that adds no inverted section)
  if (share < 1) R.C = R.C.map((c, s) => add3(R.C0[s], sc(sub(c, R.C0[s]), share)));
  bandFloor(R);
  const r = R.r.map((rs) => rs.slice()), limited = r.map((rs) => rs.map(() => false)), memo = new ClearMemo(n1);
  clearRadii(R, r, ob, margin, limited, true, false, memo);
  for (let round = 0; round < RADIAL_ROUNDS; round++) {
    putRadii(f, R, r);
    if (Math.abs(f.volume / target - 1) < VOLUME_TOL) break;
    const k = Math.max(RADIAL_RESCALE[0], Math.min(RADIAL_RESCALE[1], Math.sqrt(target / Math.max(f.volume, 1e-12))));
    for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) if (!limited[s][c] && R.free[s][c] > 0) r[s][c] = Math.max(Math.max(MIN_RADIUS, R.r[s][c] * (1 - RAY_SHARE), R.fl ? R.fl[s][c] : 0), Math.min(Math.min(R.rmax[s][c], R.r[s][c] * (1 + RAY_SHARE)), r[s][c] + (r[s][c] * k - r[s][c]) * R.free[s][c]));
    clearRadii(R, r, ob, margin, limited, true, false, memo);
  }
  putRadii(f, R, r);
}

/** Puts each pinned node exactly on its pin (the node's pair moves together; a deep pin's ring vertex is left where it is). Returns how far each moved. */
function snapPins(f: MuscleField): { pinShift: number[]; deepShift: number[] } {
  const pinShift: number[] = [], deepShift: number[] = [];
  for (const pin of f.pins) {
    const o = pin.node * 3;
    const want: V3 = pin.deep ? [pin.p[0] + f.normal[o] * f.half[pin.node] * f.outer, pin.p[1] + f.normal[o + 1] * f.half[pin.node] * f.outer, pin.p[2] + f.normal[o + 2] * f.half[pin.node] * f.outer] : pin.p;
    const d = sub(want, [f.mid[o], f.mid[o + 1], f.mid[o + 2]] as V3);
    pinShift.push(len(d));
    if (pin.deep) { deepShift.push(len(d)); continue; }
    for (let k = 0; k < 3; k++) f.mid[o + k] += d[k];
  }
  return { pinShift, deepShift };
}

// Star-preserving packing (sa23). The plane solver (pack.ts) says where each muscle's cell lies in each cutting plane; for a star
// field that answer is only a target: each ring's centre moves towards its cell's centroid and each ray's radius towards the cell's
// boundary along the ray, within the same limits as the build (bone clearance, band floor, plane limit), with the volume restored on
// the rays nothing limited. The rays' directions, the pinned nodes and the rings outside the packed range stay as they were.

/** Share of a ring's mean radius its centre may move towards its cell's centroid. Authored (sa25: was 0.5; the built rings of some thigh muscles lie 50-100 mm from their cells, so the cap left them in their neighbours; 10 is effectively uncapped, the band floor and plane limit still bound the radii). */
export const PACK_SHIFT_SHARE = 10;
/** Rings whose weight (blend at the ends of the packed range) is under this are left as built. Authored (sa23). */
export const PACK_WEIGHT_MIN = 0.01;

/**
 * The shift of each ring's centre: `raw[s]` (towards the cell's centroid, or null for a ring without a cell) taken in the ring's
 * own plane, at most PACK_SHIFT_SHARE of the ring's mean radius, times the ring's weight, smoothed along the line and ramped up
 * from the fixed end rings; rings holding pinned nodes are not moved.
 */
export function packShifts(R: Rays, raw: (V3 | null)[], weight: number[], axis: V3): V3[] {
  const n1 = R.C.length, T = R.C.map((_, s) => norm(sub(R.C[Math.min(n1 - 1, s + 1)], R.C[Math.max(0, s - 1)])));
  const t: V3[] = [];
  for (let s = 0; s < n1; s++) {
    const v0 = raw[s];
    if (!v0 || weight[s] <= PACK_WEIGHT_MIN) { t.push([0, 0, 0]); continue; }
    // in the ring's plane with the same projection on the cutting plane: the excess along the line is taken up along the bone's axis
    const ta = dot(T[s], axis), v = Math.abs(ta) > 0.3 ? sub(v0, sc(axis, dot(v0, T[s]) / ta)) : sub(v0, sc(T[s], dot(v0, T[s]))), rm = R.r[s].reduce((a, b) => a + b, 0) / ARO, cap = PACK_SHIFT_SHARE * rm, l = len(v);
    t.push(sc(v, (l > cap ? cap / l : 1) * weight[s]));
  }
  for (let p = 0; p < SHIFT_PASSES; p++) {
    const w = t.map((v) => [...v] as V3);
    for (let s = 1; s < n1 - 1; s++) for (let k = 0; k < 3; k++) w[s][k] = 0.25 * t[s - 1][k] + 0.5 * t[s][k] + 0.25 * t[s + 1][k];
    for (let s = 0; s < n1; s++) t[s] = w[s];
  }
  for (let s = 0; s < n1; s++) { const k = Math.min(s, n1 - 1 - s) / END_RAMP; if (k < 1) t[s] = sc(t[s], k); }
  return t;
}

/**
 * Places a field's rings: centres at C0 + shift, each free ray's radius moved from its built value towards `want[s][c]` (NaN: no
 * target) by weight[s], then cleared of the obstacles (clearRadii, the band floor and plane limit as in the build) and the volume
 * restored to `target` on the rays nothing limited, first on the rays of the packed range (weight > 0), then on all.
 */
export function packRings(f: MuscleField, R: Rays, shift: V3[], want: number[][], weight: number[], ob: Obstacles, margin: number, target: number): void {
  const n1 = f.ns + 1;
  R.C = R.C0.map((c, s) => add3(c, shift[s]));
  R.follow = true;
  bandFloor(R);
  const bounds = (s: number, c: number): [number, number] => [Math.max(MIN_RADIUS, R.r[s][c] * (1 - PACK_RAY_SHARE), R.fl ? R.fl[s][c] : 0), Math.min(R.rmax[s][c], R.r[s][c] * (1 + PACK_RAY_SHARE))];
  const r = R.r.map((rs) => rs.slice()), limited = r.map((rs) => rs.map(() => false)), memo = new ClearMemo(n1);
  for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) {
    const w = weight[s] * R.free[s][c], x = want[s][c];
    if (w <= 0 || !isFinite(x)) continue;
    const [lo, hi] = bounds(s, c), tgt = Math.max(lo, Math.min(hi, x));
    r[s][c] = R.r[s][c] + (tgt - R.r[s][c]) * w;
  }
  clearRadii(R, r, ob, margin, limited, true, false, memo);
  for (let round = 0; round < 2 * RADIAL_ROUNDS; round++) {
    putRadii(f, R, r);
    if (Math.abs(f.volume / target - 1) < VOLUME_TOL) break;
    const wide = round >= RADIAL_ROUNDS;
    const k = Math.max(RADIAL_RESCALE[0], Math.min(RADIAL_RESCALE[1], Math.sqrt(target / Math.max(f.volume, 1e-12))));
    for (let s = 0; s < n1; s++) {
      if (!wide && weight[s] <= PACK_WEIGHT_MIN) continue;
      for (let c = 0; c < ARO; c++) if (!limited[s][c] && R.free[s][c] > 0) { const [lo, hi] = bounds(s, c); r[s][c] = Math.max(lo, Math.min(hi, r[s][c] + (r[s][c] * k - r[s][c]) * R.free[s][c])); }
    }
    clearRadii(R, r, ob, margin, limited, true, false, memo);
  }
  putRadii(f, R, r);
  snapPins(f);
  f.volume = volumeOf(f.mid, f.normal, f.half, f.nu, n1);
}

/** The volume a star field is brought to by the build: its target when the builder missed it by more than VOLUME_SNAP, else the builder's. */
export function starTarget(f: MuscleField): number {
  return f.target > 0 && Math.abs(f.volume / f.target - 1) > VOLUME_SNAP ? f.target : f.volume || f.target;
}
export { BUILD_MARGIN as STAR_MARGIN };

// Star-preserving collision (sa24). collide.ts finds, for each face point, how deep it lies in another muscle and the way out. For a star
// field that push is only read along the rings' own rays: each ring's radii change by the push's component along their ray, and its centre
// moves, within its plane and bounded, by what is left of the mean push. Nodes are never moved freely: every ring stays a star about its
// centre, in its plane, with its rays' directions; the band rule, plane limit, bone clearance and pins are those of the build.

/** Most a ring's centre is moved by one round's pushes, as a share of the ring's mean radius (0: radii only). Authored (sa24). */
export const COLLIDE_SHIFT_SHARE = 0.25;
/** Passes of [1 2 1]/4 smoothing of the radius changes over the rings' neighbours (stations and rays). Authored (sa24). */
const COLLIDE_SMOOTH = 2;
/** Most a radius may change in one collision round, as a share of its radius at the round's start. Authored (sa24). */
const COLLIDE_RAY_SHARE = 0.5;
/** A push whose angle to the ray is under this cosine is not read along the ray (it would need an unbounded change of radius); above it the radius gives way by the push over the cosine, the distance along the ray to leave a flat surface. Authored (sa24). */
const COLLIDE_COS_MIN = 0.05;
/** The most a ray's radius may reach in a collision round's volume restoring, as a multiple of its station's mean radius at the round's start (never below the radius it has). Authored (sa57), tuned against the spike test: the restoring hands what touched rays cannot take to rays nothing touches, and a ray beside near-parallel station planes has a plane limit of metres (24 cm spikes on adductor longus and magnus). 2, 3 and 4 were tried: 2 raised the overlap sums by 15-40 mm, 3 and 4 did not. */
export const COLLIDE_MEAN_CAP = 4;
/** The most the bone clearance may move a ray out in collision, as a multiple of the radius the ray began collision with (never below the radius it has). Authored (sa57), tuned against the spike test: a ray grazing a bone was pushed out a little more every round (gluteus maximus station 1: 43 mm to 172 mm). 1.5, 2 and 3 were tried: 3 leaves 94-130 mm gluteus spikes, 1.5 raised the female overlap. */
export const COLLIDE_CLEAR_GROWTH = 2;
/** Times a collision step that flips a section is made again with the stations it flipped (and their neighbours) held. Authored (sa27). */
export const COLLIDE_HOLD_TRIES = 2;
/** Share of a round's pushes a star field takes (collide.ts' DAMP for the others is 0.7; 0.9 and 1.0 gave overlap sums within the run-to-run spread of 0.7's: no better). Authored (sa24). */
export const COLLIDE_DAMP = 0.7;

/**
 * One round's pushes `t` (collide.ts' face slots: depth then direction, per node face) applied to a star field as radii and centre
 * shifts, scaled by `scale` (damping and the inversion guard's share), then the bone cleared and the volume restored to the field's goal
 * on the rays that were neither pushed nor limited. The rays are those the field began collision with (`st`, kept across the rounds):
 * the directions never change; the centres and radii a round ends with are returned for the caller to keep if it takes the round.
 */
export interface StarState { C: V3[]; D: V3[][]; r: number[][]; /** the radii the field began collision with */ r0: number[][]; free: number[][]; /** what the bones' clearance of each ray was when last measured, kept across rounds (the bones do not move) */ memo: ClearMemo; }
export function starState(f: MuscleField): StarState {
  const R = raysOf(f);
  return { C: R.C, D: R.D, r: R.r, r0: R.r.map((rs) => rs.slice()), free: R.free, memo: new ClearMemo(f.ns + 1) };
}
export function collideStar(f: MuscleField, st: StarState, t: Float64Array, ctr: Float64Array, ob: Obstacles, margin: number, scale: number, hold?: boolean[]): StarState {
  const n1 = f.ns + 1, nu = f.nu;
  const C = st.C.map((c) => [...c] as V3), r0 = st.r.map((rs) => rs.slice());
  const R: Rays = { C, C0: C.map((c) => [...c] as V3), D: st.D, r: r0, rmax: planeLimits(C, st.D, r0), free: hold ? st.free.map((row, s) => (hold[s] ? row.map(() => 0) : row)) : st.free };
  const T = R.C.map((_, s) => norm(sub(R.C[Math.min(n1 - 1, s + 1)], R.C[Math.max(0, s - 1)])));
  const slotOf = (s: number, c: number) => { const j = c <= nu - 1 ? c : ARO - c; return ((j * n1 + s) * 2 + (c > nu - 1 ? 1 : 0)) * 4; };
  const push: (V3 | null)[][] = [], pushed: boolean[][] = [];
  for (let s = 0; s < n1; s++) {
    const row: (V3 | null)[] = [], pr: boolean[] = [];
    for (let c = 0; c < ARO; c++) {
      const o = slotOf(s, c), d = t[o];
      const on = d > 0 && R.free[s][c] > 0;
      row.push(on ? [t[o + 1] * d, t[o + 2] * d, t[o + 3] * d] : null); pr.push(on);
    }
    push.push(row); pushed.push(pr);
  }
  // the centres: what is left of the mean push in the ring's plane, bounded, smoothed along the line, ramped up from the fixed ends
  const shift: V3[] = [];
  for (let s = 0; s < n1; s++) {
    let acc: V3 = [0, 0, 0], k = 0;
    for (let c = 0; c < ARO; c++) { const p = push[s][c]; if (p) { acc = add3(acc, p); k++; } }
    const fmin = Math.min(...R.free[s]);
    if ((!k && !(ctr[s * 4] > 0)) || COLLIDE_SHIFT_SHARE <= 0 || fmin <= 0) { shift.push([0, 0, 0]); continue; }
    let v = sc(acc, 1 / k);
    // a centre inside another muscle goes the way out of it
    if (ctr[s * 4] > 0) v = [ctr[s * 4 + 1] * ctr[s * 4], ctr[s * 4 + 2] * ctr[s * 4], ctr[s * 4 + 3] * ctr[s * 4]];
    v = sub(v, sc(T[s], dot(v, T[s])));
    const rm = R.r[s].reduce((a, b) => a + b, 0) / ARO, cap = COLLIDE_SHIFT_SHARE * rm, l = len(v);
    shift.push(sc(v, (l > cap ? cap / l : 1) * fmin));
  }
  for (let p = 0; p < SHIFT_PASSES; p++) {
    const w = shift.map((v) => [...v] as V3);
    for (let s = 1; s < n1 - 1; s++) for (let k = 0; k < 3; k++) w[s][k] = 0.25 * shift[s - 1][k] + 0.5 * shift[s][k] + 0.25 * shift[s + 1][k];
    for (let s = 0; s < n1; s++) shift[s] = w[s];
  }
  // a ring holding a pinned node is not moved, however much its neighbours are (smoothing would spread a shift onto it)
  for (let s = 0; s < n1; s++) { const k = Math.min(s, n1 - 1 - s) / END_RAMP; shift[s] = sc(shift[s], Math.min(1, k) * Math.min(...R.free[s])); }
  R.C = R.C0.map((c, s) => add3(c, sc(shift[s], scale)));
  bandFloor(R);
  // the radius changes: the push along the ray, less what the centre's own move already gave along it
  let dr = R.r.map((rs, s) => rs.map((_, c) => {
    const p = push[s][c];
    if (!p) return 0;
    // the part of the push along the ray is the ray's own: inwards, the radius gives way by the way along the ray out of the other muscle
    const along = dot(p, R.D[s][c]), l = len(p), own = along - dot(shift[s], R.D[s][c]);
    return (along < 0 && -along >= COLLIDE_COS_MIN * l ? own * (l / -along) : own) * scale;
  }));
  for (let pass = 0; pass < COLLIDE_SMOOTH; pass++) {
    dr = dr.map((rs, s) => rs.map((own, c) => {
      let sum = 0, w = 0;
      for (let ds = -1; ds <= 1; ds++) for (let dc = -1; dc <= 1; dc++) {
        const ss = s + ds;
        if (ss < 0 || ss >= n1) continue;
        const k = ds === 0 && dc === 0 ? 2 : 1;
        sum += dr[ss][(c + dc + ARO) % ARO] * k; w += k;
      }
      const avg = sum / w;
      return Math.abs(own) > Math.abs(avg) && own * avg >= 0 ? own : avg;
    }));
  }
  // the most a ray may reach this round: COLLIDE_MEAN_CAP times its station's mean radius in the volume restoring (bounds), COLLIDE_CLEAR_GROWTH times its collision-start radius in the bone clearance (cap)
  const stationMean = R.r.map((rs) => rs.reduce((a, b) => a + b, 0) / rs.length), cap = st.r0.map((rs) => rs.map((x) => COLLIDE_CLEAR_GROWTH * x));
  const bounds = (s: number, c: number): [number, number] => {
    let lo = Math.max(MIN_RADIUS, R.r[s][c] * (1 - COLLIDE_RAY_SHARE), R.fl ? R.fl[s][c] : 0), hi = Math.min(R.rmax[s][c], R.r[s][c] * (1 + COLLIDE_RAY_SHARE), Math.max(R.r[s][c], COLLIDE_MEAN_CAP * stationMean[s]));
    return [lo, Math.max(lo, hi)];
  };
  const r = R.r.map((rs) => rs.slice()), limited = r.map((rs) => rs.map(() => false)), contact = r.map((rs) => rs.map(() => false)), memo = st.memo;
  for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) {
    const fr = R.free[s][c];
    if (fr <= 0) continue;
    const [lo, hi] = bounds(s, c);
    r[s][c] = Math.max(lo, Math.min(hi, R.r[s][c] + dr[s][c] * fr));
    // a ray in contact (or beside one) takes no share of the volume back: thickening it would put it straight back into its neighbour
    for (let ds = -1; ds <= 1; ds++) for (let dc = -1; dc <= 1; dc++) {
      const ss = s + ds;
      if (ss >= 0 && ss < n1 && pushed[ss][(c + dc + ARO) % ARO]) contact[s][c] = true;
    }
  }
  clearRadii(R, r, ob, margin, limited, true, false, memo, cap);
  const goal = f.starGoal ?? starTarget(f);
  for (let round = 0; round < 2 * RADIAL_ROUNDS; round++) {
    putRadii(f, R, r);
    if (Math.abs(f.volume / goal - 1) < VOLUME_TOL) break;
    // first on the rays nothing touches; what they cannot give, on the rays in contact too (never on a ray the bone limits)
    const wide = round >= RADIAL_ROUNDS;
    const k = Math.max(RADIAL_RESCALE[0], Math.min(RADIAL_RESCALE[1], Math.sqrt(goal / Math.max(f.volume, 1e-12))));
    for (let s = 0; s < n1; s++) for (let c = 0; c < ARO; c++) if (!limited[s][c] && (wide || !contact[s][c]) && R.free[s][c] > 0) { const [lo, hi] = bounds(s, c); r[s][c] = Math.max(lo, Math.min(hi, r[s][c] + (r[s][c] * k - r[s][c]) * R.free[s][c])); }
    clearRadii(R, r, ob, margin, limited, true, true, memo, cap);
  }
  putRadii(f, R, r);
  snapPins(f);
  f.volume = volumeOf(f.mid, f.normal, f.half, nu, n1);
  return { C: R.C, D: st.D, r, r0: st.r0, free: st.free, memo };
}
