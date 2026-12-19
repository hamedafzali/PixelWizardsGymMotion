import type { Cite, Q, Sex, StructureRecord } from "./schema.js";
import type { SourceId } from "./sources.js";

// Fat (DESIGN.md §7.5, AUDIT.md §5.4), as data only: subcutaneous depots,
// the thin areas that cap them, visceral fat, and the anatomical fat pads.
// Nothing here is geometry. `anatomy/fat.ts` turns it into a thickness field.
//
// Conventions
//   * Adiposity is `z`: standard deviations of the subcutaneous fat of adults
//     of that sex, 0 being the young-adult reference (the mean of the
//     Pérez-Chirinos et al. 2018 sample: men BMI about 24.3, women 22.0).
//   * A depot's thickness at z is  t0[sex] * exp(g[sex] * relative * z),
//     t0 being the thickness at the reference, g the log growth per SD
//     (ADIPOSITY_GROWTH) and `relative` how much faster or slower this depot
//     grows than the average one.
//   * Thickness is SINGLE subcutaneous fat thickness, skin excluded, metres.
//     Skinfolds are double folds including two skin layers: they are converted
//     with the ultrasound-on-skinfold regressions of Pérez-Chirinos et al.
//     2018 (SKINFOLD_TO_SUBCUTANEOUS below), never halved blindly.
//   * Every value is sourced (`measured` or `derived`), or `estimated` with the
//     basis said in the note. Nothing is invented: where no source was read,
//     the record says so.
//   * Regions are given by landmark names (reference/landmarks.ts) and
//     distances at the reference stature; the field scales them with the body.
//   * Directions are [lateral away from the midline, forwards, up] (so
//     [1,0,0] is the side facing out, [0,-1,0] the back).

const SINCE = 1;

/** A landmark name, or a point `[a, b, t]` a fraction t of the way from landmark a to landmark b. Sided landmarks resolve to the depot's side. */
export type FatPoint = string | readonly [string, string, number];
export type Dir3 = readonly [number, number, number];

/** Where on the body a structure lies. A capsule round the segment `from`–`to` (full weight within `core`, falling smoothly to zero over `reach`), optionally only on surfaces facing `dir`. Distances in metres at the reference stature. */
export interface FatPlace {
  from: FatPoint;
  to?: FatPoint;
  /** Exists on each side (the left and the right landmark variants are both used). */
  sided: boolean;
  core: number;
  reach: number;
  /** Surface-normal direction the region faces; the weight rises from 0 at normal·dir = lo to 1 at hi. */
  face?: { dir: Dir3; lo: number; hi: number };
  /** Thickness multiplier at `from` and at `to`: the profile along the region. */
  taper?: readonly [number, number];
}

/** Material, for contact compression and settling (§7.2, §7.7). */
export interface FatMaterial {
  /** Compressed over uncompressed thickness under load (0..1); lower is softer. */
  softness: number;
  /** The least it compresses to, as a fraction of its thickness. */
  minFraction: number;
  /** ...and in metres, whichever is more. */
  minAbsolute: number;
  /** Settling coefficient: the fraction of the sag it reaches per second under its own weight. */
  settle: number;
  /** kg/m³; reserved for dynamics (§7.7). */
  density: number;
  cite: Cite[];
}

const est = (note: string, src: SourceId = "authored"): Cite[] => [{ src, basis: "estimated", note }];

const MATERIAL_NOTE = "softness, minimum compression and settling are placeholders chosen so that fat compresses to about 55–75% under body-weight contact and never to nothing; to be set against contact-compression data when §7.2 is built";
const AT_DENSITY = "density 920 kg/m³ is the usual value for adipose tissue; ";
const material = (softness: number, minFraction: number, minAbsolute = 0.002, settle = 0.5, cite: Cite[] = est(AT_DENSITY + MATERIAL_NOTE)): FatMaterial => ({ softness, minFraction, minAbsolute, settle, density: 920, cite });

