import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { landmarkPositions } from "../reference/landmarks.js";
import { quadNeighbours, quadNormals, type Template } from "../template.js";
import { align, smoothWeightsAt, bonesOf, distanceWeights, fieldWeights, restrictWeights, mixWeights, type BoneWeights, type FitBone, type WeightSource } from "./align.js";
import { Guard, REGION_LIST, STRETCH_LIMITS, type Distortion, type Region } from "./safeguards.js";
import type { TargetSurface } from "./target.js";
import { applyAffine, ridgeAffine, thinPlate } from "./warp.js";

// Template fitting, DESIGN.md §6.2 steps 1 and 2, with the §6.4 safeguards
// built into the solver, and an optional few rounds of step 3's projection
// (point-to-plane, Laplacian detail) that run only while the safeguards hold.
// This is the Wave 1 spike: the full step 3 (coarse-to-fine, girths,
// symmetry, tangential relaxation, contact separation) is Wave 2.
//
// Every step is line-searched against the safeguards: a step that would invert
// a face, push a region over its stretch limit or add a self-intersection is
// halved until it doesn't, and if nothing is acceptable the previous state is
// kept (fail closed). The positions returned are always a state that passed.

/** What of hm08-map.json the fit reads. */
export interface FitMap {
  landmarks: Record<string, number>;
  masks: Record<string, number[]>;
  contacts: Record<string, { a: number[]; b: number[] }>;
}

export interface FitOptions {
  /** Bone weights; the placeholder distance weights unless given (the shared field, §6.3, implements WeightSource). */
  weights?: WeightSource;
  /** Run step 3's projection rounds after the landmark warp (default true). Off: steps 1 and 2 only. */
  projection?: boolean;
  /** Laplacian-detail weight per level, coarse to fine. Tuned on the three test bodies, see REPORT. */
  levels?: number[];
  /** The shared weight field (weightFieldOf(sk)): when given, it replaces the placeholder weights, sampled where the placeholder alignment puts the vertices. */
  weightField?: Parameters<typeof fieldWeights>[0];
  /** Landmark warp: "regional" (default: ridge affine per bone group), "global" (the Wave 1 thin-plate) or "both" (regional, then a thin-plate on the rest). */
  warp?: "regional" | "global" | "both";
  /** Ridge of the regional warp (default RIDGE). */
  ridge?: number;
  /** Run the landmark pin stage (default true). */
  pins?: boolean;
  /** Fraction of the field in the weights, the rest the placeholder distance weights (TUNED, see REPORT). */
  fieldMix?: number;
  /** Probe passes of the field (default FIELD_PASSES). */
  fieldPasses?: number;
  /** Projection iterations per level. */
  iterations?: number;
  ws?: number;
  wp?: number;
  wlSoft?: number;
  stepCap?: number;
  /** Thin-plate regularisation, metres. */
  lambda?: number;
  /** Landmark targets by name, world space; default the body's surface landmarks (landmarkPositions). */
  landmarks?: Record<string, V3>;
  /** Scale across bones too, from the axial scale (default: along only, as DESIGN §6.2 says). */
  crossScale?: (axial: number) => number;
}

/** Placeholder defaults. TUNED on the reference, male and female test bodies against the stand-in target (see REPORT.md); they are not sourced. */
/** A ridge so stiff that the affine fit is a translation. */
const RIGID = 1e6;
/** Rounds of smoothing the step's own movement round the faults in advance(), before any of it is rolled back (TUNED). */
const RELAX = 12;
/** Rings the smoothed patch reaches past a fault, and averaging passes a round (TUNED). */
const RELAX_RINGS = 3, RELAX_PASSES = 6;
/** Then rounds of taking less of the step round the faults: how much less a round, and over how many rings it fades (TUNED). */
const EASE = 48, EASE_STEP = 0.12, EASE_RINGS = 16;
/** Weight repair after alignment: at most this many passes, smoothing the offending vertices and REPAIR_RING rings around them for REPAIR_ROUNDS rounds each (all TUNED). */
/** Quads over their stretch limit that a stage may leave (TUNED: the throat's neck/head blend keeps a few face and crotch quads just over their limits; 12 is about 0.1% of the 13,378 quads); they are counted in the report, never hidden. */
const OVER_TOLERANCE = 12;
/** Landmarks whose target lies farther than this from the target surface disagree with it: they are left out of the warp and the pins and reported (the brief: report rather than force; the 20 mm is the brief's). */
const DISAGREE_MM = 20;
const DISAGREE_SEARCH = 0.2;
/** Ridge of the per-group affine warp, as a share of the group's mean squared landmark spread (TUNED on the three bodies against the stage's own stretch and residuals; see REPORT). */
const RIDGE = 0.1;
/** Stretch repair: at most this many rounds, each moving the offending quads and two rings of neighbours this fraction of the way to their neighbours' mean (TUNED). */
const REPAIR_STAGE_ROUNDS = 6, REPAIR_STEP = 0.5;
/** Pin stage: at most PIN_STAGES guarded stages (while they still bring the mean residual 0.2 mm closer), each PIN_APPROACH capped solves (cap PIN_CAP metres) then an exact one (TUNED). */
const PIN_STAGES = 4, PIN_APPROACH = 1, PIN_CAP = 0.02;
/** The per-stage distance to the target is measured on every STAGE_STRIDE-th vertex (cost); the final report uses all of them. */
const STAGE_STRIDE = 4;
/** Passes of probing the weight field at the previous alignment's positions (TUNED: 2 so the probe is already close to the body's surface). */
const FIELD_PASSES = 1;
/** A stage may leave the worst stretch ratio this factor above where the stage started, never compounding (curWorst only falls): a rolled-back vertex lands on the previous state to float noise, so a strict test rejects a step that changes nothing (TUNED, 0.1%; not a loosening of STRETCH_LIMITS: ratios above 1 still may not rise beyond the starting value). */
const WORST_SLACK = 1.001;
/** Share of the field in the weights (TUNED on the reference, male and female bodies: 0.25 is the value at which all three keep zero faces over limit with the field; see REPORT). */
const FIELD_MIX = 0.25;
/** Regions whose landmarks the warp leaves to the alignment and the final pin: they carry the tight stretch limits and the stand-in target has no detail there (authored). Region ids index REGION_LIST. */
const WARP_SKIP = new Set([0, 1]);
/** The worst stretch (against its limit) the alignment stage may leave, as a ratio (TUNED: the throat's neck/head blend); later stages may not exceed what they start from. */
const ALIGN_CEILING = 1.25;
const WEIGHT_REPAIRS = 8, REPAIR_RING = 2, REPAIR_ROUNDS = 4;
/** Each projection iteration moves a target at most stepCap (m) from where the vertex is (TUNED): the solves stay local and the safeguards' line search has something small to accept. */
export const FIT_DEFAULTS = { levels: [4, 1, 0.25], iterations: 2, stepCap: 0.012, lambda: 0.1, band: 0.08, ws: 1, wp: 0.02, wlSoft: 30 };

