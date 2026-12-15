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
 * Rajagopal et al. 2016 full-body model, right-side muscles: max isometric force (N),
 * optimal fibre length (m), pennation at optimal fibre length (rad), as written in
 * Rajagopal2016.osim (opensim-models d9b05d4; checksum in the source registry).
 */
const RAJAGOPAL: Record<string, [number, number, number]> = {
  addbrev: [625.82, 0.1031, 0.1148], addlong: [916.8, 0.1082, 0.1378],
  addmagDist: [597.3, 0.1772, 0.1947], addmagIsch: [597.3, 0.1562, 0.168], addmagMid: [597.3, 0.1377, 0.2073], addmagProx: [597.3, 0.1056, 0.3115],
  bflh: [1313.18, 0.0976, 0.1759], bfsh: [557.11, 0.1103, 0.2642],
  glmax1: [983.78, 0.147, 0.354], glmax2: [1406.05, 0.157, 0.3674], glmax3: [947.75, 0.167, 0.3824],
  glmed1: [1093.47, 0.073, 0.3166], glmed2: [765.09, 0.073, 0.3166], glmed3: [871.2, 0.073, 0.3166],
  glmin1: [374.05, 0.068, 0.1745], glmin2: [394.82, 0.056, 0], glmin3: [446.77, 0.038, 0.01745],
  grac: [281.31, 0.2278, 0.172], iliacus: [1021.14, 0.1066, 0.2799], piri: [1029.79, 0.026, 0.1745], psoas: [1426.79, 0.1169, 0.2155],
  recfem: [2191.74, 0.0759, 0.217], sart: [249.41, 0.403, 0.02614], semimem: [2200.99, 0.069, 0.2546], semiten: [591.3, 0.193, 0.2413],
  tfl: [411.21, 0.095, 0.05236], vasint: [1697.36, 0.0993, 0.0631], vaslat: [5148.77, 0.0994, 0.2529], vasmed: [2747.82, 0.0968, 0.4222],
};

/**
 * Holzbaur et al. 2005 elbow muscles as packaged in OpenSim's Arm26 model (CC BY 3.0):
 * max isometric force (N), optimal fibre length (m), pennation (rad), from arm26.osim.
 */
const ARM26: Record<string, [number, number, number]> = {
  TRIlong: [798.52, 0.134, 0.2094], TRIlat: [624.3, 0.1138, 0.1571], TRImed: [624.3, 0.1138, 0.1571],
  BIClong: [624.3, 0.1157, 0], BICshort: [435.56, 0.1321, 0], BRA: [987.26, 0.0858, 0],
};

const q = (v: number, unit: Q["unit"], cite: Cite[]): Q => ({ v, unit, cite });

function fromModel(table: Record<string, [number, number, number]>, src: "opensim-rajagopal2016" | "opensim-arm26", file: string, side: string, name: string): ArchitectureNumbers {
  const row = table[name];
  if (!row) throw new Error(`${src}: no muscle "${name}"`);
  const [f, lf, pen] = row;
  const at = (field: string, note?: string): Cite[] => [{ src, where: `${file}, ${name}${side}: ${field}`, basis: "measured", ...(note ? { note } : {}) }];
  return { maxForce: q(f, "N", at("max_isometric_force")), fibreLength: q(lf, "m", at("optimal_fiber_length")), pennation: q(deg(pen), "deg", at("pennation_angle_at_optimal", "radians in the file")) };
}

/** One Rajagopal muscle's numbers, as measured values from the model file. */
export const rajagopal = (name: string): ArchitectureNumbers => fromModel(RAJAGOPAL, "opensim-rajagopal2016", "Rajagopal2016.osim", "_r", name);
/** One Arm26 (Holzbaur 2005) muscle's numbers. */
export const arm26 = (name: string): ArchitectureNumbers => fromModel(ARM26, "opensim-arm26", "arm26.osim", "", name);

/**
 * Several Rajagopal bundles pooled into one anatomical part: forces add; fibre
 * length and pennation are force-weighted means. Derived, and says from what.
 */
export function rajagopalPooled(names: string[]): ArchitectureNumbers {
  const rows = names.map((n) => {
    const r = RAJAGOPAL[n];
    if (!r) throw new Error(`opensim-rajagopal2016: no muscle "${n}"`);
    return r;
  });
  const F = rows.reduce((a, r) => a + r[0], 0);
  const mean = (i: 1 | 2) => rows.reduce((a, r) => a + r[0] * r[i], 0) / F;
  const at = (rule: string): Cite[] => [{ src: "opensim-rajagopal2016", where: `Rajagopal2016.osim, ${names.map((n) => `${n}_r`).join(", ")}`, basis: "derived", note: rule }];
  return {
    maxForce: q(Math.round(F * 100) / 100, "N", at("sum of the bundles' max_isometric_force")),
    fibreLength: q(Math.round(mean(1) * 10000) / 10000, "m", at("force-weighted mean of the bundles' optimal_fiber_length")),
    pennation: q(deg(mean(2)), "deg", at("force-weighted mean of the bundles' pennation_angle_at_optimal")),
  };
}
