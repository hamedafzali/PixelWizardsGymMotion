import type { V3 } from "../../../types.js";
import type { BoneName } from "../../layer.js";
import type { Cite, Q } from "../schema.js";
import type { Action, ArchitectureNumbers, At, Attachment, Dof, JointId } from "./types.js";

// Helpers the region files write their records with, and the architecture
// numbers from the sources we hold. Nothing here is a number from memory:
// every value is read from a pinned model file, or derived from those values
// by the rule stated next to it.

export const SINCE = 1;

/** A record's citation: Gray's names the parts, attachments, layers and actions; where they sit on our landmarks is ours. */
export const grays = (where: string): Cite[] => [{ src: "grays-anatomy", where, basis: "derived", note: "attachments, parts, layer and actions as described; placement against our landmarks is ours" }];

// ---- Places ----------------------------------------------------------------

export const lm = (id: string, off?: V3): At => (off ? { lm: id, off } : { lm: id });
export const btw = (a: string, b: string, t: number, off?: V3): At => (off ? { between: [a, b], t, off } : { between: [a, b], t });
export const pt = (x: number, y: number, z: number): At => ({ p: [x, y, z] });

type Tissue = Attachment["tissue"];
export const point = (bone: BoneName, at: At, tissue: Tissue, note: string, slip?: true): Attachment => ({ kind: "point", bone, at: [at], tissue, note, ...(slip ? { slip } : {}) });
export const line = (bone: BoneName, at: At[], tissue: Tissue, note: string, slip?: true): Attachment => ({ kind: "line", bone, at, tissue, note, ...(slip ? { slip } : {}) });
export const area = (bone: BoneName, at: At[], tissue: Tissue, note: string, slip?: true): Attachment => ({ kind: "area", bone, at, tissue, note, ...(slip ? { slip } : {}) });

// ---- Actions ---------------------------------------------------------------

export const prime = (joint: JointId, dof: Dof, sign: 1 | -1, parts?: string[]): Action => ({ joint, dof, sign, role: "prime", ...(parts ? { parts } : {}) });
export const assist = (joint: JointId, dof: Dof, sign: 1 | -1, parts?: string[]): Action => ({ joint, dof, sign, role: "assist", ...(parts ? { parts } : {}) });

// ---- Architecture numbers from OpenSim models ------------------------------

const deg = (rad: number) => Math.round(((rad * 180) / Math.PI) * 10) / 10;

/**
 * Holzbaur et al. 2005 elbow muscles as packaged in OpenSim's Arm26 model (CC BY 3.0):
 * max isometric force (N), optimal fibre length (m), pennation (rad), from arm26.osim.
 */
const ARM26: Record<string, [number, number, number]> = {
  TRIlong: [798.52, 0.134, 0.2094], TRIlat: [624.3, 0.1138, 0.1571], TRImed: [624.3, 0.1138, 0.1571],
  BIClong: [624.3, 0.1157, 0], BICshort: [435.56, 0.1321, 0], BRA: [987.26, 0.0858, 0],
};

const q = (v: number, unit: Q["unit"], cite: Cite[]): Q => ({ v, unit, cite });

function fromModel(table: Record<string, [number, number, number]>, src: "opensim-arm26", file: string, side: string, name: string): ArchitectureNumbers {
  const row = table[name];
  if (!row) throw new Error(`${src}: no muscle "${name}"`);
  const [f, lf, pen] = row;
  const at = (field: string, note?: string): Cite[] => [{ src, where: `${file}, ${name}${side}: ${field}`, basis: "measured", ...(note ? { note } : {}) }];
  return { maxForce: q(f, "N", at("max_isometric_force")), fibreLength: q(lf, "m", at("optimal_fiber_length")), pennation: q(deg(pen), "deg", at("pennation_angle_at_optimal", "radians in the file")) };
}

/** One Arm26 (Holzbaur 2005) muscle's numbers. */
export const arm26 = (name: string): ArchitectureNumbers => fromModel(ARM26, "opensim-arm26", "arm26.osim", "", name);

// ---- Architecture numbers from the literature: the hip and thigh (F15) -----

/**
 * Ward et al. 2009, Table 3 (21 cadaveric lower limbs, means): mass (g), fibre length (cm) normalised to the
 * optimal sarcomere length, pennation (deg). Read 2026-12-15 from PMC2650051. Ward gives no gluteus minimus,
 * tensor fasciae latae or piriformis.
 */