/** How firmly each region is held where the alignment and warp put it during projection (a multiplier on the proximal weight; AUTHORED): the tight-limit regions carry fine detail the stand-in target cannot guide, and moving them from their neighbours creates eyelid, lip and finger crossings. */
const HOLD: Record<Region, number> = { face: 1000, hand: 1000, foot: 1000, genital: 1000, head: 1000, neck: 1, trunk: 1, arm: 1, leg: 1 };

/** Data weight per region (the design's a_i): high where the anatomy defines the surface, low where the template's own detail is kept. AUTHORED. */
const DATA_WEIGHT: Record<Region, number> = { face: 0, hand: 0, foot: 0, genital: 0, head: 0, neck: 1, trunk: 1, arm: 1, leg: 1 };

/** Rings of vertices over which a held region's hold fades into the skin beside it (AUTHORED): a hard edge leaves a step at the wrist, the ankle and the jaw. The scalp's is short, so the neck takes its width from the muscles. */
const FEATHER = 9, FEATHER_HEAD = 4;
/** Per vertex, how far it is from being held: 0 in the held regions, 1 from FEATHER rings away, smooth between. */
function freedom(regionOf: Uint8Array, nbr: number[][]): Float64Array {
  const held = (head: boolean) => { const out: number[] = []; regionOf.forEach((r, v) => { const n = REGION_LIST[r]; if (DATA_WEIGHT[n] === 0 && (n === "head") === head) out.push(v); }); return out; };
  const a = nearRings(held(false), nbr, FEATHER), b = nearRings(held(true), nbr, FEATHER_HEAD);
  return Float64Array.from(a, (x, v) => 1 - Math.max(x, b[v]));
}

/** The same on the plain skin of the trunk and limbs (TUNED by eye, about 2 cm): the template is one average body, whose chest and waist would show through on every other. */
const FINE = 6;
/** And how much of its detail finer than that stays there. */
const PLAIN_DETAIL = 0.5;
/** Features that keep the template's form up to BROAD, and how many rings around them. */
const FEATURE_RINGS: Record<string, number> = { omphalion: 5 };
/** Rings about the cleft between the buttocks and thighs that keep it too. */
const CLEFT_RINGS = 5;
/** Per vertex, 1 where the template's own form is a feature to keep, 0 on plain skin. */
function featured(map: FitMap, free: Float64Array, nbr: number[][]): Float64Array {
  const near = Object.entries(FEATURE_RINGS).map(([k, n]) => nearRings(map.landmarks[k] === undefined ? [] : [map.landmarks[k]], nbr, n));
  if (map.contacts.crotch) near.push(nearRings([...map.contacts.crotch.a, ...map.contacts.crotch.b], nbr, CLEFT_RINGS));
  return Float64Array.from(free, (f, v) => 1 - f * (1 - Math.max(0, ...near.map((x) => x[v]))));
}

/** 1 at the seed vertices, falling smoothly to 0 at `n` rings from them. */
function nearRings(seeds: number[], nbr: number[][], n: number): Float64Array {
  const out = new Float64Array(nbr.length), seen = new Uint8Array(nbr.length);
  let front = seeds;
  for (const v of front) seen[v] = 1;
  for (let k = 0; k < n && front.length; k++) {
    const t = 1 - k / n, next: number[] = [];
    for (const v of front) { out[v] = t * t * (3 - 2 * t); for (const u of nbr[v]) if (!seen[u]) { seen[u] = 1; next.push(u); } }
    front = next;
  }
  return out;
}

/** Averaging passes that part the template's broad form from its detail (TUNED: about 6 cm; what is broader comes from the layers beneath). */
const BROAD = 40;
/** A field over the vertices (three values each) averaged over its neighbours `n` times. */
function broad(f: Float64Array, nbr: number[][], n: number): Float64Array {
  let a = Float64Array.from(f), b = new Float64Array(f.length);
  for (let k = 0; k < n; k++) {
    for (let v = 0; v < nbr.length; v++) for (let c = 0; c < 3; c++) { let m = 0; for (const u of nbr[v]) m += a[3 * u + c]; b[3 * v + c] = 0.5 * a[3 * v + c] + (0.5 * m) / nbr[v].length; }
    [a, b] = [b, a];
  }
  return a;
}

const capped = (p: V3, t: V3, cap: number): V3 => {
  const d = Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]);
  const k = d > cap ? cap / d : 1;
  return [p[0] + (t[0] - p[0]) * k, p[1] + (t[1] - p[1]) * k, p[2] + (t[2] - p[2]) * k];
};

export interface Summary { mean: number; p95: number; max: number; signedMean: number; n: number }

export interface StageReport {
  stage: string;
  /** Fraction of the proposed step taken (1 = all); 0 = rejected, previous state kept. */
  taken: number;
  accepted: boolean;
  inverted: number;
  minDet: number;
  overLimit: number;
  newCrossings: number;
  /** Distance of the template to the target, millimetres, all vertices. */
  toTarget: Summary;
  note?: string;
}

export interface FeatureCheck { name: string; holdsOnTemplate: boolean; holdsAfterFit: boolean; detail: string }

export interface FitReport {
  vertices: number;
  quads: number;
  topologyIdentical: boolean;
  /** FNV-1a of the index buffer's bytes, before and after. */
  topologyHash: [string, string];
  failedClosed: boolean;
  failures: string[];
  stages: StageReport[];
  bones: { name: string; scale: number; rotationDeg: number }[];
  /** Final inverted faces and the smallest tangent-frame determinant. */
  inverted: number;
  minDet: number;
  stretch: Record<Region, { over: number; quads: number; maxArea: number; maxAniso: number; limitArea: number; limitAniso: number; authoredLimit: boolean }>;
  intersections: { templateOwn: number; total: number; added: number; byRegion: Partial<Record<Region, number>>; byContact: Record<string, number> };
  contactGaps: Record<string, { templateMm: number; fittedMm: number }>;
  /** Per landmark: where the fit leaves it against the body's position, the target's distance to the surface at the body's position (negative inside), and whether the pin stage forced it (false: target and body landmark disagree by more than DISAGREE_MM, reported only). */
  landmarks: { name: string; residualMm: number; toSurfaceMm: number; forced: boolean }[];
  /** pinned*: the landmarks the pin stage was asked to reach; withinMm: how many of those sit within 1 mm. */
  landmarkSummary: { n: number; maxMm: number; meanMm: number; pinnedN: number; pinnedMaxMm: number; pinnedMeanMm: number; pinnedWithin1mm: number };
  features: FeatureCheck[];
  toTarget: Record<Region | "all", Summary>;
  /** Faces flagged over a limit or inverted at the end (the heat map's source), per quad. */
  flag: Uint8Array;
  regionOf: Uint8Array;
  cpuMs: { align: number; warp: number; project: number; checks: number; total: number };
}