const mm = (v: number, cite: Cite[]): Q => ({ v: v / 1000, unit: "m", cite });

export interface DepotRecord extends StructureRecord {
  kind: "depot" | "fat-pad";
  name: string;
  place: FatPlace;
  /** Subcutaneous thickness at the reference adiposity, per sex. */
  thickness: Record<Sex, Q>;
  /** Growth with adiposity relative to the average depot (1): see ADIPOSITY_GROWTH. */
  growth: { relative: number; cite: Cite[] };
  material: FatMaterial;
  /** A placeholder for a structure built elsewhere (the breast, §8.4). */
  placeholder?: string;
}

export interface ThinAreaRecord extends StructureRecord {
  kind: "depot";
  name: string;
  place: FatPlace;
  /** The most fat there may be, at the reference adiposity, per sex. */
  cap: Record<Sex, Q>;
  /** Log growth of the cap per SD of adiposity (small: bone stays near the skin). */
  growth: { perSD: number; cite: Cite[] };
}

// ---- Growth with adiposity ---------------------------------------------------

const SHEN = (where: string): Cite => ({ src: "shen2009", where, basis: "derived", note: "ln(1 + SD / mean) of whole-body subcutaneous fat volume: the log change for a rise of one SD" });

/** Log growth of subcutaneous fat per SD of adiposity, averaged over depots (ln(1 + CV) of the adult SAT volume: men 6.9 / 16.5 L, women 11.1 / 23.7 L). */
export const ADIPOSITY_GROWTH: Record<Sex, Q> = {
  male: { v: Math.log(1 + 6.9 / 16.5), unit: "ratio", n: 164, cite: [SHEN("Table 1, adult males SAT")] },
  female: { v: Math.log(1 + 11.1 / 23.7), unit: "ratio", n: 188, cite: [SHEN("Table 1, adult females SAT")] },
};

const REL_SITE = (site: string, men: [number, number], rel: number): Cite[] => [{
  src: "perez-chirinos2018", where: "Table 3, ultrasound", basis: "derived",
  note: `${site}: ln(heavier men / leaner men) = ln(${men[1]} / ${men[0]}) = ${Math.log(men[1] / men[0]).toFixed(3)}, over the average of its six sites (0.374) = ${rel}; the groups' sum of six skinfolds is below / above 55 mm`,
}];
const REL_EST = (why: string): Cite[] => est(`no site data read; ${why}. Taken near 1 (the average)`);

// ---- Subcutaneous depots -----------------------------------------------------

const PC = (site: string, male: number, female: number, note: string): Record<Sex, Q> => {
  const where = `Table 3, ${site}, ultrasound mean (mm): men groups`;
  return {
    male: mm(male, [{ src: "perez-chirinos2018", where, basis: "derived", note: `${note}; the two male groups (n = 33 and 32) averaged by n` }]),
    female: mm(female, [{ src: "perez-chirinos2018", where: `Table 3, ${site}, ultrasound mean (mm): women group (n = 19)`, basis: "measured", note }]),
  };
};
const ESTT = (male: number, female: number, why: string): Record<Sex, Q> => ({ male: mm(male, est(why)), female: mm(female, est(why)) });

const FRONT: Dir3 = [0, 1, 0], BACK: Dir3 = [0, -1, 0], OUT: Dir3 = [1, 0, 0], IN: Dir3 = [-1, 0, 0], UP: Dir3 = [0, 0, 1], DOWN: Dir3 = [0, 0, -1];
const facing = (dir: Dir3, lo = 0.1, hi = 0.7) => ({ dir, lo, hi });

function depot(id: string, name: string, region: StructureRecord["region"], place: FatPlace, thickness: Record<Sex, Q>, growth: { relative: number; cite: Cite[] }, mat: FatMaterial, o: { approx?: string; placeholder?: string; kind?: "depot" | "fat-pad" } = {}): DepotRecord {
  return {
    id, kind: o.kind ?? "depot", name, region, layer: 9, place, thickness, growth, material: mat, since: SINCE,
    cite: [...thickness.male.cite, ...thickness.female.cite],
    ...(o.approx ? { approx: o.approx } : {}), ...(o.placeholder ? { placeholder: o.placeholder } : {}),
  };
}