const WARD: Record<string, [number, number, number]> = {
  psoas: [97.7, 11.69, 10.6], iliacus: [113.7, 10.66, 14.3], glmax: [547.2, 15.69, 21.9], glmed: [273.5, 7.33, 20.5],
  sart: [78.5, 40.3, 1.3], recfem: [110.6, 7.59, 13.9], vaslat: [375.9, 9.94, 18.4], vasint: [171.9, 9.93, 4.5], vasmed: [239.4, 9.68, 29.6],
  grac: [52.5, 22.78, 8.2], addlong: [74.7, 10.82, 7.1], addbrev: [54.6, 10.31, 6.1], addmag: [324.7, 14.44, 15.5],
  bflh: [113.4, 9.76, 11.6], bfsh: [59.8, 11.03, 12.3], semiten: [99.7, 19.3, 12.9], semimem: [134.3, 6.9, 15.1],
};
const WARD_ROW: Record<string, string> = {
  psoas: "psoas", iliacus: "iliacus", glmax: "gluteus maximus", glmed: "gluteus medius", sart: "sartorius", recfem: "rectus femoris", vaslat: "vastus lateralis",
  vasint: "vastus intermedius", vasmed: "vastus medialis", grac: "gracilis", addlong: "adductor longus", addbrev: "adductor brevis", addmag: "adductor magnus",
  bflh: "biceps femoris long head", bfsh: "biceps femoris short head", semiten: "semitendinosus", semimem: "semimembranosus",
};

/**
 * Miller et al. 2024, Table 2: unilateral muscle volume (cm³), the male sprinters' means (n = 31, 1.78 m; Table 1).
 * The reference body is a 1.78 m man, so the male cohort is the one used. Iliopsoas is psoas and iliacus together.
 * Miller gives no piriformis, adductor longus or adductor brevis.
 */
const MILLER: Record<string, number> = {
  iliopsoas: 631, sartorius: 224, "tensor fasciae latae": 94, "adductor magnus": 864, gracilis: 148, "gluteus maximus": 1344, "gluteus medius": 410,
  "gluteus minimus": 173, "rectus femoris": 413, "vastus lateralis": 958, "vastus intermedius": 817, "vastus medialis": 542, semimembranosus: 332,
  semitendinosus: 366, "biceps femoris long head": 279, "biceps femoris short head": 137,
};

const wardRow = (name: string) => {
  const r = WARD[name];
  if (!r) throw new Error(`ward2009: no muscle "${name}"`);
  return r;
};
const millerRow = (name: string) => {
  const v = MILLER[name];
  if (v === undefined) throw new Error(`miller2024: no muscle "${name}"`);
  return v;
};
const wardAt = (name: string, col: string): Cite[] => [{ src: "ward2009", where: `Table 3, ${WARD_ROW[name]}: ${col}`, basis: "measured" }];

/** One muscle's fibre length and pennation from Ward 2009 (cadaveric; the cohort differs from Miller's, as ruled for F15). */
export const ward = (name: string): ArchitectureNumbers => {
  const [, lf, pen] = wardRow(name);
  return { fibreLength: q(Math.round(lf * 100) / 10000, "m", wardAt(name, "fibre length (normalised), cm")), pennation: q(pen, "deg", wardAt(name, "pennation angle")) };
};

/** One muscle's volume from Miller 2024 (male sprinters' mean, cm³). */
export const miller = (name: string): ArchitectureNumbers => ({
  volume: q(millerRow(name), "cm3", [{ src: "miller2024", where: `Table 2, ${name}: absolute muscle volume, male sprinters (mean)`, basis: "measured" }]),
});

/**
 * A volume Miller gives only for a group (or for a neighbour), shared out by Ward's masses: `whole`'s Miller volume
 * × mass(name) ÷ Σ mass(of). Psoas and iliacus share Miller's iliopsoas this way, which is a derivation (the parts
 * are the whole). Adductor longus and brevis, which Miller doesn't measure, are scaled from the adductor magnus by
 * the same rule: that assumes the sprinters' adductors keep the cadavers' mass ratios, so it is an estimate,
 * flagged and pending a measured volume.
 */
export function millerByWardMass(whole: string, name: string, of: string[], basis: "derived" | "estimated"): ArchitectureNumbers {
  const m = wardRow(name)[0], total = of.reduce((a, n) => a + wardRow(n)[0], 0);
  const v = Math.round((millerRow(whole) * m) / total * 10) / 10;
  const note = basis === "derived"
    ? `Miller's ${whole} volume shared by Ward's masses (${of.map((n) => `${WARD_ROW[n]} ${wardRow(n)[0]} g`).join(", ")})`
    : `PENDING a measured volume: Miller's ${whole} volume × Ward's mass ratio ${WARD_ROW[name]} ${m} g / ${of.map((n) => `${WARD_ROW[n]} ${wardRow(n)[0]} g`).join(" + ")}`;
  return {
    volume: q(v, "cm3", [
      { src: "miller2024", where: `Table 2, ${whole}: absolute muscle volume, male sprinters (mean)`, basis, note },
      { src: "ward2009", where: `Table 3, mass: ${of.map((n) => WARD_ROW[n]).join(", ")}`, basis, note: "mass ratio only" },
    ]),
  };
}
