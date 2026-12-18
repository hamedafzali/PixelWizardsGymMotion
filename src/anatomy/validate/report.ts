// Phase 3 (experimental): one muscle's validation, as the gate reports it, with where each failure is, for the
// development viewer (examples/anatomy.html) and the gate tool (scripts/anatomy/phase3/report.mjs).
//
// The checks and their limits are the existing validators' own (folds.ts, bone.ts, muscles.ts); nothing here
// loosens or adds a limit. The volume tolerance (3 %) and the continuity bounds are the ones the Phase 3 gate
// tables use (GATE.md §0.57). Which builder made a muscle is reported with it, so baseline geometry is never
// shown as the new builder's.
import type { V3 } from "../../types.js";
import type { Skeleton } from "../../rig.js";
import { SHEETS } from "../muscle/sheet.js";
import type { FieldOptions, MuscleField } from "../muscle/fascicles.js";
import { meshOf, type MuscleMesh } from "../muscle/mesh.js";
import type { Obstacles } from "../muscle/obstacles.js";
import type { MuscleRecord } from "../reference/muscles/index.js";
import { attachmentPoints, attachmentsOf } from "../muscle/attachments.js";
import { BONE_LIMIT, boneCrossing, type BoneNames } from "./bone.js";
import { foldsOf, selfIntersections, TWIST_LIMIT } from "./folds.js";
import { attachmentReach, continuity, fibreExcess, overlap, ringsOf, Solid, TAPER_LIMIT } from "./muscles.js";

/** The builder that made a muscle's field: the sheet builder makes only the muscles it has a layout for. */
export type BuiltBy = "baseline" | "sections" | "sheet";
export function builtBy(id: string, builder: FieldOptions["builder"] = "baseline"): BuiltBy {
  if (builder === "sheet") return SHEETS[id] ? "sheet" : "baseline";
  return builder ?? "baseline";
}
/** The muscles the sheet builder has a layout for. */
export const SHEET_IDS: readonly string[] = Object.keys(SHEETS);

/** Volume off its target by more than this share fails (GATE.md §0.57). */
export const VOLUME_TOLERANCE = 0.03;
/** An attachment point further than this from the muscle fails (§4.5). */
export const REACH_LIMIT = 0.001;
/** Two muscles overlapping deeper than this fail (§4.5). */
export const OVERLAP_LIMIT = 0.001;

export interface MuscleReport {
  id: string;
  belly: string;
  side: 0 | 1;
  builtBy: BuiltBy;
  /** Folds: any of the five fold checks. */
  fold: boolean;
  selfX: number;
  crossed: number;
  inverted: number;
  twist: number;
  backward: number;
  /** Deepest bone penetration of any kind, m, the bone it is in, and how many points or edges are over BONE_LIMIT. */
  bone: number;
  boneName: string;
  boneOver: number;
  /** Enclosed volume over its target, and whether the target is estimated. */
  volume: number;
  target: number;
  ratio: number;
  estimated: boolean;
  /** Worst distance of an attachment point from the muscle, m, and of a pinned node from its pin, m. */
  reach: number;
  pin: number;
  continuity: boolean;
  pinches: number;
  areaJump: number;
  taper: number;
  bend: number;
  fibre: number;
  /** Each check's verdict. */
  fails: string[];
  /** Where the failures are, xyz flat: crossing triangles' centres (capped), the deepest bone point, attachment points out of reach. */
  at: { folds: number[]; foldStations: number[]; bone: number[]; reach: number[] };
}

const CAP = 400;