export interface FitResult { positions: Float32Array; report: FitReport }

const fnv = (a: Uint16Array) => {
  let h = 0x811c9dc5;
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
};
// CPU time (not wall-clock) where the runtime has it (node's process.cpuUsage); elsewhere performance.now.
type Usage = { user: number; system: number };
const proc = (globalThis as { process?: { cpuUsage(p?: Usage): Usage } }).process;
const clock = (): Usage => (proc ? proc.cpuUsage() : { user: performance.now() * 1000, system: 0 });
const cpu = (t0: Usage) => { const u = proc ? proc.cpuUsage(t0) : clock(); return proc ? (u.user + u.system) / 1000 : (u.user - t0.user) / 1000; };

/** Regions: dominant bone group by weight, then the masks (genital over face over hand over foot). */
export function regionsOf(t: Template, map: FitMap, bones: readonly FitBone[], w: BoneWeights): Uint8Array {
  const group = (name: string): Region => (name === "torso" ? "trunk" : name === "neck" ? "neck" : name === "head" ? "head" : /^(upper|fore)/.test(name) ? "arm" : "leg");
  const out = new Uint8Array(t.header.vertices);
  for (let v = 0; v < out.length; v++) {
    const acc: Partial<Record<Region, number>> = {};
    for (let s = 0; s < w.k; s++) { const g = group(bones[w.index[v * w.k + s]].name); acc[g] = (acc[g] ?? 0) + w.weight[v * w.k + s]; }
    out[v] = REGION_LIST.indexOf((Object.entries(acc).sort((a, b) => b[1]! - a[1]!)[0][0] as Region));
  }
  const paint = (names: string[], r: Region) => { for (const n of names) for (const v of map.masks[n] ?? []) out[v] = REGION_LIST.indexOf(r); };
  paint(["footL", "footR"], "foot"); paint(["handL", "handR"], "hand"); paint(["face"], "face"); paint(["genital"], "genital");
  return out;
}

function summary(d: number[], signed: number[]): Summary {
  if (!d.length) return { mean: 0, p95: 0, max: 0, signedMean: 0, n: 0 };
  const s = [...d].sort((a, b) => a - b);
  return { mean: d.reduce((a, v) => a + v, 0) / d.length, p95: s[Math.min(s.length - 1, Math.floor(0.95 * s.length))], max: s[s.length - 1], signedMean: signed.reduce((a, v) => a + v, 0) / signed.length, n: d.length };
}

/**
 * Fit the template to a body: skeletal alignment, landmark warp, and (unless
 * switched off) a few safeguarded projection rounds toward `target`. Returns
 * positions in the template's vertex order and a report of every safeguard.
 */