const TRUNK = material(0.7, 0.4);
const LIMB = material(0.65, 0.4);
const FACE = material(0.8, 0.5, 0.003);
const GLUTEAL = material(0.6, 0.35, 0.004, 0.7);

const periumbilical = ["xiphisternale", "pubicSymphysis"] as const;
const along = (t: number): FatPoint => [periumbilical[0], periumbilical[1], t];

export const DEPOT_LIST: readonly DepotRecord[] = [
  depot("abdominal-periumbilical", "Abdomen, periumbilical", "abdomen",
    { from: along(0.5), to: along(0.62), sided: false, core: 0.09, reach: 0.07, face: facing(FRONT, -0.1, 0.5) },
    PC("abdominal", 7.3, 10.3, "abdominal site, skinfold 5 cm lateral to the navel; the umbilicus is a template feature (landmarks.ts), so the region sits between xiphisternale and the pubic symphysis"),
    { relative: 0.92, cite: REL_SITE("abdominal", [6.1, 8.6], 0.92) }, TRUNK),
  depot("abdominal-lower", "Abdomen, lower", "abdomen",
    { from: along(0.8), to: along(0.92), sided: false, core: 0.09, reach: 0.06, face: facing(FRONT, -0.1, 0.5) },
    {
      male: mm(9.5, est("1.3 x the periumbilical value: Müller et al. 2016 (Fig 3, one gymnast) has lower abdomen 8.30 mm over upper abdomen 4.26 mm, so lower is thicker; the ratio is ours and smaller than that single case")),
      female: mm(13.4, est("1.3 x the periumbilical value; see male")),
    },
    { relative: 1.1, cite: REL_EST("the lower abdomen is the classic late-filling depot") }, TRUNK,
    { approx: "ratio to the periumbilical depot is estimated from one athlete" }),
  depot("flank", "Flank and suprailiac", "abdomen",
    { from: "iliacCrest", to: ["iliacCrest", "tenthRib", 0.5], sided: true, core: 0.05, reach: 0.07, face: facing(OUT, 0.0, 0.6) },
    PC("iliac crest", 8.4, 8.8, "iliac crest skinfold site (suprailiac)"),
    { relative: 1.26, cite: REL_SITE("iliac crest", [6.5, 10.4], 1.26) }, TRUNK),
  depot("subscapular", "Subscapular", "back",
    { from: "scapulaInferiorAngle", to: ["scapulaInferiorAngle", "l4", 0.25], sided: true, core: 0.06, reach: 0.07, face: facing(BACK, 0.1, 0.7) },
    PC("subscapular", 6.3, 7.3, "subscapular site, below the inferior angle of the scapula"),
    { relative: 0.98, cite: REL_SITE("subscapular", [5.2, 7.5], 0.98) }, TRUNK),
  depot("lumbar-back", "Lower back (erector spinae)", "back",
    { from: "t12", to: "l4", sided: false, core: 0.08, reach: 0.07, face: facing(BACK, 0.1, 0.7) },
    ESTT(6.3, 7.3, "taken equal to the subscapular value (Müller et al. 2016, Fig 3, one gymnast: erector spinae 4.29 mm against abdomen 4.26 to 8.30 mm); no group value read"),
    { relative: 1, cite: REL_EST("back sites follow the subscapular rate") }, TRUNK),
  depot("gluteal", "Gluteal", "pelvis",
    { from: ["psis", "greaterTrochanter", 0.5], to: "ischialTuberosity", sided: true, core: 0.1, reach: 0.07, face: facing([0.3, -1, 0], -0.2, 0.7) },
    ESTT(16, 26, "estimated from the project's earlier envelope table (gluteus maximus 17 / 28 mm including 1.5 mm skin); no site value read"),
    { relative: 0.9, cite: REL_EST("gluteal fat is among the slower-growing depots in most series, not measured here") }, GLUTEAL,
    { approx: "no source read for the gluteal depot" }),
  depot("gluteofemoral", "Gluteofemoral (trochanteric)", "hip",
    { from: "greaterTrochanter", to: ["greaterTrochanter", "midThigh", 0.4], sided: true, core: 0.06, reach: 0.08, face: facing([1, -0.3, 0], 0.1, 0.6), taper: [1, 0.7] },
    ESTT(12, 22, "estimated: the landmark depth over the trochanter (landmarks.ts: 25 mm + 8 mm for women, including skin and muscle) less the fascia and muscle; women carry more here (DESIGN §7.5); no site value read"),
    { relative: 1.1, cite: REL_EST("the gynoid depot, which women carry more of") }, GLUTEAL,
    { approx: "no source read for the trochanteric depot" }),
  depot("breast-placeholder", "Chest wall over the breast (placeholder)", "chest",
    { from: ["tenthRib", "coracoid", 0.5], sided: true, core: 0.06, reach: 0.06, face: facing(FRONT, 0.1, 0.7) },
    ESTT(6, 9, "the fat over the pectoral fascia only; the project's earlier envelope table has pectoralis major 8 / 12 mm including skin"),
    { relative: 1, cite: REL_EST("a placeholder") }, TRUNK,
    { placeholder: "The breast is its own structure (DESIGN §8.4); this depot only keeps the chest wall's fat continuous until it is built", approx: "placeholder" }),
  depot("triceps", "Posterior arm (triceps)", "arm",
    { from: "deltoidTuberosity", to: "olecranon", sided: true, core: 0.045, reach: 0.04, face: facing(BACK, 0.1, 0.7), taper: [1, 0.85] },
    PC("triceps", 6.4, 11.2, "distal triceps site; the region spans the back of the upper arm"),
    { relative: 0.84, cite: REL_SITE("triceps", [5.4, 7.4], 0.84) }, LIMB),
  depot("thigh-anterior", "Front of the thigh", "thigh",
    { from: ["asis", "patellaSuperior", 0.4], to: ["asis", "patellaSuperior", 0.8], sided: true, core: 0.055, reach: 0.06, face: facing(FRONT, 0.1, 0.7) },
    PC("front thigh", 6.8, 11.1, "front thigh site, midway between the inguinal crease and the patella"),
    { relative: 0.95, cite: REL_SITE("front thigh", [5.6, 8.0], 0.95) }, LIMB),
  depot("thigh-medial", "Medial thigh", "thigh",
    { from: ["lesserTrochanter", "adductorTubercle", 0.1], to: ["lesserTrochanter", "adductorTubercle", 0.7], sided: true, core: 0.08, reach: 0.06, face: facing(IN, -0.2, 0.7) },
    ESTT(8.5, 14.5, "1.25 x the front-thigh value (Pérez-Chirinos et al. 2018) and close to the project's earlier envelope table (adductors 10 / 16 mm including skin); no medial-thigh site value read"),
    { relative: 1.1, cite: REL_EST("the inner thigh fills late and more in women") }, LIMB,
    { approx: "no source read for the medial thigh" }),
  depot("knee-medial", "Medial knee pad", "knee",
    { from: "medialFemoralEpicondyle", to: "tibialeMediale", sided: true, core: 0.035, reach: 0.04, face: facing(IN, 0.1, 0.7) },
    ESTT(6, 9.5, "estimated: the landmark depth over tibiale mediale is 6 mm base including skin and rises with adiposity (landmarks.ts); the medial knee fat pad is a known female-biased depot; no site value read"),
    { relative: 1.2, cite: REL_EST("the medial knee pad is among the first leg depots to enlarge") }, LIMB,
    { approx: "no source read for the medial knee pad" }),
  depot("calf", "Calf", "leg",
    { from: ["kneeCentre", "ankleCentre", 0.1], to: ["kneeCentre", "ankleCentre", 0.4], sided: true, core: 0.08, reach: 0.06, face: facing(BACK, 0.0, 0.6) },
    PC("medial calf", 5.2, 8.4, "medial calf site, at the maximal girth; used over the whole calf belly"),
    { relative: 1.04, cite: REL_SITE("medial calf", [4.2, 6.2], 1.04) }, LIMB),
  depot("submental", "Under the chin (submental)", "neck",
    { from: "menton", to: ["menton", "sternalNotch", 0.25], sided: false, core: 0.035, reach: 0.04, face: facing([0, 0.5, -1], 0.2, 0.7) },
    ESTT(6, 8, "estimated: Stephan & Simpson 2008 give soft-tissue depth over menton and below it, including muscle and skin; the fat share is ours; the table values were not read"),
    { relative: 1.15, cite: REL_EST("the double-chin depot grows faster than the face") }, FACE,
    { approx: "the T-table values (stephan-ttable) were not read" }),
  depot("cheek", "Face (cheek pad)", "head",
    { from: "zygion", to: "gonion", sided: true, core: 0.03, reach: 0.04, face: facing([1, 0.8, 0], 0.1, 0.6) },
    ESTT(6.5, 7.5, "estimated: the landmark depths over zygion (7 mm) and gonion (16 mm) in landmarks.ts are soft-tissue depths including muscle and skin, from rounded Stephan & Simpson values; table not read"),
    { relative: 0.45, cite: REL_EST("the face is thin and grows slowly (DESIGN §7.5)") }, FACE,
    { approx: "the T-table values (stephan-ttable) were not read; the buccal pad itself is in DEEP_PADS" }),
  depot("heel-pad", "Heel pad", "foot",
    { from: "heel", to: "calcanealTuberosity", sided: true, core: 0.035, reach: 0.035, face: facing(DOWN, 0.2, 0.7) },
    {
      male: mm(15.9, [{ src: "finnoff2015", where: "text: runners 13.8 mm uncompressed; earlier reference average 18 mm", basis: "derived", note: "mean of 13.8 and 18; a fibro-fatty cushion only loosely tied to body fat" }]),
      female: mm(15.9, [{ src: "finnoff2015", where: "text: runners 13.8 mm uncompressed; earlier reference average 18 mm", basis: "derived", note: "mean of 13.8 and 18; no sex difference read" }]),
    },
    { relative: 0.3, cite: REL_EST("a heel pad changes little with body fat") },
    material(0.52, 0.45, 0.006, 0.3, [{ src: "finnoff2015", where: "text: compressibility index 0.51 / 0.53 (reference range 0.45–0.75)", basis: "measured", note: "softness = compressibility index; density 920 kg/m³ is the usual value for adipose tissue" }]),
    { kind: "fat-pad" }),
  depot("plantar-pad", "Sole pad (under the metatarsal heads)", "foot",
    { from: "firstMetatarsalHead", to: "fifthMetatarsalHead", sided: true, core: 0.03, reach: 0.035, face: facing(DOWN, 0.2, 0.7) },
    {
      male: mm(7.0, [{ src: "sanchez2025", where: "by sex table, mean of the 1st–5th metatarsal heads, men", basis: "derived", note: "(7.0 + 7.5 + 7.3 + 7.1 + 6.0) / 5; ultrasound, non-weight-bearing" }]),
      female: mm(6.3, [{ src: "sanchez2025", where: "by sex table, mean of the 1st–5th metatarsal heads, women", basis: "derived", note: "(6.2 + 6.8 + 6.5 + 6.5 + 5.6) / 5; ultrasound, non-weight-bearing" }]),
    },
    { relative: 0.3, cite: REL_EST("the study relates it to BMI, but its slope was not read; kept low") },
    material(0.6, 0.45, 0.004, 0.3),
    { kind: "fat-pad" }),
];

