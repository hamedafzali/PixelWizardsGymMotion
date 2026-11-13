import type { MeasureId } from "../reference/populations/measures.js";
import type { Population } from "../reference/populations/population.js";
import type { Sex } from "../reference/schema.js";

// Anthropometric validation (DESIGN.md §11.2): do a body's measurements match
// the population? Each measure is scored against the population conditioned on
// what the body was built from (stature, say), so a tall body isn't marked
// down for long bones: z = (measured − conditional mean) / conditional SD.

/** z-scores of measured values given the known ones. Known measures themselves score 0. */
export function zScores(pop: Population, sex: Sex, known: Partial<Record<MeasureId, number>>, measured: Partial<Record<MeasureId, number>>): Partial<Record<MeasureId, number>> {
  const c = pop.conditional(sex, known);
  const out: Partial<Record<MeasureId, number>> = {};
  for (const [m, v] of Object.entries(measured) as [MeasureId, number][]) {
    if (known[m] !== undefined) out[m] = 0;
    else out[m] = (v - c.mean[m]) / c.sd[m];
  }
  return out;
}

/** The measures more than `limit` SD from the population (±1 SD for the presets, §11.2). */
export function outside(z: Partial<Record<MeasureId, number>>, limit = 1): MeasureId[] {
  return (Object.entries(z) as [MeasureId, number][]).filter(([, v]) => Math.abs(v) > limit).map(([m]) => m);
}

/**
 * Independence (§8.3): changing one axis of a body leaves measures that axis doesn't
 * own unchanged. Returns the measures that moved by more than `tolerance` (metres).
 */
export function dependents(before: Partial<Record<MeasureId, number>>, after: Partial<Record<MeasureId, number>>, owned: readonly MeasureId[], tolerance = 0.002): MeasureId[] {
  return (Object.keys(before) as MeasureId[]).filter((m) => !owned.includes(m) && after[m] !== undefined && Math.abs(after[m]! - before[m]!) > tolerance);
}