export function fitTemplate(template: Template, map: FitMap, sk: Skeleton, target: TargetSurface, opts: FitOptions = {}): FitResult {
  const t0 = clock();
  const cfg = { ...FIT_DEFAULTS, ws: opts.ws ?? FIT_DEFAULTS.ws, wp: opts.wp ?? FIT_DEFAULTS.wp, wlSoft: opts.wlSoft ?? FIT_DEFAULTS.wlSoft, stepCap: opts.stepCap ?? FIT_DEFAULTS.stepCap, levels: opts.levels ?? FIT_DEFAULTS.levels, iterations: opts.iterations ?? FIT_DEFAULTS.iterations, lambda: opts.lambda ?? FIT_DEFAULTS.lambda };
  const nv = template.header.vertices, nq = template.header.quads;
  const hashBefore = fnv(template.quads);
  const quadsCopy = Uint16Array.from(template.quads);
  const failures: string[] = [];
  const cpuMs = { align: 0, warp: 0, project: 0, checks: 0, total: 0 };

  // ── Bones, weights, regions, guard ──
  let tc = clock();
  const bones = bonesOf(template, sk, map.landmarks);
  let weights = (opts.weights ?? distanceWeights)(template, bones);
  if (opts.weightField) {
    // The field is in body space: probe it where the placeholder alignment puts each vertex, twice (second pass probes where the field's own alignment puts them).
    const id = (n: string) => bones.findIndex((b) => b.name === n);
    // Regions that ride their limb: a hand follows its forearm, a foot its foot bone and shin (the field is a smooth volume and would hand a fingertip held beside the thigh to the thigh). AUTHORED.
    const rules = (["L", "R"] as const).flatMap((S) => { const s = S === "L" ? "l" : "r"; return [{ vertices: map.masks[`hand${S}`] ?? [], allowed: [id(`fore${s}`)] }, { vertices: map.masks[`foot${S}`] ?? [], allowed: [id(`foot${s}`), id(`shin${s}`)] }]; });
    const w0 = weights, mix = opts.fieldMix ?? FIELD_MIX;
    for (let pass = 0; pass < (opts.fieldPasses ?? FIELD_PASSES); pass++) weights = restrictWeights(mixWeights(w0, fieldWeights(opts.weightField, align(template, bones, weights, { cross: opts.crossScale }).positions)(template, bones), mix), rules);
  }
  const regionOf = regionsOf(template, map, bones, weights);
  const guard = new Guard(template.positions, template.quads, regionOf);
  cpuMs.checks += cpu(tc);

  const f32 = (x: ArrayLike<number>) => Float32Array.from(x as ArrayLike<number>);
  const stages: StageReport[] = [];
  const toTarget = (x: Float32Array, band = Infinity, stride = 1) => {
    const d: number[] = [], sg: number[] = [], by = new Map<number, number[]>();
    const sgBy = new Map<number, number[]>();
    for (let v = 0; v < nv; v += stride) {
      const h = target.closest([x[3 * v], x[3 * v + 1], x[3 * v + 2]], band);
      if (!h) continue;
      d.push(Math.abs(h.signed) * 1000); sg.push(h.signed * 1000);
      const r = regionOf[v];
      (by.get(r) ?? by.set(r, []).get(r)!).push(Math.abs(h.signed) * 1000);
      (sgBy.get(r) ?? sgBy.set(r, []).get(r)!).push(h.signed * 1000);
    }
    return { all: summary(d, sg), by, sgBy };
  };
  // The safeguard results of the last accepted state: a stage's record reuses what accept() already computed instead of running the checks again.
  let last: { dis: Distortion; ix: ReturnType<Guard["intersections"]> } | null = null;
  let lastTT: Summary | null = null;
  const record = (stage: string, x: Float32Array, taken: number, accepted: boolean, note?: string, stats?: { dis: Distortion; ix: ReturnType<Guard["intersections"]> }) => {
    tc = clock();
    last = stats ?? last ?? { dis: guard.distortion(x), ix: guard.intersections(x) };
    // The distance to the target is evaluated for the stages that move the surface by more than a step's worth (not for the repair and pin rounds); the others carry the previous value.
    const fresh = !/^(3b|4) /.test(stage) || !lastTT;
    const tt = fresh ? (lastTT = toTarget(x, Infinity, STAGE_STRIDE).all) : lastTT!;
    cpuMs.checks += cpu(tc);
    stages.push({ stage, taken, accepted, inverted: last.dis.inverted, minDet: last.dis.minDet, overLimit: last.dis.overTotal, newCrossings: last.ix.added, toTarget: tt, note });
  };

  // ── The state that is always valid: the template, scaled to the body's stature and set on its pelvis ──
  const Lm = opts.landmarks ?? landmarkPositions(sk, sk.body);
  const jt = template.header.joints;
  const tStature = Math.max(...Array.from({ length: nv }, (_, i) => template.positions[3 * i + 1]));
  const scale = (Lm.vertexSkin?.[1] ?? sk.head[1]) / tStature;
  const base = new Float32Array(3 * nv);
  for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) base[3 * v + c] = (template.positions[3 * v + c] - jt.pelvis[c]) * scale + sk.pelvis[c];
  let cur: Float32Array = base;
  let curOver = guard.distortion(cur).overTotal;
  let curWorst = guard.distortion(cur).worstRatio;
  let curAdded = guard.intersections(cur).added;
  if (guard.distortion(cur).inverted || curOver || curAdded) failures.push(`uniform start has inverted=${guard.distortion(cur).inverted} over=${curOver} added=${curAdded}`);
  record("0 similarity to stature (the fail-closed floor)", cur, 1, true);

  const nbrAll = quadNeighbours(nv, template.quads);
  const triVerts = (tri: number) => { const q = tri >> 1; const Q = template.quads; return tri & 1 ? [Q[4 * q], Q[4 * q + 2], Q[4 * q + 3]] : [Q[4 * q], Q[4 * q + 1], Q[4 * q + 2]]; };
  /**
   * Move from the current state toward `cand` as far as the safeguards allow: the whole step; else the step eased
   * round its faults (its movement averaged there, RELAX rounds); else less of it there (EASE rounds); else the whole
   * step halved (global line search). If nothing passes the state is kept.
   */
  const advance = (stage: string, cand: Float32Array, note?: string, ceiling = 1, strict = false): boolean => {
    const mix = (tv: Float32Array): Float32Array => {
      const x = new Float32Array(3 * nv);
      for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) x[3 * v + c] = cur[3 * v + c] + tv[v] * (cand[3 * v + c] - cur[3 * v + c]);
      return x;
    };
    let crossed: [number, number][] | null = null;
    const accept = (x: Float32Array, d: ReturnType<Guard["distortion"]>, tTaken: number): boolean => {
      crossed = null;
      tc = clock();
      let ok = d.inverted === 0 && d.overTotal <= (strict ? curOver : Math.max(curOver, OVER_TOLERANCE)) && d.worstRatio <= Math.max(curWorst * WORST_SLACK, ceiling);
      let added = 0, ixr: ReturnType<Guard["intersections"]> | null = null;
      if (ok) { ixr = guard.intersections(x); added = ixr.added; ok = added <= curAdded; if (!ok) crossed = ixr.pairs; }
      cpuMs.checks += cpu(tc);
      if (ok) { cur = x; curOver = d.overTotal; curWorst = d.worstRatio <= curWorst * WORST_SLACK ? Math.min(curWorst, d.worstRatio) : d.worstRatio; curAdded = added; record(stage, cur, tTaken, true, note, { dis: d, ix: ixr! }); }
      return ok;
    };
    // First, ease the step: where it folds, over-stretches or crosses, the movement (not the shape) is averaged with its neighbours', which spreads the fault out instead of tearing it off from the vertices round it.
    const asked = cand;
    const move = new Float32Array(3 * nv);
    for (let i = 0; i < 3 * nv; i++) move[i] = asked[i] - cur[i];
    for (let round = 0; round < RELAX; round++) {
      tc = clock();
      const x = new Float32Array(3 * nv);
      for (let i = 0; i < 3 * nv; i++) x[i] = cur[i] + move[i];
      const d = guard.distortion(x);
      cpuMs.checks += cpu(tc);
      if (accept(x, d, 1)) return true;
      let patch = new Set<number>();
      for (let q = 0; q < d.flag.length; q++) if (d.flag[q]) for (let c = 0; c < 4; c++) patch.add(template.quads[4 * q + c]);
      for (const pair of (crossed ?? []) as [number, number][]) for (const tri of pair) for (const v of triVerts(tri)) patch.add(v);
      if (!patch.size) break;
      for (let r = 0; r < RELAX_RINGS; r++) { const wider = new Set(patch); for (const v of patch) for (const u of nbrAll[v]) wider.add(u); patch = wider; }
      const ids = [...patch], next = new Float32Array(3 * ids.length);
      for (let k = 0; k < RELAX_PASSES; k++) {
        ids.forEach((v, i) => { for (let c = 0; c < 3; c++) { let m = 0; for (const u of nbrAll[v]) m += move[3 * u + c]; next[3 * i + c] = 0.5 * move[3 * v + c] + 0.5 * m / nbrAll[v].length; } });
        ids.forEach((v, i) => { for (let c = 0; c < 3; c++) move[3 * v + c] = next[3 * i + c]; });
      }
    }
    // Then, where that is not enough, take less of the eased step round each fault, fading out over a wide patch so its edge does not fold.
    const share = new Float32Array(nv).fill(1);
    for (let round = 0; round < EASE; round++) {
      tc = clock();
      const x = new Float32Array(3 * nv);
      for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) x[3 * v + c] = cur[3 * v + c] + share[v] * move[3 * v + c];
      const d = guard.distortion(x);
      cpuMs.checks += cpu(tc);
      if (accept(x, d, share.reduce((a, b) => a + b, 0) / nv)) return true;
      const seeds = new Set<number>();
      for (let q = 0; q < d.flag.length; q++) if (d.flag[q]) for (let c = 0; c < 4; c++) seeds.add(template.quads[4 * q + c]);
      for (const pair of (crossed ?? []) as [number, number][]) for (const tri of pair) for (const v of triVerts(tri)) seeds.add(v);
      if (!seeds.size) break;
      const near = nearRings([...seeds], nbrAll, EASE_RINGS);
      for (let v = 0; v < nv; v++) share[v] *= 1 - EASE_STEP * (1 + round / 12) * near[v];
    }
    for (let t = 0.5, k = 0; k < 6; t /= 2, k++) {
      tc = clock();
      const x = mix(new Float32Array(nv).fill(t));
      const d = guard.distortion(x);
      cpuMs.checks += cpu(tc);
      if (accept(x, d, t)) return true;
    }
    record(stage + " (rejected: no fraction of the step passes)", cur, 0, false, note);
    failures.push(`${stage}: rejected, previous state kept`);
    return false;
  };

  // ── Step 1: skeletal alignment ──
  tc = clock();
  const al = align(template, bones, weights, { cross: opts.crossScale });
  cpuMs.align = cpu(tc);
  // The weights are repaired where the aligned skin breaks a safeguard: the offending quads' vertices (and their rings) get their weights smoothed further, and the alignment is redone.
  let alCand = f32(al.positions), wts = weights, repairs = 0;
  let bestCand = alCand, bestOver = Infinity, bestRepairs = 0;
  for (; repairs < WEIGHT_REPAIRS; repairs++) {
    const d = guard.distortion(alCand);
    if (d.inverted === 0 && d.overTotal < bestOver && d.worstRatio <= ALIGN_CEILING) { bestOver = d.overTotal; bestCand = alCand; bestRepairs = repairs; }
    if (d.inverted === 0 && d.overTotal <= OVER_TOLERANCE) break;
    const mask = new Uint8Array(nv);
    for (let q = 0; q < d.flag.length; q++) if (d.flag[q]) for (let c = 0; c < 4; c++) mask[template.quads[4 * q + c]] = 1;
    wts = smoothWeightsAt(wts, nbrAll, mask, REPAIR_RING, REPAIR_ROUNDS);
    alCand = f32(align(template, bones, wts, { cross: opts.crossScale }).positions);
  }
  alCand = bestCand; repairs = bestRepairs;
  advance("1 skeletal alignment (DQS)" + (repairs ? ` (weights repaired ${repairs}x)` : ""), alCand, undefined, ALIGN_CEILING);
  // The landmarks the template and the body have in common, and where the body wants them.
  const lm = Object.keys(map.landmarks).filter((n) => Lm[n]);
  const lmVertex = lm.map((n) => map.landmarks[n]);
  const lmTarget = lm.map((n) => Lm[n]);
  const P = (x: Float32Array, v: number): V3 => [x[3 * v], x[3 * v + 1], x[3 * v + 2]];

  // Landmarks the body and the target agree on: where the landmark's target lies more than DISAGREE_MM from the target surface (or no surface within DISAGREE_SEARCH), the two disagree and the landmark is reported, not forced.
  const disagree = lm.map((_, i) => { const h = target.closest(lmTarget[i], DISAGREE_SEARCH); return !h || Math.abs(h.signed) * 1000 > DISAGREE_MM; });
  const use = lm.map((_, i) => i).filter((i) => !disagree[i]);
  const dominant = (v: number): number => { let b = 0, bw = -1; for (let s = 0; s < wts.k; s++) if (wts.weight[v * wts.k + s] > bw) { bw = wts.weight[v * wts.k + s]; b = wts.index[v * wts.k + s]; } return b; };

  // ── Step 2: landmark warp, per region ──
  tc = clock();
  const warpMode = opts.warp ?? "regional";
  const tw = tc;
  if (warpMode !== "global") {
    // One ridge-regularised affine displacement per bone group from that group's usable landmarks, blended over the skin by the bone weights.
    const byBone = new Map<number, number[]>();
    for (const i of use) { const b = dominant(lmVertex[i]); (byBone.get(b) ?? byBone.set(b, []).get(b)!).push(i); }
    const fits = new Map<number, ReturnType<typeof ridgeAffine>>();
    for (const [b, ids] of byBone) {
      const pts = ids.map((i) => P(cur, lmVertex[i]));
      fits.set(b, ridgeAffine(pts, ids.map((i, k) => [lmTarget[i][0] - pts[k][0], lmTarget[i][1] - pts[k][1], lmTarget[i][2] - pts[k][2]] as V3), bones[b].name === "head" ? RIGID : opts.ridge ?? RIDGE)); // the head keeps the template's face: moved as one
    }
    const cand = new Float32Array(3 * nv);
    for (let v = 0; v < nv; v++) {
      const p = P(cur, v);
      const d: V3 = [0, 0, 0];
      for (let s = 0; s < wts.k; s++) {
        const f = fits.get(wts.index[v * wts.k + s]), w = wts.weight[v * wts.k + s];
        if (!f || w <= 0) continue;
        const a = applyAffine(f, p);
        d[0] += w * a[0]; d[1] += w * a[1]; d[2] += w * a[2];
      }
      for (let c = 0; c < 3; c++) cand[3 * v + c] = p[c] + d[c];
    }
    cpuMs.warp += cpu(tw);
    advance("2a regional warp (ridge affine per bone group)", cand);
  }
  const tw2 = clock();
  if (warpMode !== "regional") {
    // Control points: the usable landmarks with their residuals; and zero-displacement anchors on the hands, feet and face (every 40th mask vertex) so the warp doesn't drag them.
    const centres: V3[] = [], disp: V3[] = [];
    for (const i of use) { if (warpMode === "global" && WARP_SKIP.has(regionOf[lmVertex[i]])) continue; const p = P(cur, lmVertex[i]); centres.push(p); disp.push([lmTarget[i][0] - p[0], lmTarget[i][1] - p[1], lmTarget[i][2] - p[2]]); }
    const isLm = new Set(lmVertex);
    for (const m of ["handL", "handR", "footL", "footR", "face"]) (map.masks[m] ?? []).forEach((v, i) => { if (i % 40 === 0 && !isLm.has(v)) { centres.push(P(cur, v)); disp.push([0, 0, 0]); } });
    const w = thinPlate(centres, disp, cfg.lambda);
    const cand = new Float32Array(3 * nv);
    for (let v = 0; v < nv; v++) { const d = w.at(P(cur, v)); for (let c = 0; c < 3; c++) cand[3 * v + c] = cur[3 * v + c] + d[c]; }
    cpuMs.warp += cpu(tw2);
    advance("2b residual warp (thin-plate)", cand);
  }

  // ── Step 3 (spike): projection rounds with a Laplacian detail term; the safeguards run at the end of each level, not per iteration ──
  const timedSolve: typeof solve = (...a) => { const t = clock(); const r = solve(...a); cpuMs.project += cpu(t); return r; };
  const nbr = quadNeighbours(nv, template.quads);
  if (opts.projection !== false) {
    const x0 = Float64Array.from(cur);
    const lap0 = laplacian(x0, nbr);
    const n0 = quadNormals(cur, template.quads);
    const free = freedom(regionOf, nbr);
    const aReg = (v: number) => DATA_WEIGHT[REGION_LIST[regionOf[v]]] * free[v];
    const pw = Float64Array.from({ length: nv }, (_, v) => 1000 ** (1 - free[v]));
    const kept = featured(map, free, nbr);
    // The broad part of a Laplacian: averaged finely on plain skin, widely at the features.
    const form = (l: Float64Array) => { const fine = broad(l, nbr, FINE), wide = broad(fine, nbr, BROAD - FINE); return fine.map((x, i) => x + kept[Math.floor(i / 3)] * (wide[i] - x)); };
    const broad0 = form(lap0);
    cfg.levels.forEach((wr, level) => {
      let work: Float32Array = cur;
      for (let it = 0; it < cfg.iterations; it++) {
        const nrm = quadNormals(work, template.quads);
        const nu = new Float64Array(3 * nv), q = new Float64Array(3 * nv), a = new Float64Array(nv);
        for (let v = 0; v < nv; v++) {
          const h = target.closest(P(work, v), cfg.band);
          if (!h) continue;
          if (h.normal[0] * nrm[3 * v] + h.normal[1] * nrm[3 * v + 1] + h.normal[2] * nrm[3 * v + 2] < 0.2) continue;
          a[v] = cfg.ws * aReg(v);
          for (let c = 0; c < 3; c++) nu[3 * v + c] = h.normal[c];
          const cp = capped(P(work, v), h.point, cfg.stepCap);
          for (let c = 0; c < 3; c++) q[3 * v + c] = cp[c];
        }
        // Detail: the aligned state's Laplacian less its broad part, turned with the surface normal; the broad part is the surface's own as it settles onto the layers beneath. Held regions keep all of the template's.
        const now = form(laplacian(Float64Array.from(work), nbr));
        const delta = new Float64Array(3 * nv);
        for (let v = 0; v < nv; v++) {
          const R = turn([n0[3 * v], n0[3 * v + 1], n0[3 * v + 2]], [nrm[3 * v], nrm[3 * v + 1], nrm[3 * v + 2]]);
          const own = [0, 1, 2].map((c) => (PLAIN_DETAIL + (1 - PLAIN_DETAIL) * kept[v]) * (lap0[3 * v + c] - free[v] * broad0[3 * v + c]));
          for (let c = 0; c < 3; c++) delta[3 * v + c] = R[c][0] * own[0] + R[c][1] * own[1] + R[c][2] * own[2] + free[v] * now[3 * v + c];
        }
        // Landmarks (the ones the target agrees with): a soft pull, exact only in the pin stage.
        const wl = new Float64Array(nv), lt = new Float64Array(3 * nv);
        for (const i of use) { const v = lmVertex[i]; wl[v] = cfg.wlSoft; const cp = capped(P(work, v), lmTarget[i], cfg.stepCap); for (let c = 0; c < 3; c++) lt[3 * v + c] = cp[c]; }
        work = f32(timedSolve(Float64Array.from(work), nv, nbr, { a, nu, q, wr, wp: cfg.wp, pw, delta, wl, lt, pinned: null, cur: Float64Array.from(work) }));
      }
      advance(`3 projection level ${level + 1} (detail weight ${wr}, ${cfg.iterations} iterations)`, work);
    });
  }

  // ── Step 3b: stretch repair. Quads still over a limit: relax them (and their ring) toward their neighbours' mean; each round must lower the count ──
  for (let r = 0; r < REPAIR_STAGE_ROUNDS && curOver > 0; r++) {
    const d = guard.distortion(cur);
    const mask = new Uint8Array(nv);
    for (let q = 0; q < d.flag.length; q++) if (d.flag[q]) for (let c = 0; c < 4; c++) mask[template.quads[4 * q + c]] = 1;
    for (let k = 0; k < 2; k++) { const m2 = Uint8Array.from(mask); for (let v = 0; v < nv; v++) if (mask[v]) for (const u of nbrAll[v]) m2[u] = 1; mask.set(m2); }
    const cand = Float32Array.from(cur);
    for (let v = 0; v < nv; v++) if (mask[v]) for (let c = 0; c < 3; c++) { let m = 0; for (const u of nbrAll[v]) m += cur[3 * u + c]; cand[3 * v + c] = cur[3 * v + c] + REPAIR_STEP * (m / nbrAll[v].length - cur[3 * v + c]); }
    if (!advance(`3b stretch repair round ${r + 1}`, cand, undefined, 1, true)) break;
  }

  // ── Step 4: landmark pins. Approach in capped steps, then the exact positions, every step through the safeguards (a pin the guard will not take stays short and is reported) ──
  if (opts.pins !== false) {
    const pinned = new Uint8Array(nv);
    for (const i of use) pinned[lmVertex[i]] = 1;
    const pw = Float64Array.from({ length: nv }, (_, v) => HOLD[REGION_LIST[regionOf[v]]]);
    const z = new Float64Array(3 * nv);
    const lapCur = (c: Float32Array) => laplacian(Float64Array.from(c), nbr);
    const dist = (c: Float32Array) => { let m = 0; for (const i of use) { const p = P(c, lmVertex[i]); m += Math.hypot(lmTarget[i][0] - p[0], lmTarget[i][1] - p[1], lmTarget[i][2] - p[2]); } return m / Math.max(1, use.length); };
    for (let stage = 0; stage < PIN_STAGES; stage++) {
      const before = dist(cur);
      if (before < 1e-4) break;
      // The approach: capped solves on a scratch state (cheap, unchecked); the last solve is exact. The guard sees only the end of the stage and line-searches back along the whole displacement if it fails.
      let work: Float32Array = cur;
      for (let round = 0; round < PIN_APPROACH + 1; round++) {
        const exact = round === PIN_APPROACH;
        const x = Float64Array.from(work);
        for (const i of use) { const v = lmVertex[i]; const t = exact ? lmTarget[i] : capped(P(work, v), lmTarget[i], PIN_CAP); for (let c = 0; c < 3; c++) x[3 * v + c] = t[c]; }
        work = f32(timedSolve(x, nv, nbr, { a: new Float64Array(nv), nu: z, q: z, wr: 1, wp: cfg.wp, pw, delta: lapCur(cur), wl: null, lt: z, pinned, cur: Float64Array.from(work) }));
      }
      if (!advance(`4 landmark pins (${PIN_APPROACH} approach solves capped at ${PIN_CAP * 1000} mm, then exact)`, work, undefined, 1, true)) break;
      if (before - dist(cur) < 2e-4) break;
    }
  }

  // ── Final report ──
  tc = clock();
  const out = cur;
  const dis = guard.distortion(out), ix = guard.intersections(out);
  const topologyIdentical = template.quads.length === quadsCopy.length && template.quads.every((v, i) => v === quadsCopy[i]) && out.length === 3 * nv;
  if (!topologyIdentical) failures.push("topology changed");
  const stretch = Object.fromEntries(REGION_LIST.map((r) => [r, { ...dis.regions[r], limitArea: STRETCH_LIMITS[r].area, limitAniso: STRETCH_LIMITS[r].aniso, authoredLimit: STRETCH_LIMITS[r].authored }])) as FitReport["stretch"];
  // Which contact a crossing belongs to.
  const byContact: Record<string, number> = {};
  const sets = Object.fromEntries(Object.entries(map.contacts).map(([k, c]) => [k, [new Set(c.a), new Set(c.b)]]));
  for (const [a, b] of ix.pairs) {
    const va = triVerts(a), vb = triVerts(b);
    let name = "other";
    for (const [k, [A, B]] of Object.entries(sets)) if ((va.some((v) => A.has(v)) && vb.some((v) => B.has(v))) || (va.some((v) => B.has(v)) && vb.some((v) => A.has(v)))) { name = k; break; }
    byContact[name] = (byContact[name] ?? 0) + 1;
  }
  const gap = (x: ArrayLike<number>, c: { a: number[]; b: number[] }) => {
    let m = Infinity;
    for (const i of c.a) for (const j of c.b) { const d = Math.hypot(x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]); if (d < m) m = d; }
    return m * 1000;
  };
  const contactGaps = Object.fromEntries(Object.entries(map.contacts).map(([k, c]) => [k, { templateMm: gap(template.positions, c) * scale, fittedMm: gap(out, c) }]));

  const lms = lm.map((n, i) => {
    const p = P(out, lmVertex[i]);
    const e = Math.hypot(p[0] - lmTarget[i][0], p[1] - lmTarget[i][1], p[2] - lmTarget[i][2]) * 1000;
    const h = target.closest(p, 0.2);
    return { name: n, residualMm: e, toSurfaceMm: h ? h.signed * 1000 : NaN, forced: !disagree[i] };
  });
  const feats = features(template.positions, out, map, lmVertex.length ? Object.fromEntries(lm.map((n, i) => [n, lmVertex[i]])) : {});
  const tt = toTarget(out);
  const per = {} as FitReport["toTarget"];
  per.all = tt.all;
  REGION_LIST.forEach((r, i) => { per[r] = summary(tt.by.get(i) ?? [], tt.sgBy.get(i) ?? []); });
  cpuMs.checks += cpu(tc);
  cpuMs.total = cpu(t0);
  const pin = lms.filter((l) => l.forced);
  const report: FitReport = {
    vertices: nv, quads: nq, topologyIdentical, topologyHash: [hashBefore, fnv(template.quads)], failedClosed: failures.length > 0, failures, stages, bones: al.bones,
    inverted: dis.inverted, minDet: dis.minDet, stretch,
    intersections: { templateOwn: guard.templateCrossings, total: ix.total, added: ix.added, byRegion: ix.regions, byContact },
    contactGaps, landmarks: lms,
    landmarkSummary: { n: lms.length, maxMm: Math.max(...lms.map((l) => l.residualMm)), meanMm: lms.reduce((a, l) => a + l.residualMm, 0) / Math.max(1, lms.length), pinnedN: pin.length, pinnedMaxMm: Math.max(0, ...pin.map((l) => l.residualMm)), pinnedMeanMm: pin.reduce((a, l) => a + l.residualMm, 0) / Math.max(1, pin.length), pinnedWithin1mm: pin.filter((l) => l.residualMm <= 1).length },
    features: feats, toTarget: per, flag: dis.flag, regionOf, cpuMs,
  };
  return { positions: out, report };
}

