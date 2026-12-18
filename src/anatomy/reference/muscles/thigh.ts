import { area, assist, btw, grays, line, lm, miller, millerByWardMass, point, prime, pt, SINCE, ward } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The thigh (DESIGN.md §3.3). Gray's Anatomy, 42nd ed., chapter 80 (thigh).
// Volumes from Miller 2024 (male sprinters), fibre length and pennation from
// Ward 2009 (F15); where they give a muscle whole (vastus medialis, adductor
// magnus), the numbers sit on the record's `whole` and say how they are shared. The patella is written in the
// thigh's frame, which carries it; the quadriceps' insertion is its base, and
// the patellar ligament on to the tibial tuberosity is a ligament (Phase 3).

const anterior = grays("ch. 80, thigh: anterior compartment");
const medial = grays("ch. 80, thigh: medial compartment");
const posterior = grays("ch. 80, thigh: posterior compartment");

export const THIGH: MuscleRecord[] = [
  // Anterior compartment, deep to superficial: vastus intermedius; the vasti lateralis and medialis; rectus femoris; sartorius.
  {
    id: "vastus-intermedius", kind: "muscle", name: "Vastus intermedius", region: "thigh", compartment: "thigh-anterior", layer: 1, sided: true, cite: anterior, since: SINCE,
    parts: [{
      id: "vastus-intermedius", arch: { type: "unipennate", tendonSide: "superficial" }, ...ward("vasint"), ...miller("vastus intermedius"),
      // F27: the femoral shaft moved 8-11 mm medially and 1-7 mm forward (skeleton.ts). The shaft points of this origin (#1, #2, #3) moved with it by the shaft's own shift at their height (authored, interpolated from the chain), #3 by a further 1.5 mm out of the bone.
      origin: [area("thigh", [pt(0.04102, 0.07982, 0.01351), pt(0.0396, 0.12, 0.0067), pt(0.0206, 0.28, 0.0127), pt(0.017, 0.28, 0.0215), pt(0.027, 0.2, 0.021)], "fleshy", "anterior and lateral surfaces of the femoral shaft's upper two-thirds")],
      insertion: [point("thigh", lm("patellaSuperior", [0, -0.002, -0.004]), "tendon", "deep part of the quadriceps tendon, to the patella's base")],
    }],
    relations: [{ kind: "deep-to", of: "rectus-femoris" }],
    activation: { group: "quads", actions: [prime("knee", "flex", -1)] },
  },
  {
    id: "vastus-lateralis", kind: "muscle", name: "Vastus lateralis", region: "thigh", compartment: "thigh-anterior", layer: 2, sided: true, cite: anterior, since: SINCE,
    parts: [{
      id: "vastus-lateralis", arch: { type: "unipennate", tendonSide: "deep" }, ...ward("vaslat"), ...miller("vastus lateralis"), tendon: { distal: { shape: "band" } },
      // F27: the femoral shaft moved 8-11 mm medially (skeleton.ts); origin point #2 below moved with it by the shaft's own shift at its height (authored, interpolated from the chain).
      origin: [line("thigh", [lm("greaterTrochanter", [-0.004, 0.02, 0.012]), lm("greaterTrochanter", [-0.004, 0.03, -0.006]), pt(0.0353, 0.1, -0.0118), btw("lesserTrochanter", "lineaAspera", 0.5, [0.008, 0, 0]), lm("lineaAspera", [0.005, 0, 0])], "fleshy", "upper intertrochanteric line, base of the greater trochanter, lateral lip of the gluteal tuberosity and the linea aspera")],
      insertion: [point("thigh", lm("patellaSuperior", [0.014, 0, 0]), "tendon", "lateral part of the patella's base, by the quadriceps tendon; the lateral retinaculum")],
    }],
    relations: [{ kind: "deep-to", of: "tensor-fasciae-latae" }],
    activation: { group: "quads", actions: [prime("knee", "flex", -1)] },
  },
  {
    id: "vastus-medialis", kind: "muscle", name: "Vastus medialis", region: "thigh", compartment: "thigh-anterior", layer: 2, sided: true, cite: anterior, since: SINCE,
    approx: "the sources give vastus medialis whole; its longus and obliquus parts share those numbers (record's `whole`), the volume by the parts' attachment edges",
    whole: { ...ward("vasmed"), ...miller("vastus medialis") },
    parts: [
      {
        id: "longus", arch: { type: "unipennate", tendonSide: "deep" },
        // F27: origin point #1 moved with the shaft (11 mm medially, 3.5 mm forward at this height; authored, interpolated from the chain).
        origin: [line("thigh", [pt(0.0122, 0.0709, -0.0137), pt(0.0103, 0.1469, -0.0002), lm("lineaAspera", [-0.006, 0, 0])], "fleshy", "lower intertrochanteric line, spiral line and the medial lip of the linea aspera")],
        insertion: [point("thigh", lm("patellaSuperior", [-0.012, 0, 0]), "tendon", "medial part of the patella's base, by the quadriceps tendon")],
      },
      {
        id: "obliquus", arch: { type: "unipennate", tendonSide: "deep" },
        origin: [line("thigh", [btw("lineaAspera", "adductorTubercle", 0.4, [0, 0, 0.004]), btw("lineaAspera", "adductorTubercle", 0.85, [0, 0, 0.004])], "fleshy", "medial supracondylar line and the adductor magnus tendon")],
        insertion: [point("thigh", lm("patellaSuperior", [-0.018, 0.01, 0]), "tendon", "medial border of the patella, upper half; the medial retinaculum")],
      },
    ],
    relations: [],
    activation: { group: "quads", actions: [prime("knee", "flex", -1)] },
  },
  {
    id: "rectus-femoris", kind: "muscle", name: "Rectus femoris", region: "thigh", compartment: "thigh-anterior", layer: 3, sided: true, cite: anterior, since: SINCE,
    parts: [{
      id: "rectus-femoris", arch: { type: "bipennate" }, ...ward("recfem"), ...miller("rectus femoris"), tendon: { proximal: { shape: "band", inside: 0.3 }, distal: { shape: "band", inside: 0.3 } },
      origin: [point("pelvis", lm("aiis"), "tendon", "straight head from the anterior inferior iliac spine"), point("pelvis", lm("aiis", [-0.005, -0.016, -0.02]), "tendon", "reflected head from the groove above the acetabulum")],
      insertion: [point("thigh", lm("patellaSuperior", [0, -0.002, 0.004]), "tendon", "patella's base, by the superficial quadriceps tendon")],
    }],
    relations: [],
    activation: { group: "quads", actions: [prime("knee", "flex", -1), prime("hip", "flex", 1)] },
  },
  {
    id: "sartorius", kind: "muscle", name: "Sartorius", region: "thigh", compartment: "thigh-anterior", layer: 4, sided: true, cite: anterior, since: SINCE,
    parts: [{
      id: "sartorius", arch: { type: "strap" }, ...ward("sart"), ...miller("sartorius"), tendon: { distal: { shape: "sheet" } },
      origin: [point("pelvis", lm("asis", [0.00037, -0.00432, 0.00082]), "tendon", "the anterior superior iliac spine")],
      insertion: [point("shin", lm("pesAnserinus", [-0.00099, -0.00585, 0.00088]), "aponeurosis", "upper medial tibia, the pes anserinus, most anterior of the three")],
    }],
    relations: [],
    activation: { group: null, actions: [assist("hip", "flex", 1), assist("hip", "abduct", 1), assist("hip", "turn", 1), assist("knee", "flex", 1)] },
  },

  // Medial compartment, deep to superficial: adductor magnus; adductor brevis; adductor longus, pectineus and gracilis.
  {
    id: "adductor-magnus", kind: "muscle", name: "Adductor magnus", region: "thigh", compartment: "thigh-medial", layer: 1, sided: true, cite: medial, since: SINCE,
    approx: "the sources give adductor magnus whole (record's `whole`); the builder shares its volume between the adductor and ischiocondylar parts by attachment edges and length, an estimate flagged on both fields",
    whole: { ...ward("addmag"), ...miller("adductor magnus") },
    parts: [
      {
        id: "adductor", arch: { type: "flat" }, group: "adductors",
        origin: [line("pelvis", [pt(0.04, -0.07, 0.029), pt(0.05, -0.09, 0.013), lm("ischialTuberosity", [-0.00245, 0.00338, 0.02289])], "fleshy", "inferior pubic ramus and the ischial ramus")],
        insertion: [line("thigh", [pt(0.05, 0.06, -0.022), pt(0.045, 0.1, -0.014), lm("lineaAspera"), btw("lineaAspera", "adductorTubercle", 0.6)], "aponeurosis", "gluteal tuberosity, the linea aspera and the medial supracondylar line")],
      },
      {
        id: "ischiocondylar", arch: { type: "fusiform" }, group: "hamstrings", tendon: { distal: { shape: "cord" } },
        origin: [point("pelvis", lm("ischialTuberosity", [-0.00043, -0.00537, -0.00087]), "fleshy", "inferolateral part of the ischial tuberosity")],
        insertion: [point("thigh", lm("adductorTubercle"), "tendon", "the adductor tubercle")],
      },
    ],
    relations: [],
    activation: { group: "adductors", actions: [prime("hip", "abduct", -1), prime("hip", "flex", -1, ["ischiocondylar"]), assist("hip", "flex", 1, ["adductor"])] },
  },
  {
    id: "adductor-brevis", kind: "muscle", name: "Adductor brevis", region: "thigh", compartment: "thigh-medial", layer: 2, sided: true, cite: medial, since: SINCE,
    parts: [{
      id: "adductor-brevis", arch: { type: "convergent" }, ...ward("addbrev"), ...millerByWardMass("adductor magnus", "addbrev", ["addmag"], "estimated"),
      origin: [line("pelvis", [pt(0.03, -0.05, 0.04), pt(0.035, -0.06, 0.035)], "fleshy", "body of the pubis and its inferior ramus")],
      insertion: [line("thigh", [pt(0.0154, 0.0706, -0.0195), pt(0.0256, 0.1322, -0.0068)], "aponeurosis", "the pectineal line and the upper linea aspera")],
    }],
    relations: [{ kind: "deep-to", of: "adductor-longus" }],
    activation: { group: "adductors", actions: [prime("hip", "abduct", -1), assist("hip", "flex", 1)] },
  },
  {
    id: "adductor-longus", kind: "muscle", name: "Adductor longus", region: "thigh", compartment: "thigh-medial", layer: 3, sided: true, cite: medial, since: SINCE,
    parts: [{
      id: "adductor-longus", arch: { type: "convergent" }, ...ward("addlong"), ...millerByWardMass("adductor magnus", "addlong", ["addmag"], "estimated"), tendon: { proximal: { shape: "band" } },
      origin: [point("pelvis", lm("pubicTubercle", [0, -0.01, -0.002]), "tendon", "front of the pubic body, below the pubic crest")],
      insertion: [line("thigh", [pt(0.025, 0.1461, -0.0064), lm("lineaAspera"), btw("lineaAspera", "adductorTubercle", 0.3)], "aponeurosis", "the linea aspera's middle third, between vastus medialis and the adductors brevis and magnus")],
    }],
    relations: [],
    activation: { group: "adductors", actions: [prime("hip", "abduct", -1), assist("hip", "flex", 1)] },
  },
  {
    id: "pectineus", kind: "muscle", name: "Pectineus", region: "thigh", compartment: "thigh-medial", layer: 3, sided: true, cite: medial, since: SINCE,
    approx: "PENDING architecture numbers: neither Miller 2024 nor Ward 2009 gives the pectineus",
    parts: [{
      id: "pectineus", arch: { type: "flat" },
      origin: [line("pelvis", [lm("pubicTubercle", [0.00421, 0.00653, -0.0056]), pt(0.0435, -0.0112, 0.037)], "fleshy", "the pectineal line of the superior pubic ramus")],
      // F27: the insertion's second point moved with the shaft (9.8 mm medially, 2 mm forward at this height; authored, interpolated from the chain).
      insertion: [line("thigh", [btw("lesserTrochanter", "lineaAspera", 0.05, [0.002, 0, 0]), pt(0.0176, 0.1057, -0.0058)], "fleshy", "the femur's pectineal line, below the lesser trochanter")],
    }],
    relations: [],
    activation: { group: "adductors", actions: [prime("hip", "abduct", -1), prime("hip", "flex", 1)] },
  },
  {
    id: "gracilis", kind: "muscle", name: "Gracilis", region: "thigh", compartment: "thigh-medial", layer: 3, sided: true, cite: medial, since: SINCE,
    parts: [{
      id: "gracilis", arch: { type: "strap" }, ...ward("grac"), ...miller("gracilis"), tendon: { distal: { shape: "cord" } },
      origin: [line("pelvis", [pt(0.03, -0.05, 0.04), pt(0.04, -0.07, 0.029)], "tendon", "lower half of the pubic body's margin and the inferior pubic ramus")],
      insertion: [point("shin", lm("pesAnserinus"), "tendon", "upper medial tibia, the pes anserinus, between sartorius and semitendinosus")],
    }],
    relations: [],
    activation: { group: "adductors", actions: [prime("hip", "abduct", -1), assist("knee", "flex", 1), assist("knee", "turn", -1)] },
  },

  // Posterior compartment, deep to superficial: biceps femoris' short head and semimembranosus; biceps femoris' long head and semitendinosus.
  {
    id: "biceps-femoris", kind: "muscle", name: "Biceps femoris", region: "thigh", compartment: "thigh-posterior", layer: 2, sided: true, cite: posterior, since: SINCE,
    approx: "a two-headed muscle in one record at its superficial layer; the short head lies deep (layer 1 in the compartment)",
    parts: [
      {
        id: "long-head", arch: { type: "unipennate", tendonSide: "superficial" }, ...ward("bflh"), ...miller("biceps femoris long head"), tendon: { proximal: { shape: "band", inside: 0.3 }, distal: { shape: "cord" } },
        origin: [point("pelvis", lm("ischialTuberosity", [0.00616, 0.00218, -0.00756]), "tendon", "upper medial impression of the ischial tuberosity, with semitendinosus")],
        insertion: [point("shin", lm("fibularHead", [0, 0, 0.004]), "tendon", "head of the fibula, by the common tendon")],
      },
      {
        id: "short-head", arch: { type: "unipennate", tendonSide: "superficial" }, ...ward("bfsh"), ...miller("biceps femoris short head"),
        origin: [line("thigh", [btw("lineaAspera", "lateralFemoralEpicondyle", 0.1, [0.004, 0, 0]), pt(0.0257, 0.3284, -0.0076)], "fleshy", "lateral lip of the linea aspera's lower half and the lateral supracondylar line")],
        insertion: [point("shin", lm("fibularHead"), "tendon", "head of the fibula, by the common tendon")],
      },
    ],
    relations: [{ kind: "shares-tendon", with: "semitendinosus" }, { kind: "deep-to", of: "gluteus-maximus" }],
    activation: { group: "hamstrings", actions: [prime("knee", "flex", 1), prime("hip", "flex", -1, ["long-head"]), assist("knee", "turn", 1), assist("hip", "turn", 1, ["long-head"])] },
  },
  {
    id: "semitendinosus", kind: "muscle", name: "Semitendinosus", region: "thigh", compartment: "thigh-posterior", layer: 2, sided: true, cite: posterior, since: SINCE,
    parts: [{
      id: "semitendinosus", arch: { type: "fusiform" }, ...ward("semiten"), ...miller("semitendinosus"), tendon: { distal: { shape: "cord", inside: 0.2 } },
      origin: [point("pelvis", lm("ischialTuberosity", [0.00616, 0.00218, -0.00756]), "tendon", "upper medial impression of the ischial tuberosity, by a common tendon with biceps femoris' long head")],
      insertion: [point("shin", lm("pesAnserinus", [-0.00162, 0.00631, -0.00306]), "tendon", "upper medial tibia, the pes anserinus, most posterior of the three")],
    }],
    relations: [],
    activation: { group: "hamstrings", actions: [prime("knee", "flex", 1), prime("hip", "flex", -1), assist("knee", "turn", -1)] },
  },
  {
    id: "semimembranosus", kind: "muscle", name: "Semimembranosus", region: "thigh", compartment: "thigh-posterior", layer: 1, sided: true, cite: posterior, since: SINCE,
    parts: [{
      id: "semimembranosus", arch: { type: "bipennate" }, ...ward("semimem"), ...miller("semimembranosus"), tendon: { proximal: { shape: "sheet", inside: 0.5 }, distal: { shape: "cord" } },
      origin: [point("pelvis", lm("ischialTuberosity", [0.0135, 0.0093, -0.0057]), "tendon", "upper lateral impression of the ischial tuberosity")],
      insertion: [point("shin", pt(-0.03062, 0.02562, -0.02271), "tendon", "groove on the back of the medial tibial condyle")],
    }],
    relations: [{ kind: "deep-to", of: "semitendinosus" }],
    activation: { group: "hamstrings", actions: [prime("knee", "flex", 1), prime("hip", "flex", -1), assist("knee", "turn", -1)] },
  },
];
