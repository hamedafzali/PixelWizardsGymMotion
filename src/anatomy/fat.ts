import type { V3 } from "../types.js";
import { add, cross, dist, dot, len, mix, mul, norm, sub } from "../vec.js";
import {
  ADIPOSITY_GROWTH, BACKGROUND, DEEP_PADS, DEPOT_LIST, THIN_LIST, VISCERAL,
  type Dir3, type FatPlace, type FatPoint,
} from "./reference/fat.js";
import type { Sex } from "./reference/schema.js";

// Fat as a thickness field (DESIGN.md §7.5): how much subcutaneous fat lies
// under any point of the body's surface, from the depots in reference/fat.ts.
// Pure: it takes a body's landmarks (landmarkPositions / landmarksOf) and,
// per query, a surface point and its outward normal. It knows nothing of the
// fascia: the caller says where the surface is, and gets the thickness to
// put under it.
//
// How the field is built
//   * Each depot is a smooth weight over the surface: 1 within `core` of its
//     landmark segment, falling to 0 over `reach` (smoothstep, so the first
//     derivative is continuous), times a smooth facing weight on the surface
//     normal. Depots are blended by their weights, with the background
//     thickness taking up what no depot claims, so the thickness is a
//     continuous function of position and normal: no jump at a border.
//   * Thin areas then pull the thickness down towards their cap, again by a
//     smooth weight: a depot's tail never buries a bony landmark.
//   * Everything is in the body's own scale (stature against the reference).
//   * Facing is by the body frame taken from the pelvis landmarks, so the
//     directions are right for the bind pose and for poses where the limbs
//     stay roughly as they are in it. Posed fat belongs to the deformation
//     stage (§7.3), which carries the field with the bones.

/** Vertex-to-heels distance of the reference body, metres. */
const REFERENCE_STATURE = 1.749;

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const band = (x: number, lo: number, hi: number) => smooth((x - lo) / (hi - lo));

interface Variant { a: V3; b: V3; dir?: V3; }
interface Resolved<T> { rec: T; place: FatPlace; variants: Variant[]; }

export interface FatField {
  /** Body size against the reference (1). */
  scale: number;
  lateral: V3; forward: V3; up: V3;
  depots: Resolved<(typeof DEPOT_LIST)[number]>[];
  thin: Resolved<(typeof THIN_LIST)[number]>[];
  visceral: Resolved<typeof VISCERAL>;
}

function pointOf(lm: Record<string, V3>, p: FatPoint, side: 0 | 1): V3 {
  if (typeof p !== "string") return mix(pointOf(lm, p[0], side), pointOf(lm, p[1], side), p[2]);
  const q = lm[p] ?? lm[`${p}${side ? "R" : "L"}`];
  if (!q) throw new Error(`fat: no landmark "${p}"`);
  return q;
}

function resolve<T>(rec: T, place: FatPlace, lm: Record<string, V3>, ax: { lateral: V3; forward: V3; up: V3 }): Resolved<T> {
  const variants: Variant[] = [];
  for (const side of place.sided ? ([0, 1] as const) : ([0] as const)) {
    const a = pointOf(lm, place.from, side);
    const b = place.to ? pointOf(lm, place.to, side) : a;
    let dir: V3 | undefined;
    if (place.face) {
      const [l, f, u] = place.face.dir as Dir3;
      const sgn = place.sided && side === 1 ? -1 : 1;
      dir = norm(add(add(mul(ax.lateral, l * sgn), mul(ax.forward, f)), mul(ax.up, u)));
    }
    variants.push({ a, b, dir });
  }
  return { rec, place, variants };
}

