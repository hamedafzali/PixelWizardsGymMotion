import { assist, btw, grays, line, lm, point, prime, pt, SINCE } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The chest and shoulder girdle (DESIGN.md §3.3). Gray's Anatomy, 42nd ed.,
// chapter 46 (pectoral region) and chapter 52 (chest wall). The clavicle is
// written in the shoulder blade's frame ("scap"), which carries it.

const PENDING = "architecture numbers pending: holzbaur2007 (volume), langenderfer2004 (fibre length, PCSA) not yet in hand";
const cite = grays("ch. 46, pectoral region; ch. 52, chest wall");

export const CHEST: MuscleRecord[] = [
  {
    id: "pectoralis-major", kind: "muscle", continuous: true, name: "Pectoralis major", region: "chest", compartment: "pectoral", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [
      {
        id: "clavicular", arch: { type: "convergent" },
        origin: [line("scap", [pt(0.03484, 0.50053, 0.0524), lm("clavicleMid", [0, -0.006, 0.008])], "fleshy", "anterior surface of the clavicle's medial half")],
        insertion: [line("upper", [pt(0.013, 0.057, 0.0117), pt(0.0138, 0.1009, 0.0089)], "tendon", "lateral lip of the intertubercular sulcus, anterior lamina, lowest")],
      },
      {
        id: "sternocostal", arch: { type: "convergent" },
        // F16: the origin[1] line below (1.1 mm and 1.4 mm) and the abdominal origin (2.1 mm and 0.9 mm) were re-snapped out of the thicker costal cartilage along its surface normal, by the least that clears it (authored).
        origin: [
          line("torso", [btw("sternalNotch", "sternalAngle", 0.5, [0.012, 0, 0.004]), lm("mesosternale", [0.012, 0, 0]), pt(0.00365, 0.3227, 0.09015)], "fleshy", "anterior surface of the sternum, half its width, down to the sixth costal cartilage"),
          line("torso", [pt(0.05695, 0.45343, 0.04737), pt(0.06358, 0.41491, 0.04661), pt(0.02, 0.345, 0.077)], "fleshy", "the first six costal cartilages"),
        ],
        insertion: [line("upper", [pt(0.014, 0.0444, 0.013), pt(0.0121, 0.0798, 0.0103)], "tendon", "lateral lip of the intertubercular sulcus, folding to the posterior lamina")],
      },
      {
        id: "abdominal", arch: { type: "convergent" },
        origin: [line("torso", [pt(0.0298, 0.307, 0.09237), pt(0.10315, 0.28449, 0.07066)], "aponeurosis", "aponeurosis of the external oblique (anterior rectus sheath)")],
        insertion: [point("upper", lm("bicipitalGroove", [0.008, 0.005, 0.002]), "tendon", "posterior lamina, highest on the lateral lip")],
      },
    ],
    relations: [],
    activation: {
      group: "chest",
      actions: [prime("shoulder", "abduct", -1), prime("shoulder", "turn", -1), prime("shoulder", "flex", 1, ["clavicular"]), prime("shoulder", "flex", -1, ["sternocostal", "abdominal"]), assist("scapula", "retract", -1)],
    },
  },
  {
    id: "pectoralis-minor", kind: "muscle", name: "Pectoralis minor", region: "chest", compartment: "clavipectoral", layer: 2, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "pectoralis-minor", arch: { type: "convergent" },
      origin: [line("torso", [pt(0.0683, 0.4467, 0.0435), pt(0.1, 0.39, 0.05), pt(0.11, 0.35, 0.055)], "fleshy", "outer surfaces of the third to fifth ribs near their cartilages")],
      insertion: [point("scap", lm("coracoid", [-0.00733, 0.00226, -0.00335]), "tendon", "medial border and upper surface of the coracoid process")],
    }],
    relations: [{ kind: "deep-to", of: "pectoralis-major" }],
    activation: { group: "chest", actions: [prime("scapula", "retract", -1), prime("scapula", "elevate", -1), assist("scapula", "upwardRotate", -1)] },
  },
  {
    id: "subclavius", kind: "muscle", name: "Subclavius", region: "chest", compartment: "clavipectoral", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "subclavius", arch: { type: "unipennate", tendonSide: "medial" },
      origin: [point("torso", pt(0.02984, 0.48526, 0.0527), "tendon", "first rib at its junction with the costal cartilage")],
      insertion: [line("scap", [lm("clavicleMid", [-0.01, -0.01, -0.004]), lm("clavicleMid", [0.02064, -0.01106, -0.00698])], "fleshy", "subclavian groove on the underside of the clavicle's middle third")],
    }],
    relations: [{ kind: "deep-to", of: "pectoralis-major" }],
    activation: { group: "chest", actions: [assist("scapula", "elevate", -1)] },
  },
  {
    id: "serratus-anterior", kind: "muscle", name: "Serratus anterior", region: "chest", compartment: "scapulothoracic", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [
      {
        id: "superior", arch: { type: "flat" },
        origin: [line("torso", [pt(0.089, 0.4602, 0.017), pt(0.1046, 0.4287, 0.0251)], "fleshy", "first and second ribs")],
        insertion: [point("scap", lm("superiorAngle", [0.00395, -0.00331, 0.0093]), "fleshy", "costal surface of the superior angle")],
      },
      {
        id: "intermediate", arch: { type: "flat" },
        origin: [line("torso", [pt(0.1053, 0.4231, 0.0288), pt(0.1161, 0.395, 0.0304)], "fleshy", "second and third ribs")],
        insertion: [line("scap", [lm("superiorAngle", [0.00302, -0.01258, 0.00947]), lm("scapularSpineRoot", [0.0087, -0.0201, 0.007])], "fleshy", "costal surface of the medial border")],
      },
      {
        id: "inferior", arch: { type: "flat" },
        origin: [line("torso", [pt(0.1236, 0.3641, 0.0343), pt(0.142, 0.32, 0.035), pt(0.146, 0.28, 0.03), pt(0.146, 0.25, 0.02)], "fleshy", "fourth to eighth or ninth ribs, by digitations interdigitating with the external oblique")],
        insertion: [line("scap", [lm("scapulaInferiorAngle", [0.0059, 0.0034, 0.0092]), btw("scapulaInferiorAngle", "scapularSpineRoot", 0.35, [0.00799, -0.00415, 0.00691])], "fleshy", "costal surface of the inferior angle")],
      },
    ],
    // Its lower digitations interdigitate with the external oblique (abdomen, a later region).
    relations: [],
    activation: { group: "chest", actions: [prime("scapula", "retract", -1), prime("scapula", "upwardRotate", 1, ["inferior"]), assist("scapula", "elevate", -1, ["inferior"])] },
  },
];