export const DEPOTS: Readonly<Record<string, DepotRecord>> = Object.fromEntries(DEPOT_LIST.map((d) => [d.id, d]));

// ---- Thin areas: capped, so bony landmarks stay visible ------------------------

const CAPNOTE = (id: string, male: number, female: number, why: string) => ({ male: mm(male, est(why)), female: mm(female, est(why)) });
function thin(id: string, name: string, region: StructureRecord["region"], place: FatPlace, male: number, female: number, why: string): ThinAreaRecord {
  const cap = CAPNOTE(id, male, female, why);
  return { id, kind: "depot", name, region, layer: 9, place, cap, growth: { perSD: 0.12, cite: est("bone sits just under the skin; the cap rises only slightly with adiposity (DESIGN §7.5: thin areas stay thin)") }, cite: [...cap.male.cite], since: SINCE, approx: "cap values are estimates (no site series read)" };
}
const LM = "the landmark soft-tissue depth in landmarks.ts (a few mm over palpable bone in lean adults), less 1–1.5 mm of skin";

export const THIN_LIST: readonly ThinAreaRecord[] = [
  thin("hand-dorsum", "Back of the hand", "hand", { from: "wristCentre", to: "dactylion", sided: true, core: 0.045, reach: 0.03 }, 2.5, 3, "the project's earlier envelope table (hand 2.5 / 3 mm including skin)"),
  thin("foot-dorsum", "Top of the foot", "foot", { from: ["heel", "toeTip", 0.45], to: ["heel", "toeTip", 0.95], sided: true, core: 0.06, reach: 0.03, face: facing(UP, 0.3, 0.8) }, 3, 4, "the project's earlier envelope table (foot 3 / 4 mm including skin)"),
  thin("shin", "Shin", "leg", { from: "tibialTuberosity", to: "ankleCentre", sided: true, core: 0.03, reach: 0.035, face: facing([-0.4, 1, 0], 0.2, 0.7) }, 3.5, 4, "the project's earlier envelope table (shin 3 / 4 mm including skin)"),
  thin("patella", "Over the patella", "knee", { from: "patellaSuperior", to: "patellaApex", sided: true, core: 0.025, reach: 0.03, face: facing(FRONT, 0.2, 0.7) }, 4, 5, LM),
  thin("olecranon", "Point of the elbow", "arm", { from: "olecranon", sided: true, core: 0.025, reach: 0.03, face: facing(BACK, 0.0, 0.6) }, 3, 3.5, LM),
  thin("malleolus-lateral", "Lateral malleolus", "leg", { from: "lateralMalleolus", sided: true, core: 0.025, reach: 0.03, face: facing(OUT, 0.2, 0.7) }, 4, 4, LM),
  thin("malleolus-medial", "Medial malleolus", "leg", { from: "medialMalleolus", sided: true, core: 0.025, reach: 0.03, face: facing(IN, 0.2, 0.7) }, 3, 3.5, LM),
  thin("sternum", "Sternum", "chest", { from: "sternalAngle", to: "xiphisternale", sided: false, core: 0.035, reach: 0.03, face: facing(FRONT, 0.3, 0.8) }, 5, 5.5, LM),
  thin("scalp", "Scalp", "head", { from: "vertex", to: "opisthocranion", sided: false, core: 0.07, reach: 0.04, face: facing([0, -0.3, 1], -0.2, 0.4) }, 4, 4.5, "the landmark depth at the vertex (5.5 mm in landmarks.ts, from rounded Stephan & Simpson values, table not read), less skin"),
];