// ── The projection solve: conjugate gradients on 3N unknowns, matrix-free ──

function laplacian(x: Float64Array, nbr: number[][]): Float64Array {
  const out = new Float64Array(x.length);
  for (let v = 0; v < nbr.length; v++) {
    for (let c = 0; c < 3; c++) { let s = 0; for (const u of nbr[v]) s += x[3 * u + c]; out[3 * v + c] = x[3 * v + c] - s / nbr[v].length; }
  }
  return out;
}
function laplacianT(y: Float64Array, nbr: number[][]): Float64Array {
  const out = Float64Array.from(y);
  for (let v = 0; v < nbr.length; v++) { const k = 1 / nbr[v].length; for (const u of nbr[v]) for (let c = 0; c < 3; c++) out[3 * u + c] -= y[3 * v + c] * k; }
  return out;
}

/** The rotation taking unit vector a to unit vector b (Rodrigues; identity if they nearly oppose). */
function turn(a: V3, b: V3): number[][] {
  const v: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (c < -0.99) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const k = 1 / (1 + c);
  const K = [[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]];
  const R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let kk = 0; for (let m = 0; m < 3; m++) kk += K[i][m] * K[m][j]; R[i][j] += K[i][j] + kk * k; }
  return R;
}

interface SolveIn { a: Float64Array; nu: Float64Array; q: Float64Array; wr: number; wp: number; pw: Float64Array; delta: Float64Array; wl: Float64Array | null; lt: Float64Array; pinned: Uint8Array | null; cur: Float64Array }

