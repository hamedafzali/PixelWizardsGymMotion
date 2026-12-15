import type { V3 } from "../../types.js";
import type { MuscleField } from "../muscle/fascicles.js";
import type { Obstacles } from "../muscle/obstacles.js";
import type { Solid } from "../muscle/solid.js";

// Muscle thickness against published in-vivo measurements (Phase 3, Decision C; GATE.md §0.10). A sourced check of
// whether a muscle is too thick, which the skin classification cannot tell (a muscle too thick everywhere has no
// local bulge). Each reference is one cohort's B-mode ultrasound thickness at a stated site, superficial to deep
// aponeurosis. Only the cohort's own summary numbers are used, as published.
//
// Scaling to a body (authored, not sourced): thickness is taken to scale with stature, the cohort's mean stature to
// the body's. The limit is the scaled mean + 2 SD. Ultrasound probes press the tissue a little and the model is
// measured unloaded, so the limit leans in the model's favour.

export interface ThicknessReference {
  /** Field id. */
  muscle: string;
  /** The probe site: this fraction of the way between two landmarks (names without the L/R suffix). */
  site: { from: string; to: string; at: number };
  sex: "male" | "female" | "mixed";
  /** Thickness, m: cohort mean, SD, and range where published. */
  mean: number;
  sd: number;
  range?: [number, number];
  n: number;
  /** The cohort's mean stature, m. */
  stature: number;
  population: string;
  method: string;
  source: string;
  licence: string;
}

export const THICKNESS_REFERENCES: readonly ThicknessReference[] = [
  {
    muscle: "vastus-lateralis", site: { from: "greaterTrochanter", to: "lateralFemoralEpicondyle", at: 0.5 }, sex: "male",
    mean: 0.0219, sd: 0.0039, range: [0.0165, 0.0324], n: 32, stature: 1.767,
    population: "healthy men aged 18–29 (mean 21.8 ± 2.2 y), 176.7 ± 7.6 cm, 73.7 ± 10.2 kg; Leeds, UK",
    method: "B-mode ultrasound, 5 cm linear probe, dominant leg, supine, knee extended and relaxed; thickness between the superficial and deep aponeuroses at 50 % of the muscle's marked length",
    source: "Jacob I, Johnson MI, Jones G, Jones A, Francis P. BMC Geriatrics 2022;22:538, Table 2. doi:10.1186/s12877-022-03183-4 (PMC9241209)",
    licence: "CC BY 4.0",
  },
  {
    muscle: "vastus-lateralis", site: { from: "greaterTrochanter", to: "lateralFemoralEpicondyle", at: 0.5 }, sex: "female",
    mean: 0.0193, sd: 0.0025, range: [0.0144, 0.0266], n: 41, stature: 1.661,
    population: "healthy women aged 18–29 (mean 20.6 ± 1.2 y), 166.1 ± 7.9 cm, 64.9 ± 8.6 kg; Leeds, UK",
    method: "as for the men",
    source: "Jacob et al. 2022, as above, Table 2",
    licence: "CC BY 4.0",
  },
  {
    muscle: "gluteus-medius", site: { from: "iliacCrest", to: "greaterTrochanter", at: 0.5 }, sex: "mixed",
    mean: 0.028, sd: 0.006, n: 20, stature: 1.7,
    population: "young adults, 15 women and 5 men, 28.7 ± 4.9 y, 1.7 ± 0.1 m, 69.7 ± 16.9 kg; USA",
    method: "B-mode ultrasound, 38 mm linear probe, dominant leg, side-lying, relaxed (EMG-checked); probe along the muscle at 50 % of iliac crest to greater trochanter (SENIAM site); thickness between the superficial and deep aponeuroses",
    source: "Lanza MB, Rock K, Marchese V, Gray VL, Addison O. Musculoskeletal Science and Practice 2022;62:102612, Table 1. doi:10.1016/j.msksp.2022.102612 (PMC9742124, author manuscript)",
    licence: "PMC author manuscript: available for text mining and fair use; only the summary numbers are used here, with citation",
  },
];

/** The limit for a body of `stature` m: the reference's mean + 2 SD, scaled by stature. */
export function thicknessLimit(ref: ThicknessReference, stature: number): number {
  return ((ref.mean + 2 * ref.sd) * stature) / ref.stature;
}

export interface Thickness {
  /** The longest run inside the muscle along the probe ray (from outside, along -out, to the bone), m. */
  probe: number;
  /** The muscle's own thickness (2 × half, normal to its mid-surface) at its node nearest the probe run's middle, m. */
  normal: number;
  /** How far that node is from the run's middle, m. */
  off: number;
}

/**
 * The muscle's thickness at `site`, as a probe on the skin over it would see it: along a ray from `out` (unit, away
 * from the body) in through the site to the bone.
 */
export function thicknessAt(f: MuscleField, s: Solid, site: V3, out: V3, bones: Obstacles, step = 0.0005): Thickness {
  let run = 0, best = 0, start = 0, mid: V3 | null = null;
  for (let r = 0.2; r >= -0.1; r -= step) {
    const q: V3 = [site[0] + out[0] * r, site[1] + out[1] * r, site[2] + out[2] * r];
    if (s.inside(q[0], q[1], q[2])) {
      if (!run) start = r;
      run += step;
      if (run > best) { best = run; const c = (start + r) / 2; mid = [site[0] + out[0] * c, site[1] + out[1] * c, site[2] + out[2] * c]; }
    } else run = 0;
    if (bones.dist(q[0], q[1], q[2]) < 0) break;
  }
  let near = Infinity, normal = 0;
  if (mid) for (let n = 0; n < f.half.length; n++) {
    const d = (f.mid[3 * n] - mid[0]) ** 2 + (f.mid[3 * n + 1] - mid[1]) ** 2 + (f.mid[3 * n + 2] - mid[2]) ** 2;
    if (d < near) { near = d; normal = 2 * f.half[n]; }
  }
  return { probe: best, normal, off: Math.sqrt(near) };
}