export const THIN: Readonly<Record<string, ThinAreaRecord>> = Object.fromEntries(THIN_LIST.map((d) => [d.id, d]));

/** The fat in the rest of the body, where no depot or cap is: one background thickness per sex, tuned (see the report) against whole-body subcutaneous volume. */
export const BACKGROUND: { thickness: Record<Sex, Q>; growth: { relative: number; cite: Cite[] }; material: FatMaterial } = {
  thickness: {
    male: mm(7, est("tuned so the reference man's subcutaneous volume over the skin surface matches the adult mean (Shen et al. 2009) once the depots are in; see the report")),
    female: mm(8, est("tuned so the reference woman's subcutaneous volume matches the adult mean (Shen et al. 2009); see the report")),
  },
  growth: { relative: 1, cite: REL_EST("the average growth rate by construction") },
  material: LIMB,
};

// ---- Visceral fat -----------------------------------------------------------------

const SHEN_VAT = (where: string, note: string): Cite => ({ src: "shen2009", where, basis: "derived", note });
export interface VisceralRecord extends StructureRecord {
  kind: "depot";
  name: string;
  /** The abdominal wall it pushes out. */
  place: FatPlace;
  /** Volume at the reference adiposity, m³. */
  volume: Record<Sex, Q>;
  /** Log growth of its volume per SD of adiposity. */
  growth: Record<Sex, Q>;
  /** The wall area the extra volume is spread over, m²: front and sides of the abdomen. */
  wallArea: Q;
  /** How much of the push goes to depth (front to back) rather than breadth: the waist grows deeper far more than it widens. */
  depthShare: Q;
}