/** One field's report. `rec` gives the attachment points; `names` the bones' names. */
export function muscleReport(f: MuscleField, rec: MuscleRecord, sk: Skeleton, bones: Obstacles, opts: { builder?: FieldOptions["builder"]; names?: BoneNames; mesh?: MuscleMesh } = {}): MuscleReport {
  const m = opts.mesh ?? meshOf(f, false);
  const fo = foldsOf(m), c = continuity(ringsOf(m)), bc = boneCrossing(m, bones, opts.names);
  const hits = [bc.surface, bc.interior, bc.through].filter((h) => h !== null);
  const worst = hits.reduce((a, h) => (h.depth > (a?.depth ?? 0) ? h : a), null as (typeof hits)[number] | null);
  let pin = 0;
  for (const p of f.pins) if (!p.deep) pin = Math.max(pin, Math.hypot(f.mid[p.node * 3] - p.p[0], f.mid[p.node * 3 + 1] - p.p[1], f.mid[p.node * 3 + 2] - p.p[2]));
  const pts = attachmentsOf(rec).filter(({ label }) => f.belly === rec.id || label.split(".")[1] === f.belly).flatMap(({ a }) => attachmentPoints(a, sk, f.side));
  const solid = Solid.of(m), reachEach = attachmentReach(solid, pts);
  const reach = Math.max(0, ...reachEach);
  const ratio = m.volume / f.target;
  const pairs = fo.selfIntersections ? selfIntersections(m) : [];
  const folds: number[] = [];
  const P = m.position, ix = m.index;
  for (const [a, b] of pairs.slice(0, CAP))
    for (const t of [a, b]) {
      const q = [0, 0, 0];
      for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) q[k] += P[ix[3 * t + e] * 3 + k] / 3;
      folds.push(...q);
    }
  const fold = !!(fo.selfIntersections || fo.crossedSections.length || fo.invertedSections.length || fo.twist > TWIST_LIMIT || fo.backward.length);
  const cont = !!(c.pinches.length || c.taper > TAPER_LIMIT || c.bend > 30);
  const fails: string[] = [];
  if (fold) fails.push("folds");
  if ((worst?.depth ?? 0) > BONE_LIMIT) fails.push("bone");
  if (Math.abs(ratio - 1) > VOLUME_TOLERANCE) fails.push("volume");
  if (reach > REACH_LIMIT) fails.push("attachment");
  if (cont) fails.push("continuity");
  if (!(m.volume > 0) || ![...m.position].every(Number.isFinite)) fails.push("missing");
  return {
    id: f.id, belly: f.belly, side: f.side, builtBy: builtBy(f.id, opts.builder),
    fold, selfX: fo.selfIntersections, crossed: fo.crossedSections.length, inverted: fo.invertedSections.length, twist: fo.twist, backward: fo.backward.length,
    bone: worst?.depth ?? 0, boneName: worst?.bone ?? "", boneOver: bc.surfaceOver + bc.interiorOver + bc.throughEdges,
    volume: m.volume, target: f.target, ratio, estimated: f.estimated, reach, pin,
    continuity: cont, pinches: c.pinches.length, areaJump: c.areaJump, taper: c.taper, bend: c.bend, fibre: fibreExcess(m).worst,
    fails,
    at: {
      folds,
      foldStations: [...new Set([...fo.intersectStations, ...fo.crossedSections, ...fo.invertedSections, ...fo.backward, ...(fo.twist > TWIST_LIMIT ? [fo.twistAt] : [])])].sort((a, b) => a - b),
      bone: worst ? [...worst.at] : [],
      reach: pts.flatMap((p, i) => (reachEach[i] > REACH_LIMIT ? [...p] : [])),
    },
  };
}

export interface OverlapPair { a: number; b: number; depth: number; at: V3 | null }

/** Every pair of meshes overlapping deeper than OVERLAP_LIMIT (no volume sampling: depth only, as the gate tables). */
export function overlapPairs(meshes: readonly Pick<MuscleMesh, "position" | "index" | "along" | "around">[]): OverlapPair[] {
  const solids = meshes.map((m) => Solid.of(m as MuscleMesh));
  const out: OverlapPair[] = [];
  for (let a = 0; a < solids.length; a++)
    for (let b = a + 1; b < solids.length; b++) {
      const o = overlap(solids[a], solids[b], 0);
      if (o.depth > OVERLAP_LIMIT) out.push({ a, b, depth: o.depth, at: o.at });
    }
  return out;
}