/** Resolve the depots against a body's landmarks, once per body. Needs the landmark names the depots use (all in `landmarkPositions`). */
export function fatFieldOf(lm: Record<string, V3>): FatField {
  const lateral = norm(sub(lm.asisL, lm.asisR));
  const up = norm(sub([0, 1, 0], mul(lateral, lateral[1])));
  const forward = cross(lateral, up);
  const heels = mix(lm.heelL, lm.heelR, 0.5);
  const scale = dist(lm.vertex, heels) / REFERENCE_STATURE;
  const ax = { lateral, forward, up };
  return {
    scale, lateral, forward, up,
    depots: DEPOT_LIST.map((d) => resolve(d, d.place, lm, ax)),
    thin: THIN_LIST.map((d) => resolve(d, d.place, lm, ax)),
    visceral: resolve(VISCERAL, VISCERAL.place, lm, ax),
  };
}

/** The weight (0..1) of a region at a surface point, and how far along its segment the nearest point is (0..1). Sided regions take the better side. */
function weightOf(f: FatField, r: Resolved<unknown>, p: V3, n: V3): { w: number; u: number } {
  let best = { w: 0, u: 0 };
  const core = r.place.core * f.scale, reach = r.place.reach * f.scale;
  for (const v of r.variants) {
    const ab = sub(v.b, v.a);
    const l2 = dot(ab, ab);
    const u = l2 > 1e-12 ? Math.min(1, Math.max(0, dot(sub(p, v.a), ab) / l2)) : 0;
    const d = dist(p, add(v.a, mul(ab, u)));
    let w = 1 - band(d, core, core + reach);
    if (w > 0 && v.dir && r.place.face) w *= band(dot(n, v.dir), r.place.face.lo, r.place.face.hi);
    if (w > best.w) best = { w, u };
  }
  return best;
}

export interface FatOptions {
  /** Regional distribution on top of adiposity (§8.1 `fatPattern`): extra SD per depot id. */
  fatPattern?: Readonly<Record<string, number>>;
}

export interface FatDetail {
  /** Subcutaneous fat thickness, metres. */
  thickness: number;
  /** The depots with weight at this point, by id. */
  weights: Record<string, number>;
  /** Weight of the background (no depot) and the strongest thin-area cap pulling down. */
  background: number;
  cap: number;
}

/** Subcutaneous fat thickness (metres) under a surface point `p` with outward normal `n`, for a sex and adiposity (SD of subcutaneous fat; 0 the young-adult reference). */
export function fatThickness(f: FatField, sex: Sex, adiposity: number, p: V3, n: V3, o: FatOptions = {}): number {
  return fatDetail(f, sex, adiposity, p, n, o).thickness;
}

export function fatDetail(f: FatField, sex: Sex, adiposity: number, p: V3, n: V3, o: FatOptions = {}): FatDetail {
  const g = ADIPOSITY_GROWTH[sex].v;
  const pat = o.fatPattern ?? {};
  let sum = 0, tsum = 0, wmax = 0;
  const weights: Record<string, number> = {};
  for (const d of f.depots) {
    const { w, u } = weightOf(f, d, p, n);
    if (w <= 0) continue;
    const rec = d.rec;
    const taper = rec.place.taper ? rec.place.taper[0] + (rec.place.taper[1] - rec.place.taper[0]) * u : 1;
    const t = rec.thickness[sex].v * Math.exp(g * rec.growth.relative * (adiposity + (pat[rec.id] ?? 0))) * taper;
    sum += w; tsum += w * t; wmax = Math.max(wmax, w);
    weights[rec.id] = w;
  }
  const bg = 1 - wmax;
  const tbg = BACKGROUND.thickness[sex].v * Math.exp(g * BACKGROUND.growth.relative * adiposity);
  let t = (tsum + bg * tbg) / (sum + bg);
  let cap = 0;
  for (const c of f.thin) {
    const { w } = weightOf(f, c, p, n);
    if (w <= 0) continue;
    const limit = c.rec.cap[sex].v * Math.exp(c.rec.growth.perSD * adiposity);
    t -= w * Math.max(0, t - limit);
    cap = Math.max(cap, w);
  }
  return { thickness: Math.max(0, t), weights, background: bg, cap };
}