const VOLUME = (male: number, female: number): Record<Sex, Q> => {
  const note = (sex: Sex, mean: number, bmi: number, z: number) => `Shen et al. 2009 adult mean ${mean} L at BMI ${bmi}, brought back to the reference (z = 0) by exp(-g * ${z}), where z is that sample's BMI above the reference over its BMI SD`;
  return {
    male: { v: male / 1e6, unit: "m3", cite: [SHEN_VAT("Table 1, adult males VAT 2.1 L, BMI 25.6", note("male", 2.1, 25.6, (25.6 - 24.3) / 3.7))] },
    female: { v: female / 1e6, unit: "m3", cite: [SHEN_VAT("Table 1, adult females VAT 1.4 L, BMI 25.5", note("female", 1.4, 25.5, (25.5 - 22.0) / 5.4))] },
  };
};
const G_VAT = (sd: number, mean: number, which: string): Q => ({ v: Math.log(1 + sd / mean), unit: "ratio", cite: [SHEN_VAT(`Table 1, adult ${which} VAT (SD ${sd} over mean ${mean} L)`, "ln(1 + SD / mean): the log change for one SD of visceral volume; an upper bound for its change per SD of subcutaneous adiposity")] });

export const VISCERAL: VisceralRecord = {
  id: "visceral", kind: "depot", name: "Visceral fat", region: "abdomen", layer: 3,
  place: { from: along(0.35), to: along(0.9), sided: false, core: 0.11, reach: 0.09, face: facing(FRONT, -0.3, 0.5) },
  // 2.1 L x exp(-0.62 * 0.35) = 1.69 L ; 1.4 L x exp(-0.62 * 0.65) = 0.94 L
  volume: VOLUME(1690, 940),
  growth: { male: G_VAT(1.8, 2.1, "males"), female: G_VAT(1.2, 1.4, "females") },
  wallArea: { v: 0.12, unit: "m2", cite: est("about 40 cm round the waist (front 60%) by 25 cm from xiphoid to pubis, as the area the extra volume pushes against") },
  depthShare: { v: 0.8, unit: "ratio", cite: est("DESIGN §7.5: visceral fat changes waist depth more than breadth; the 80:20 split is ours, to be checked against waist depth and breadth data") },
  cite: est("see the fields"),
  since: SINCE,
  approx: "wall area and the depth share are estimates; the volume itself is sourced",
};