/** Minimise  sum a (nu.(x-q))^2 + wr |Lx - delta|^2 + wp |x - cur|^2 + wl |x - lt|^2, pinned vertices held where `x` has them. */
function solve(x: Float64Array, n: number, nbr: number[][], s: SolveIn): Float64Array {
  const N = 3 * n;
  const free = (v: number) => !(s.pinned && s.pinned[v]);
  const apply = (p: Float64Array): Float64Array => {
    const o = laplacianT(laplacian(p, nbr), nbr);
    for (let i = 0; i < N; i++) o[i] *= s.wr;
    for (let v = 0; v < n; v++) {
      const a = s.a[v];
      const w = s.wp * s.pw[v] + (s.wl ? s.wl[v] : 0);
      const d = a ? s.nu[3 * v] * p[3 * v] + s.nu[3 * v + 1] * p[3 * v + 1] + s.nu[3 * v + 2] * p[3 * v + 2] : 0;
      for (let c = 0; c < 3; c++) o[3 * v + c] += w * p[3 * v + c] + (a ? a * d * s.nu[3 * v + c] : 0);
    }
    return o;
  };
  const rhs = new Float64Array(N);
  const lt = laplacianT(s.delta, nbr);
  for (let v = 0; v < n; v++) {
    const a = s.a[v], w = s.wp * s.pw[v], wl = s.wl ? s.wl[v] : 0;
    const qd = a ? s.nu[3 * v] * s.q[3 * v] + s.nu[3 * v + 1] * s.q[3 * v + 1] + s.nu[3 * v + 2] * s.q[3 * v + 2] : 0;
    for (let c = 0; c < 3; c++) rhs[3 * v + c] = s.wr * lt[3 * v + c] + w * s.cur[3 * v + c] + wl * s.lt[3 * v + c] + (a ? a * qd * s.nu[3 * v + c] : 0);
  }
  const mask = (r: Float64Array) => { for (let v = 0; v < n; v++) if (!free(v)) { r[3 * v] = 0; r[3 * v + 1] = 0; r[3 * v + 2] = 0; } };
  const A0 = apply(x);
  const r = new Float64Array(N);
  for (let i = 0; i < N; i++) r[i] = rhs[i] - A0[i];
  mask(r);
  const p = Float64Array.from(r);
  let rs = r.reduce((a, v) => a + v * v, 0);
  const rs0 = rs;
  const out = Float64Array.from(x);
  for (let it = 0; it < 200 && rs > 1e-14 * Math.max(rs0, 1e-30); it++) {
    const Ap = apply(p);
    mask(Ap);
    let pAp = 0;
    for (let i = 0; i < N; i++) pAp += p[i] * Ap[i];
    if (!(pAp > 0)) break;
    const al = rs / pAp;
    let rn = 0;
    for (let i = 0; i < N; i++) { out[i] += al * p[i]; r[i] -= al * Ap[i]; rn += r[i] * r[i]; }
    const be = rn / rs;
    rs = rn;
    for (let i = 0; i < N; i++) p[i] = r[i] + be * p[i];
  }
  return out;
}

