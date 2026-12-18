import type { SourceId } from "./sources.js";

// The shapes every piece of reference data is written in (DESIGN.md §3, §13).
// A number is never bare: it carries its unit, its spread where known, and the
// sources it came from, so every value in the anatomy can be traced back.

/** Bumped whenever a record shape changes; part of every cache key. */
export const SCHEMA_VERSION = 1;
export type SchemaVersion = number;

/** Where a value comes from. `measured` means read from the source as published; `derived` means computed from published values (say how in `note`); `estimated` means our judgement guided by the source. */
export interface Cite {
  src: SourceId;
  /** Table, figure, page or column within the source. */
  where?: string;
  basis: "measured" | "derived" | "estimated";
  note?: string;
}

export type Unit = "m" | "m2" | "m3" | "cm2" | "cm3" | "kg" | "deg" | "ratio" | "years" | "N";

/** A sourced quantity: value, unit, and optionally standard deviation and sample size. */
export interface Q {
  v: number;
  unit: Unit;
  sd?: number;
  n?: number;
  cite: Cite[];
}

export type Sex = "female" | "male";

/** Body regions, for grouping records, viewer presets and regional development. */
export type Region = "head" | "neck" | "shoulder" | "chest" | "back" | "abdomen" | "arm" | "forearm" | "hand" | "pelvis" | "hip" | "thigh" | "knee" | "leg" | "foot";
export const REGIONS: readonly Region[] = ["head", "neck", "shoulder", "chest", "back", "abdomen", "arm", "forearm", "hand", "pelvis", "hip", "thigh", "knee", "leg", "foot"];

/** Every kind of anatomical record. New structures add a kind here, never a parallel system. */
export type StructureKind = "landmark" | "muscle" | "compartment" | "depot" | "fat-pad" | "ligament" | "dimorphism" | "ageing";

/** The base every reference record extends (DESIGN.md §13). Ids are stable forever. */
export interface StructureRecord {
  id: string;
  kind: StructureKind;
  /** Foundational Model of Anatomy id, where one exists. */
  fma?: number;
  region: Region;
  /** 0 deepest; larger is more superficial within the region. */
  layer: number;
  cite: Cite[];
  /** What is still approximate about this record, in words. */
  approx?: string;
  /** The schema version the record first appeared in. */
  since: SchemaVersion;
}