// ---- Anatomical fat pads: filler, not adiposity ------------------------------------

export interface DeepPadRecord extends StructureRecord {
  kind: "fat-pad";
  name: string;
  sided: boolean;
  /** Centre: a landmark point plus an offset [lateral away from midline, forwards, up] in metres at the reference stature. */
  centre: FatPoint;
  offset: Dir3;
  /** Ellipsoid semi-axes [lateral, forwards, up], metres at the reference stature, at the reference adiposity (men; women use `femaleScale`). */
  radii: Dir3;
  femaleScale: number;
  /** Log growth of every axis per SD of adiposity. */
  growth: number;
  /** Why it exists: what gap it keeps from becoming a pit (§4.5). */
  fills: string;
}

const pad = (id: string, name: string, region: StructureRecord["region"], sided: boolean, centre: FatPoint, offset: Dir3, radii: Dir3, fills: string, why: string, o: { femaleScale?: number; growth?: number } = {}): DeepPadRecord =>
  ({ id, kind: "fat-pad", name, region, layer: 1, sided, centre, offset, radii, femaleScale: o.femaleScale ?? 0.92, growth: o.growth ?? 0.08, fills, cite: est(`${why}; no dimension read from a source; the ellipsoid sizes are our reading of anatomical-atlas proportions`), since: SINCE, approx: "ellipsoid sizes estimated" });

