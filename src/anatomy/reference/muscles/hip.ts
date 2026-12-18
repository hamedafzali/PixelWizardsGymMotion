import { area, assist, btw, grays, line, lm, miller, millerByWardMass, point, prime, pt, SINCE, ward } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The hip (DESIGN.md §3.3). Gray's Anatomy, 42nd ed., chapter 80 (pelvic girdle,
// gluteal region and thigh). Volumes from Miller 2024 (male sprinters), fibre length
// and pennation from Ward 2009 (F15). The gluteal parts follow the bundles of the Delp
// lower-limb models, numbered superior to inferior (maximus) and anterior to posterior
// (medius, minimus); the sources give each gluteal muscle whole, so its numbers sit on
// the record's `whole` and the builder shares the volume across the parts.

const cite = grays("ch. 80, gluteal region");
const BUNDLES = "parts follow the Delp models' bundles (superior/anterior … inferior/posterior); the bundles' boundaries on the bone are ours; the sources give the muscle whole, and its volume is shared across the parts by their attachment edges";

export const HIP: MuscleRecord[] = [
  {
    id: "gluteus-maximus", kind: "muscle", continuous: true, name: "Gluteus maximus", region: "hip", compartment: "gluteal-superficial", layer: 1, sided: true, cite, since: SINCE, approx: BUNDLES,
    whole: { ...ward("glmax"), ...miller("gluteus maximus") },
    parts: [
      {
        id: "superior", arch: { type: "flat" },
        origin: [line("pelvis", [btw("psis", "iliacCrest", 0.3, [0, -0.004, 0]), lm("psis", [0.00616, 0.00599, -0.00072])], "fleshy", "ilium behind the posterior gluteal line and the iliac crest above it")],
        insertion: [point("shin", lm("gerdyTubercle"), "aponeurosis", "the iliotibial tract, to Gerdy's tubercle")],
      },
      {
        id: "middle", arch: { type: "flat" },
        origin: [line("pelvis", [lm("psis", [-0.004, -0.012, 0]), pt(0.02023, 0.03045, -0.07886)], "fleshy", "the thoracolumbar fascia and the back of the sacrum")],
        insertion: [point("shin", lm("gerdyTubercle"), "aponeurosis", "the iliotibial tract"), line("thigh", [pt(0.05, 0.06, -0.022), pt(0.0356, 0.09, -0.0161)], "tendon", "the upper gluteal tuberosity, deep fibres")],
      },
      {
        id: "inferior", arch: { type: "flat" },
        origin: [line("pelvis", [pt(0.02, -0.03, -0.096), lm("coccyx", [0.008, 0.008, 0])], "fleshy", "the lower sacrum and the side of the coccyx"), point("pelvis", pt(0.05, -0.06, -0.07), "aponeurosis", "the sacrotuberous ligament")],
        insertion: [line("thigh", [pt(0.0356, 0.09, -0.0161), pt(0.0296, 0.12, -0.0093)], "tendon", "the gluteal tuberosity")],
      },
    ],
    relations: [{ kind: "blends-with", with: "tensor-fasciae-latae" }],
    activation: { group: "glutes", actions: [prime("hip", "flex", -1), prime("hip", "turn", 1), assist("hip", "abduct", 1, ["superior"]), assist("hip", "abduct", -1, ["inferior"])] },
  },
  {
    id: "gluteus-medius", kind: "muscle", continuous: true, name: "Gluteus medius", region: "hip", compartment: "gluteal-intermediate", layer: 1, sided: true, cite, since: SINCE, approx: BUNDLES,
    whole: { ...ward("glmed"), ...miller("gluteus medius") },
    parts: [
      {
        id: "anterior", arch: { type: "convergent" },
        origin: [area("pelvis", [btw("asis", "iliacCrest", 0.5, [-0.004, 0, 0]), pt(0.14, 0.1, 0.02), pt(0.13779, 0.06969, 0.01993)], "fleshy", "outer ilium below the crest's front, above the anterior gluteal line")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.002, -0.004, 0.008]), "tendon", "front of the greater trochanter's lateral surface")],
      },
      {
        id: "middle", arch: { type: "convergent" },
        origin: [area("pelvis", [lm("iliacCrest", [0.0056, -0.009, -0.0017]), pt(0.144, 0.1, -0.02), pt(0.13, 0.07, -0.02)], "fleshy", "outer ilium between the gluteal lines, below the crest")],
        insertion: [point("thigh", lm("greaterTrochanter"), "tendon", "the oblique ridge on the greater trochanter's lateral surface")],
      },
      {
        id: "posterior", arch: { type: "convergent" },
        origin: [area("pelvis", [btw("psis", "iliacCrest", 0.6), pt(0.118, 0.1, -0.06), pt(0.107, 0.07, -0.06)], "fleshy", "outer ilium in front of the posterior gluteal line")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.004, -0.006, -0.008]), "tendon", "back of the greater trochanter's upper lateral surface")],
      },
    ],
    relations: [{ kind: "deep-to", of: "gluteus-maximus" }],
    activation: { group: "abductors", actions: [prime("hip", "abduct", 1), assist("hip", "turn", -1, ["anterior"]), assist("hip", "flex", 1, ["anterior"]), assist("hip", "turn", 1, ["posterior"]), assist("hip", "flex", -1, ["posterior"])] },
  },
  {
    id: "gluteus-minimus", kind: "muscle", continuous: true, name: "Gluteus minimus", region: "hip", compartment: "gluteal-deep", layer: 1, sided: true, cite, since: SINCE,
    approx: `${BUNDLES}; PENDING fibre length and pennation: Ward 2009 doesn't give gluteus minimus (volume from Miller 2024)`,
    whole: miller("gluteus minimus"),
    parts: [
      {
        id: "anterior", arch: { type: "convergent" },
        origin: [line("pelvis", [pt(0.12472, 0.03962, 0.0199), pt(0.112, 0.00952, 0.01998)], "fleshy", "outer ilium between the anterior and inferior gluteal lines, front")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.01, -0.006, 0.016]), "tendon", "anterolateral ridge of the greater trochanter")],
      },
      {
        id: "middle", arch: { type: "convergent" },
        origin: [line("pelvis", [pt(0.11572, 0.03965, -0.02027), pt(0.105, 0.01, -0.02)], "fleshy", "outer ilium between the anterior and inferior gluteal lines")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.00928, -0.00651, 0.01504]), "tendon", "anterolateral ridge of the greater trochanter")],
      },
      {
        id: "posterior", arch: { type: "convergent" },
        origin: [line("pelvis", [pt(0.09257, 0.03971, -0.06042), pt(0.08063, 0.00976, -0.06038)], "fleshy", "outer ilium between the anterior and inferior gluteal lines, back, to the greater sciatic notch")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.0081, -0.0072, 0.0143]), "tendon", "anterolateral ridge of the greater trochanter")],
      },
    ],
    relations: [{ kind: "deep-to", of: "gluteus-medius" }],
    activation: { group: "abductors", actions: [prime("hip", "abduct", 1), assist("hip", "turn", -1, ["anterior"])] },
  },
  {
    id: "tensor-fasciae-latae", kind: "muscle", name: "Tensor fasciae latae", region: "hip", compartment: "gluteal-intermediate", layer: 2, sided: true, cite, since: SINCE,
    approx: "PENDING fibre length and pennation: Ward 2009 doesn't give the tensor fasciae latae (volume from Miller 2024)",
    parts: [{
      id: "tensor-fasciae-latae", arch: { type: "fusiform" }, ...miller("tensor fasciae latae"), tendon: { distal: { shape: "sheet" } },
      origin: [line("pelvis", [lm("asis", [0.00527, 0.0001, -0.00341]), btw("asis", "iliacCrest", 0.3, [0.00798, -0.00167, 0.00006])], "tendon", "outer lip of the iliac crest's front and the ASIS")],
      insertion: [point("shin", lm("gerdyTubercle"), "aponeurosis", "the iliotibial tract, to Gerdy's tubercle")],
    }],
    relations: [],
    activation: { group: "abductors", actions: [assist("hip", "flex", 1), assist("hip", "abduct", 1), assist("hip", "turn", -1)] },
  },
  {
    id: "piriformis", kind: "muscle", name: "Piriformis", region: "hip", compartment: "gluteal-deep", layer: 1, sided: true, cite, since: SINCE,
    approx: "PENDING all numbers: neither Miller 2024 nor Ward 2009 gives the piriformis; its belly uses the estimated thickness (volume.ts)",
    parts: [{
      id: "piriformis", arch: { type: "convergent" }, tendon: { distal: { shape: "cord" } },
      origin: [area("pelvis", [pt(0.02, 0.03, -0.056), pt(0.02034, -0.0004, -0.07212), pt(0.035, 0.015, -0.065)], "fleshy", "front of the sacrum between the second to fourth sacral foramina")],
      insertion: [point("thigh", lm("greaterTrochanter", [-0.0085, -0.0164, -0.0057]), "tendon", "upper border of the greater trochanter")],
    }],
    relations: [{ kind: "deep-to", of: "gluteus-maximus" }],
    activation: { group: "glutes", actions: [prime("hip", "turn", 1), assist("hip", "abduct", 1)] },
  },
  {
    id: "short-rotators", kind: "muscle", name: "Short lateral rotators (gemelli, obturator internus, quadratus femoris)", region: "hip", compartment: "gluteal-deep", layer: 1, sided: true, cite, since: SINCE,
    approx: "grouped as DESIGN.md §3.3 allows; no architecture numbers (PENDING: neither Miller 2024 nor Ward 2009 gives them); obturator externus is left for the thigh's medial side",
    parts: [
      {
        id: "superior-gemellus", arch: { type: "fusiform" },
        origin: [point("pelvis", pt(0.063, -0.045, -0.055), "fleshy", "the ischial spine")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.018, -0.004, -0.01]), "tendon", "medial greater trochanter, with obturator internus")],
      },
      {
        id: "obturator-internus", arch: { type: "convergent" }, tendon: { distal: { shape: "cord" } },
        origin: [area("pelvis", [pt(0.0466, -0.0319, 0.0101), pt(0.04, -0.07, 0.029), pt(0.05818, -0.06896, -0.01083)], "fleshy", "inner surface of the obturator membrane and the bone around it")],
        insertion: [point("thigh", pt(0.0492, 0.0045, -0.027), "tendon", "medial greater trochanter, above the trochanteric fossa")],
      },
      {
        id: "inferior-gemellus", arch: { type: "fusiform" },
        origin: [point("pelvis", lm("ischialTuberosity", [-0.005, 0.0271, 0.0102]), "fleshy", "upper part of the ischial tuberosity")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.018, -0.002, -0.012]), "tendon", "medial greater trochanter, with obturator internus")],
      },
      {
        id: "quadratus-femoris", arch: { type: "flat" },
        origin: [point("pelvis", lm("ischialTuberosity", [0.01317, 0.00913, 0.0117]), "fleshy", "lateral border of the ischial tuberosity")],
        insertion: [point("thigh", pt(0.04439, 0.03578, -0.02617), "fleshy", "quadrate tubercle on the intertrochanteric crest")],
      },
    ],
    relations: [{ kind: "deep-to", of: "gluteus-maximus" }],
    activation: { group: "glutes", actions: [prime("hip", "turn", 1)] },
  },
  {
    id: "iliopsoas", kind: "muscle", name: "Iliopsoas", region: "hip", compartment: "iliac", layer: 1, sided: true, cite: grays("ch. 80, iliac region; ch. 62, posterior abdominal wall"), since: SINCE,
    approx: "psoas origin written on the lumbar spine only; its T12 slip is left out",
    parts: [
      {
        id: "psoas", arch: { type: "fusiform" }, ...ward("psoas"), ...millerByWardMass("iliopsoas", "psoas", ["psoas", "iliacus"], "derived"), tendon: { distal: { shape: "band" } },
        origin: [line("lumbar", [pt(0.0152, 0.1986, -0.0278), pt(0.017, 0.0955, -0.0244)], "fleshy", "sides of the bodies and discs of T12–L4 and the lumbar transverse processes")],
        insertion: [point("thigh", lm("lesserTrochanter"), "tendon", "the lesser trochanter")],
      },
      {
        id: "iliacus", arch: { type: "convergent" }, ...ward("iliacus"), ...millerByWardMass("iliopsoas", "iliacus", ["psoas", "iliacus"], "derived"),
        origin: [area("pelvis", [pt(0.131, 0.1, -0.02), pt(0.127, 0.07, 0.02), pt(0.122, 0.07, -0.02), pt(0.11, 0.04, 0)], "fleshy", "upper two-thirds of the iliac fossa")],
        insertion: [point("thigh", lm("lesserTrochanter", [0, 0.008, 0.002]), "tendon", "the psoas tendon and the femur just below the lesser trochanter")],
      },
    ],
    relations: [],
    activation: { group: null, actions: [prime("hip", "flex", 1), assist("spine", "flex", 1, ["psoas"]), assist("spine", "abduct", 1, ["psoas"])] },
  },
];
