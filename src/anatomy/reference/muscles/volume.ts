import type { Q } from "../schema.js";

// What the generators need to size a muscle when its record gives force and
// fibre length but no volume, or nothing at all (DESIGN.md §3.2), and the stature
// a source's volumes belong to.

/**
 * Specific tension by source: the models give max isometric force = PCSA × this, so
 * PCSA = force ÷ this, and volume = PCSA × optimal fibre length.
 */
export const SPECIFIC_TENSION: Record<string, Q> = {
  "opensim-arm26": { v: 140e4, unit: "N", cite: [{ src: "opensim-arm26", where: "Holzbaur et al. 2005, methods: specific tension 140 N/cm² for the elbow and shoulder muscles", basis: "derived", note: "N per m²; to verify against the paper's text (F39)" }] },
};

/**
 * The stature each source's volumes belong to, by the source a volume (or the force it comes from) cites. Volumes
 * scale with stature cubed until the variation model (Phase 5).
 */
export const STATURE: Record<string, Q> = {
  miller2024: { v: 1.78, unit: "m", cite: [{ src: "miller2024", where: "Table 1, height: male sprinters 1.78 ± 0.06 m (n = 31)", basis: "measured" }] },
  "opensim-arm26": { v: 1.7, unit: "m", cite: [{ src: "authored", basis: "estimated", note: "the 1.70 m the arm volumes were scaled from before F15, kept so they are unchanged; Holzbaur 2005's model stature is to verify (F39)" }] },
};
const est = (v: number, note: string): Q => ({ v, unit: "m", cite: [{ src: "authored", basis: "estimated", note }] });
const WHY = "mean belly thickness on the reference body, chosen by eye against atlas cross-sections until Holzbaur 2007 (volumes) is in hand";

/**
 * Mean belly thickness for muscles whose records have no architecture numbers yet
 * (the shoulder, chest and back), by record id; `*<architecture>` is the fallback.
 * Estimates, ours, flagged on every field built from them.
 */
export const ESTIMATED_THICKNESS: Record<string, Q> = {
  deltoid: est(0.021, WHY), "pectoralis-major": est(0.017, WHY), "pectoralis-minor": est(0.008, WHY), "latissimus-dorsi": est(0.008, WHY),
  trapezius: est(0.007, WHY), "serratus-anterior": est(0.006, WHY), rhomboids: est(0.007, WHY), supraspinatus: est(0.014, WHY), infraspinatus: est(0.013, WHY),
  subscapularis: est(0.013, WHY), "teres-major": est(0.02, WHY), "erector-spinae": est(0.022, WHY), multifidus: est(0.02, WHY), "quadratus-lumborum": est(0.012, WHY),
  "*flat": est(0.007, WHY), "*convergent": est(0.012, WHY), "*fusiform": est(0.014, WHY), "*strap": est(0.008, WHY), "*unipennate": est(0.014, WHY), "*bipennate": est(0.014, WHY), "*multipennate": est(0.016, WHY),
};
