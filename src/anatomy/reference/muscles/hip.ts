import { area, assist, btw, grays, line, lm, point, prime, pt, rajagopal, SINCE } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The hip (DESIGN.md §3.3). Gray's Anatomy, 42nd ed., chapter 80 (pelvic girdle,
// gluteal region and thigh). Architecture numbers from the Rajagopal 2016 model:
// its gluteal bundles are numbered superior to inferior (maximus) and anterior to
// posterior (medius, minimus), as in the Delp lower-limb models it descends from,
// and each becomes the part of that name here.

const cite = grays("ch. 80, gluteal region");
const BUNDLES = "parts follow the model's bundles (1 superior/anterior … 3 inferior/posterior); the bundles' boundaries on the bone are ours";

export const HIP: MuscleRecord[] = [
  {
    id: "gluteus-maximus", kind: "muscle", continuous: true, name: "Gluteus maximus", region: "hip", compartment: "gluteal-superficial", layer: 1, sided: true, cite, since: SINCE, approx: BUNDLES,
    parts: [
      {
        id: "superior", arch: { type: "flat" }, ...rajagopal("glmax1"),
        origin: [line("pelvis", [btw("psis", "iliacCrest", 0.3, [0, -0.004, 0]), lm("psis", [0.006, 0.006, 0])], "fleshy", "ilium behind the posterior gluteal line and the iliac crest above it")],
        insertion: [point("shin", lm("gerdyTubercle"), "aponeurosis", "the iliotibial tract, to Gerdy's tubercle")],
      },
      {
        id: "middle", arch: { type: "flat" }, ...rajagopal("glmax2"),
        origin: [line("pelvis", [lm("psis", [-0.004, -0.012, 0]), pt(0.02, 0.03, -0.078)], "fleshy", "the thoracolumbar fascia and the back of the sacrum")],
        insertion: [point("shin", lm("gerdyTubercle"), "aponeurosis", "the iliotibial tract"), line("thigh", [pt(0.05, 0.06, -0.022), pt(0.045, 0.09, -0.018)], "tendon", "the upper gluteal tuberosity, deep fibres")],
      },
      {
        id: "inferior", arch: { type: "flat" }, ...rajagopal("glmax3"),
        origin: [line("pelvis", [pt(0.02, -0.03, -0.096), lm("coccyx", [0.008, 0.008, 0])], "fleshy", "the lower sacrum and the side of the coccyx"), point("pelvis", pt(0.05, -0.06, -0.07), "aponeurosis", "the sacrotuberous ligament")],
        insertion: [line("thigh", [pt(0.045, 0.09, -0.018), pt(0.04, 0.12, -0.012)], "tendon", "the gluteal tuberosity")],
      },
    ],
    relations: [{ kind: "blends-with", with: "tensor-fasciae-latae" }],
    activation: { group: "glutes", actions: [prime("hip", "flex", -1), prime("hip", "turn", 1), assist("hip", "abduct", 1, ["superior"]), assist("hip", "abduct", -1, ["inferior"])] },
  },
  {
    id: "gluteus-medius", kind: "muscle", continuous: true, name: "Gluteus medius", region: "hip", compartment: "gluteal-intermediate", layer: 1, sided: true, cite, since: SINCE, approx: BUNDLES,
    parts: [
      {
        id: "anterior", arch: { type: "convergent" }, ...rajagopal("glmed1"),
        origin: [area("pelvis", [btw("asis", "iliacCrest", 0.5, [-0.004, 0, 0]), pt(0.14, 0.1, 0.02), pt(0.137, 0.07, 0.02)], "fleshy", "outer ilium below the crest's front, above the anterior gluteal line")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.002, -0.004, 0.008]), "tendon", "front of the greater trochanter's lateral surface")],
      },
      {
        id: "middle", arch: { type: "convergent" }, ...rajagopal("glmed2"),
        origin: [area("pelvis", [lm("iliacCrest", [0, -0.01, 0]), pt(0.144, 0.1, -0.02), pt(0.13, 0.07, -0.02)], "fleshy", "outer ilium between the gluteal lines, below the crest")],
        insertion: [point("thigh", lm("greaterTrochanter"), "tendon", "the oblique ridge on the greater trochanter's lateral surface")],
      },
      {
        id: "posterior", arch: { type: "convergent" }, ...rajagopal("glmed3"),
        origin: [area("pelvis", [btw("psis", "iliacCrest", 0.6), pt(0.118, 0.1, -0.06), pt(0.107, 0.07, -0.06)], "fleshy", "outer ilium in front of the posterior gluteal line")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.004, -0.006, -0.008]), "tendon", "back of the greater trochanter's upper lateral surface")],
      },
    ],
    relations: [{ kind: "deep-to", of: "gluteus-maximus" }],
    activation: { group: "abductors", actions: [prime("hip", "abduct", 1), assist("hip", "turn", -1, ["anterior"]), assist("hip", "flex", 1, ["anterior"]), assist("hip", "turn", 1, ["posterior"]), assist("hip", "flex", -1, ["posterior"])] },
  },
  {
    id: "gluteus-minimus", kind: "muscle", continuous: true, name: "Gluteus minimus", region: "hip", compartment: "gluteal-deep", layer: 1, sided: true, cite, since: SINCE, approx: BUNDLES,
    parts: [
      {
        id: "anterior", arch: { type: "convergent" }, ...rajagopal("glmin1"),
        origin: [line("pelvis", [pt(0.124, 0.04, 0.02), pt(0.111, 0.01, 0.02)], "fleshy", "outer ilium between the anterior and inferior gluteal lines, front")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.01, -0.006, 0.016]), "tendon", "anterolateral ridge of the greater trochanter")],
      },
      {
        id: "middle", arch: { type: "convergent" }, ...rajagopal("glmin2"),
        origin: [line("pelvis", [pt(0.115, 0.04, -0.02), pt(0.105, 0.01, -0.02)], "fleshy", "outer ilium between the anterior and inferior gluteal lines")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.01, -0.006, 0.014]), "tendon", "anterolateral ridge of the greater trochanter")],
      },
      {
        id: "posterior", arch: { type: "convergent" }, ...rajagopal("glmin3"),
        origin: [line("pelvis", [pt(0.092, 0.04, -0.06), pt(0.08, 0.01, -0.06)], "fleshy", "outer ilium between the anterior and inferior gluteal lines, back, to the greater sciatic notch")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.01, -0.006, 0.012]), "tendon", "anterolateral ridge of the greater trochanter")],
      },
    ],
    relations: [{ kind: "deep-to", of: "gluteus-medius" }],
    activation: { group: "abductors", actions: [prime("hip", "abduct", 1), assist("hip", "turn", -1, ["anterior"])] },
  },
  {
    id: "tensor-fasciae-latae", kind: "muscle", name: "Tensor fasciae latae", region: "hip", compartment: "gluteal-intermediate", layer: 2, sided: true, cite, since: SINCE,
    parts: [{
      id: "tensor-fasciae-latae", arch: { type: "fusiform" }, ...rajagopal("tfl"), tendon: { distal: { shape: "sheet" } },
      origin: [line("pelvis", [lm("asis", [0.004, 0, -0.004]), btw("asis", "iliacCrest", 0.3, [0.004, 0, 0])], "tendon", "outer lip of the iliac crest's front and the ASIS")],
      insertion: [point("shin", lm("gerdyTubercle"), "aponeurosis", "the iliotibial tract, to Gerdy's tubercle")],
    }],
    relations: [],
    activation: { group: "abductors", actions: [assist("hip", "flex", 1), assist("hip", "abduct", 1), assist("hip", "turn", -1)] },
  },
  {
    id: "piriformis", kind: "muscle", name: "Piriformis", region: "hip", compartment: "gluteal-deep", layer: 1, sided: true, cite, since: SINCE,
    parts: [{
      id: "piriformis", arch: { type: "convergent" }, ...rajagopal("piri"), tendon: { distal: { shape: "cord" } },
      origin: [area("pelvis", [pt(0.02, 0.03, -0.056), pt(0.02, 0, -0.073), pt(0.035, 0.015, -0.065)], "fleshy", "front of the sacrum between the second to fourth sacral foramina")],
      insertion: [point("thigh", lm("greaterTrochanter", [-0.012, -0.012, -0.004]), "tendon", "upper border of the greater trochanter")],
    }],
    relations: [{ kind: "deep-to", of: "gluteus-maximus" }],
    activation: { group: "glutes", actions: [prime("hip", "turn", 1), assist("hip", "abduct", 1)] },
  },
  {
    id: "short-rotators", kind: "muscle", name: "Short lateral rotators (gemelli, obturator internus, quadratus femoris)", region: "hip", compartment: "gluteal-deep", layer: 1, sided: true, cite, since: SINCE,
    approx: "grouped as DESIGN.md §3.3 allows; no architecture numbers (not in the Rajagopal model); obturator externus is left for the thigh's medial side",
    parts: [
      {
        id: "superior-gemellus", arch: { type: "fusiform" },
        origin: [point("pelvis", pt(0.063, -0.045, -0.055), "fleshy", "the ischial spine")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.018, -0.004, -0.01]), "tendon", "medial greater trochanter, with obturator internus")],
      },
      {
        id: "obturator-internus", arch: { type: "convergent" }, tendon: { distal: { shape: "cord" } },
        origin: [area("pelvis", [pt(0.05, -0.03, 0.011), pt(0.04, -0.07, 0.029), pt(0.06, -0.07, -0.01)], "fleshy", "inner surface of the obturator membrane and the bone around it")],
        insertion: [point("thigh", pt(0.0492, 0.0045, -0.027), "tendon", "medial greater trochanter, above the trochanteric fossa")],
      },
      {
        id: "inferior-gemellus", arch: { type: "fusiform" },
        origin: [point("pelvis", lm("ischialTuberosity", [0, 0.02, 0.005]), "fleshy", "upper part of the ischial tuberosity")],
        insertion: [point("thigh", lm("greaterTrochanter", [-0.018, -0.002, -0.012]), "tendon", "medial greater trochanter, with obturator internus")],
      },
      {
        id: "quadratus-femoris", arch: { type: "flat" },
        origin: [point("pelvis", lm("ischialTuberosity", [0.012, 0.01, 0.01]), "fleshy", "lateral border of the ischial tuberosity")],
        insertion: [point("thigh", pt(0.045, 0.035, -0.024), "fleshy", "quadrate tubercle on the intertrochanteric crest")],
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
        id: "psoas", arch: { type: "fusiform" }, ...rajagopal("psoas"), tendon: { distal: { shape: "band" } },
        origin: [line("lumbar", [pt(0.0152, 0.1986, -0.0278), pt(0.017, 0.0955, -0.0244)], "fleshy", "sides of the bodies and discs of T12–L4 and the lumbar transverse processes")],
        insertion: [point("thigh", lm("lesserTrochanter"), "tendon", "the lesser trochanter")],
      },
      {
        id: "iliacus", arch: { type: "convergent" }, ...rajagopal("iliacus"),
        origin: [area("pelvis", [pt(0.131, 0.1, -0.02), pt(0.127, 0.07, 0.02), pt(0.122, 0.07, -0.02), pt(0.11, 0.04, 0)], "fleshy", "upper two-thirds of the iliac fossa")],
        insertion: [point("thigh", lm("lesserTrochanter", [0, 0.008, 0.002]), "tendon", "the psoas tendon and the femur just below the lesser trochanter")],
      },
    ],
    relations: [],
    activation: { group: null, actions: [prime("hip", "flex", 1), assist("spine", "flex", 1, ["psoas"]), assist("spine", "abduct", 1, ["psoas"])] },
  },
];
