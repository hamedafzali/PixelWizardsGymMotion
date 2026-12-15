import type { Muscle } from "../../../types.js";
import type { V3 } from "../../../types.js";
import type { BoneName } from "../../layer.js";
import type { Cite, Q, StructureRecord } from "../schema.js";

// The muscle record (DESIGN.md §3.1): what a muscle is, as data. Where it
// attaches (given against landmarks, so it follows every body), its parts,
// its architecture, its neighbours and what it does. No geometry: the
// generators (Phase 3) build the muscle from this.
//
// Differences from DESIGN.md §3.1, on purpose for Phase 2:
//   - numbers (fibre length, pennation, PCSA, force) are optional, given only where a
//     source we hold gives them; the coverage report counts what is missing;
//   - `fma` is optional, as on every structure record (no FMA ids are filled in yet);
//   - a point with no landmark near is written in the bone's frame on the reference
//     figure (`{ p }`), as the landmarks are, rather than in a normalised bone box;
//   - `layer` follows the structure-record convention, 0 deepest (schema.ts).

export type MuscleId = string;
export type CompartmentId = string;

/**
 * A place on a bone, against landmarks, so it moves with every body. All three
 * are in the attachment bone's frame on the reference figure and stretch with
 * the bone; `off` is metres at the reference size. Landmarks named here are
 * bony ones on the same bone.
 */
export type At =
  | { lm: string; off?: V3 }
  | { between: [string, string]; t: number; off?: V3 }
  | { p: V3 };

/** Where a muscle attaches: a point (a cord tendon), a line (the linea aspera, the iliac crest) or an area (a scapular fossa). */
export interface Attachment {
  kind: "point" | "line" | "area";
  bone: BoneName;
  /** One point for `point`; points in order along a line; the outline of an area. */
  at: At[];
  tissue: "fleshy" | "tendon" | "aponeurosis";
  /** Gray's names the attachment; we place it. Defaults to the record's citation when left out. */
  cite?: Cite[];
  /** The structure, in words: "lateral third of the clavicle's anterior border". */
  note?: string;
  /** An accessory slip onto the muscle's surface or border (the latissimus's from the ribs and the scapula): attached, but not an end of the muscle's sheet. */
  slip?: true;
}

/** The muscle's shape at the level of its fibres (DESIGN.md §3.1). Parameters are the generator's; the type is anatomy's. */
export type Architecture =
  | { type: "fusiform"; peakAt?: number; aspect?: number }
  | { type: "unipennate"; tendonSide: "superficial" | "deep" | "medial" | "lateral" | "anterior" | "posterior" }
  | { type: "bipennate"; septum?: { from: number; to: number } }
  | { type: "multipennate"; septa?: { from: "origin" | "insertion"; at: number[]; reach: number }[] }
  | { type: "convergent"; twist?: { deg: number; about: "insertion" }; laminae?: { parts: string[]; order: "anterior" | "posterior" }[] }
  | { type: "flat"; zones?: { u: [number, number]; v: [number, number]; tissue: "fleshy" | "aponeurosis" }[]; intersections?: number[] }
  | { type: "strap" };

/** Architecture numbers at the source's reference length. Each one optional: only what a source we hold gives. */
export interface ArchitectureNumbers {
  /** Optimal fibre length. */
  fibreLength?: Q;
  /** Pennation angle at optimal fibre length. */
  pennation?: Q;
  /** Physiological cross-sectional area. */
  pcsa?: Q;
  volume?: Q;
  /** Maximum isometric force, where a model gives it rather than PCSA. */
  maxForce?: Q;
}

export interface Tendon {
  shape: "cord" | "band" | "sheet";
  length?: Q;
  /** Fraction of the belly the tendon runs into (an internal tendon or aponeurosis). */
  inside?: number;
}

export interface MusclePart extends ArchitectureNumbers {
  /** "acromial", "sternocostal", "long-head"… unique within the record. */
  id: string;
  origin: Attachment[];
  insertion: Attachment[];
  arch: Architecture;
  tendon?: { proximal?: Tendon; distal?: Tendon };
  /** The motion group this part highlights, where it differs from the record's (the deltoid's spinal part is a rear delt). */
  group?: Muscle;
}

/** The joints a muscle acts on. Motion-engine joints, plus the scapula and forearm, which it doesn't drive yet. */
export type JointId = "shoulder" | "scapula" | "elbow" | "forearm" | "spine" | "neck" | "hip" | "knee" | "ankle";
/**
 * Degrees of freedom, positive as follows:
 *   flex          flexion (ankle: dorsiflexion; spine and neck: bending forward);
 *   abduct        abduction (spine and neck: bending to the muscle's own side);
 *   turn          lateral rotation for the limbs; for the spine and neck, turning to the muscle's own side;
 *   elevate, retract, upwardRotate   the scapula's elevation, retraction and upward rotation;
 *   supinate      the forearm's supination.
 * `sign` −1 is the opposite (extension, adduction, medial rotation, depression…).
 */
export type Dof = "flex" | "abduct" | "turn" | "elevate" | "retract" | "upwardRotate" | "supinate";
export interface Action {
  joint: JointId;
  dof: Dof;
  sign: 1 | -1;
  /** prime: a main mover; assist: helps. */
  role: "prime" | "assist";
  /** Only some parts do this ("clavicular"): the rest of the muscle doesn't. */
  parts?: string[];
}

export type Relation =
  | { kind: "deep-to"; of: MuscleId }
  | { kind: "shares-tendon"; with: MuscleId }
  | { kind: "blends-with"; with: MuscleId };

export interface MuscleRecord extends StructureRecord {
  kind: "muscle";
  /** The anatomical name. */
  name: string;
  compartment: CompartmentId;
  parts: MusclePart[];
  relations: Relation[];
  activation: { group: Muscle | null; actions: Action[] };
  /** Numbers for the whole muscle, where the source gives them only for the whole (vastus medialis). */
  whole?: ArchitectureNumbers;
  /** Its parts are regions of one belly, listed in order across it (the deltoid, pectoralis major); otherwise each part is a belly of its own (the biceps' heads). */
  continuous?: true;
  /** A record on each side (all of these are). */
  sided: true;
}