export const DEEP_PADS: readonly DeepPadRecord[] = [
  pad("infrapatellar", "Infrapatellar (Hoffa's) pad", "knee", true, ["patellaApex", "tibialTuberosity", 0.5], [0, -0.012, 0], [0.02, 0.012, 0.022], "the space behind the patellar ligament between patella, tibia and femoral condyles", "behind the patellar ligament, below the patella"),
  pad("suprapatellar", "Suprapatellar (quadriceps) pad", "knee", true, ["patellaSuperior", "lineaAspera", 0.08], [0, -0.01, 0], [0.025, 0.008, 0.015], "the space above the patella behind the quadriceps tendon", "behind the quadriceps tendon, above the patella"),
  pad("popliteal", "Popliteal fossa fat", "knee", true, "kneeCentre", [0, -0.04, 0], [0.03, 0.03, 0.05], "the diamond behind the knee, around the neurovascular bundle", "behind the knee"),
  pad("axillary", "Axillary fat", "shoulder", true, "shoulderCentre", [-0.03, 0, -0.07], [0.03, 0.035, 0.05], "the armpit hollow below the shoulder joint", "in the axilla, below the shoulder joint"),
  pad("buccal", "Buccal fat pad", "head", true, ["zygion", "gonion", 0.5], [0, 0.025, 0], [0.018, 0.018, 0.018], "the hollow of the cheek between masseter and buccinator", "in the cheek, in front of the masseter", { growth: 0.1 }),
  pad("ischioanal", "Ischioanal fossa fat", "pelvis", true, "ischialTuberosity", [-0.035, 0.0, 0.02], [0.025, 0.04, 0.03], "the pyramid beside the anus below the pelvic floor", "beside the anal canal, medial to the ischial tuberosity"),
];

export const FAT_STRUCTURES: readonly StructureRecord[] = [...DEPOT_LIST, ...THIN_LIST, VISCERAL, ...DEEP_PADS];

/** The skinfold-to-subcutaneous-thickness conversion (Pérez-Chirinos et al. 2018, Table 3, all participants, ultrasound = a * skinfold + b, mm); a skinfold is a double fold including two layers of skin. */
export const SKINFOLD_TO_SUBCUTANEOUS: Readonly<Record<string, { a: number; b: number; cite: Cite }>> = Object.fromEntries(
  ([["triceps", 0.445, 2.715], ["subscapular", 0.217, 4.186], ["iliac crest", 0.346, 3.617], ["abdominal", 0.14, 5.704], ["front thigh", 0.294, 3.347], ["medial calf", 0.426, 2.368]] as const).map(([k, a, b]) => [k, { a, b, cite: { src: "perez-chirinos2018" as SourceId, where: `Table 3, ${k}, regression of ultrasound on skinfold, all 84 participants`, basis: "measured" as const, note: "agreement is poor (Lin's concordance -0.009 to 0.646); this is a population-level conversion only" } }]),
);