/** Visceral fat volume, m³: a volume behind the abdominal wall. */
export function visceralVolume(sex: Sex, adiposity: number, o: FatOptions = {}): number {
  return VISCERAL.volume[sex].v * Math.exp(VISCERAL.growth[sex].v * (adiposity + (o.fatPattern?.visceral ?? 0)));
}

/**
 * How far visceral fat pushes the abdominal wall out at a surface point, as a
 * displacement along its normal (metres), against the reference body (which
 * already holds the reference volume). The extra volume spreads over the wall
 * area, and goes mostly to depth: a wall facing forwards moves, a side wall
 * moves much less (§7.5).
 */
export function visceralPush(f: FatField, sex: Sex, adiposity: number, p: V3, n: V3, o: FatOptions = {}): V3 {
  const extra = visceralVolume(sex, adiposity, o) - visceralVolume(sex, 0);
  const { w } = weightOf(f, f.visceral, p, n);
  if (w <= 0) return [0, 0, 0];
  const nf = dot(n, f.forward), nl = dot(n, f.lateral);
  const d = VISCERAL.depthShare.v;
  const amount = (2 * (extra / (VISCERAL.wallArea.v * f.scale * f.scale)) * w * (d * nf * nf + (1 - d) * nl * nl));
  return mul(n, amount);
}

export interface PadPlacement {
  id: string;
  /** 0 the figure's left, 1 the right. */
  side: 0 | 1;
  centre: V3;
  /** Semi-axes along the body's lateral, forward and up axes, metres. */
  radii: V3;
  /** Ellipsoid volume, m³. */
  volume: number;
}

/** The anatomical fat pads as ellipsoids on this body, at this sex and adiposity. */
export function padsOf(f: FatField, lm: Record<string, V3>, sex: Sex, adiposity: number): PadPlacement[] {
  const out: PadPlacement[] = [];
  for (const rec of DEEP_PADS)
    for (const side of rec.sided ? ([0, 1] as const) : ([0] as const)) {
      const sgn = rec.sided && side === 1 ? -1 : 1;
      const [ol, of, ou] = rec.offset;
      const c = add(pointOf(lm, rec.centre, side), mul(add(add(mul(f.lateral, ol * sgn), mul(f.forward, of)), mul(f.up, ou)), f.scale));
      const k = f.scale * (sex === "female" ? rec.femaleScale : 1) * Math.exp(rec.growth * adiposity);
      const radii: V3 = [rec.radii[0] * k, rec.radii[1] * k, rec.radii[2] * k];
      out.push({ id: rec.id, side, centre: c, radii, volume: (4 / 3) * Math.PI * radii[0] * radii[1] * radii[2] });
    }
  return out;
}

/** Subcutaneous fat volume (m³) over a surface given as vertices, normals and triangles: the sum of thickness x area over its vertices. */
export function subcutaneousVolume(f: FatField, sex: Sex, adiposity: number, position: ArrayLike<number>, normal: ArrayLike<number>, index: ArrayLike<number>, o: FatOptions = {}): number {
  const nv = position.length / 3;
  const area = new Float64Array(nv);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const pa: V3 = [position[3 * a], position[3 * a + 1], position[3 * a + 2]];
    const pb: V3 = [position[3 * b], position[3 * b + 1], position[3 * b + 2]];
    const pc: V3 = [position[3 * c], position[3 * c + 1], position[3 * c + 2]];
    const tri = len(cross(sub(pb, pa), sub(pc, pa))) / 2;
    area[a] += tri / 3; area[b] += tri / 3; area[c] += tri / 3;
  }
  let vol = 0;
  for (let v = 0; v < nv; v++) {
    const p: V3 = [position[3 * v], position[3 * v + 1], position[3 * v + 2]];
    const n: V3 = [normal[3 * v], normal[3 * v + 1], normal[3 * v + 2]];
    vol += area[v] * fatThickness(f, sex, adiposity, p, n, o);
  }
  return vol;
}
