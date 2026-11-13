import { atProblems, attachmentsOf } from "../muscle/attachments.js";
import { COMPARTMENT_LIST, type CompartmentRecord } from "../reference/compartments.js";
import { MUSCLE_LIST } from "../reference/muscles/index.js";
import type { MuscleRecord } from "../reference/muscles/types.js";
import { citeProblems, registryProblems } from "../reference/sources.js";
import type { V3 } from "../../types.js";
import { type Arity, type Faces, type Positions } from "./mesh.js";
import { encloses, ringArea, section } from "./section.js";

// Anatomical validation (DESIGN.md §11.3): is each structure where and what
// anatomy says? The record checks run on data alone; the section checks on any
// meshed layer. Comparisons against reference-only data (BodyParts3D, Z-Anatomy)
// run locally and are not here: nothing from those sources enters the repo.

/**
 * What's wrong with the muscle records and compartments: registry rules (§9.1),
 * attachments on bony landmarks of their own bone with the right number of points,
 * neighbours that exist, compartment membership matching each record's own, and
 * layer order within a compartment. Empty when all is well.
 */
export function recordProblems(records: readonly MuscleRecord[] = MUSCLE_LIST, compartments: readonly CompartmentRecord[] = COMPARTMENT_LIST): string[] {
  const out = [...registryProblems()];
  const byId = new Map(records.map((m) => [m.id, m]));
  for (const m of records) {
    out.push(...citeProblems(m.cite, m.id));
    for (const p of m.parts) if (!p.origin.length || !p.insertion.length) out.push(`${m.id}.${p.id}: needs an origin and an insertion`);
    for (const { label, a } of attachmentsOf(m)) {
      a.at.forEach((at, i) => out.push(...atProblems(at, a.bone, `${label}#${i}`)));
      const n = a.at.length;
      if (a.kind === "point" ? n !== 1 : a.kind === "line" ? n < 2 : n < 3) out.push(`${label}: a ${a.kind} with ${n} point(s)`);
      if (a.cite) out.push(...citeProblems(a.cite, label));
    }
    for (const r of m.relations) {
      const other = r.kind === "deep-to" ? r.of : r.with;
      const o = byId.get(other);
      if (!o) out.push(`${m.id} ${r.kind} ${other}: no such record`);
      else if (other === m.id) out.push(`${m.id} relates to itself`);
      else if (r.kind === "deep-to" && o.compartment === m.compartment && !(m.layer < o.layer)) out.push(`${m.id} (layer ${m.layer}) deep to ${o.id} (layer ${o.layer})`);
    }
  }
  const placed = new Map<string, [string, number]>();
  for (const c of compartments) {
    out.push(...citeProblems(c.cite, c.id));
    c.members.forEach((layer, i) =>
      layer.forEach((id) => {
        if (!byId.has(id)) out.push(`${c.id}: no muscle ${id}`);
        if (placed.has(id)) out.push(`${id} in two compartments`);
        placed.set(id, [c.id, i + 1]);
      }),
    );
  }
  for (const m of records) {
    const p = placed.get(m.id);
    if (!p) out.push(`${m.id}: in no compartment`);
    else if (p[0] !== m.compartment || p[1] !== m.layer) out.push(`${m.id}: record says ${m.compartment} layer ${m.layer}, compartment says ${p[0]} layer ${p[1]}`);
  }
  return out;
}

/**
 * The area a closed mesh covers in a plane, m²: its section's rings, holes taken out
 * (a ring inside an odd number of others is a hole). For tissue composition at the
 * standard levels (mid-arm, mid-thigh, mid-calf, L3): take each layer's area and subtract
 * the layers within it.
 */
export function sectionArea(positions: Positions, faces: Faces, arity: Arity, origin: V3, n: V3): number {
  const rings = section(positions, faces, arity, origin, n);
  let area = 0;
  for (const r of rings) {
    const depth = rings.filter((o) => o !== r && encloses(o, r[0].p, n)).length;
    area += (depth % 2 ? -1 : 1) * ringArea(r, n);
  }
  return area;
}