// ── Landmark vertices still at their feature, where that can be tested ──

function features(tpl: Float32Array, fit: Float32Array, map: FitMap, lmv: Record<string, number>): FeatureCheck[] {
  const nv = tpl.length / 3;
  const out: FeatureCheck[] = [];
  const P = (x: Float32Array, v: number): V3 => [x[3 * v], x[3 * v + 1], x[3 * v + 2]];
  const all = Array.from({ length: nv }, (_, i) => i);
  const check = (name: string, tol: number, extreme: (x: Float32Array) => { value: number; best: number; text: string }) => {
    if (lmv[name] === undefined && !name.startsWith("@")) return;
    const a = extreme(tpl), b = extreme(fit);
    out.push({ name, holdsOnTemplate: a.best - a.value <= tol, holdsAfterFit: b.best - b.value <= tol, detail: `template ${a.text}; fit ${b.text}; tolerance ${(tol * 1000).toFixed(0)} mm` });
  };
  const maxOver = (ids: number[], v: number, f: (x: Float32Array, i: number) => number, label: string) => (x: Float32Array) => {
    let best = -Infinity;
    for (const i of ids) best = Math.max(best, f(x, i));
    const value = f(x, v);
    return { value, best, text: `${label} ${((best - value) * 1000).toFixed(1)} mm from the extreme` };
  };
  const near = (x: Float32Array, v: number, r: number, side?: number) => all.filter((i) => Math.hypot(x[3 * i] - x[3 * v], x[3 * i + 1] - x[3 * v + 1], x[3 * i + 2] - x[3 * v + 2]) < r && (side === undefined || Math.sign(x[3 * i]) === side));
  // The extreme is searched in the neighbourhood of the landmark vertex in each state.
  const around = (name: string, r: number, f: (x: Float32Array, i: number) => number, label: string, side?: number) => (x: Float32Array) => maxOver(near(x, lmv[name], r, side), lmv[name], f, label)(x);
  check("vertexSkin", 0.001, (x) => maxOver(all, lmv.vertexSkin, (y, i) => y[3 * i + 1], "top of the head: the highest vertex is")(x));
  check("pronasale", 0.002, (x) => maxOver(map.masks.face, lmv.pronasale, (y, i) => y[3 * i + 2], "most anterior in the face mask:")(x));
  for (const s of ["L", "R"] as const) {
    const sg = s === "L" ? 1 : -1;
    check(`heelSkin${s}`, 0.003, (x) => maxOver(map.masks[`foot${s}`], lmv[`heelSkin${s}`], (y, i) => -y[3 * i + 2], "most posterior of the foot mask:")(x));
    check(`patellaSkin${s}`, 0.005, around(`patellaSkin${s}`, 0.08, (y, i) => y[3 * i + 2], "most anterior within 8 cm:", sg));
    check(`olecranonSkin${s}`, 0.005, around(`olecranonSkin${s}`, 0.05, (y, i) => -y[3 * i + 2], "most posterior within 5 cm:", sg));
    check(`lateralMalleolusSkin${s}`, 0.005, around(`lateralMalleolusSkin${s}`, 0.04, (y, i) => sg * y[3 * i], "most lateral within 4 cm:", sg));
    check(`acromionSkin${s}`, 0.008, (x) => {
      const v = lmv[`acromionSkin${s}`], y0 = x[3 * v + 1];
      const ids = all.filter((i) => Math.sign(x[3 * i]) === sg && x[3 * i + 1] >= y0 - 0.015 && x[3 * i + 1] <= y0 + 0.04 && Math.abs(x[3 * i + 2] - x[3 * v + 2]) < 0.06 && Math.abs(x[3 * i] - x[3 * v]) < 0.08);
      return maxOver(ids, v, (y, i) => sg * y[3 * i], "most lateral on the shoulder's top:")(x);
    });
  }
  void P;
  return out;
}
