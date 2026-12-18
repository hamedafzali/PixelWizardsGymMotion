import { area, assist, btw, grays, line, lm, point, prime, pt, SINCE } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The shoulder: the deltoid and the rotator cuff with teres major (DESIGN.md §3.3).
// Gray's Anatomy, 42nd ed., chapter 46 (shoulder girdle and arm). No architecture
// numbers yet: Holzbaur 2007 (volumes) and Langenderfer 2004 (fibre lengths, PCSA)
// are registered but not in hand.

const PENDING = "architecture numbers pending: holzbaur2007 (volume), langenderfer2004 (fibre length, PCSA) not yet in hand";
const cite = grays("ch. 46, shoulder girdle and arm");

export const SHOULDER: MuscleRecord[] = [
  {
    id: "deltoid", kind: "muscle", continuous: true, name: "Deltoid", region: "shoulder", compartment: "deltoid", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [
      {
        id: "clavicular", arch: { type: "fusiform" },
        origin: [line("scap", [btw("clavicleMid", "acJoint", 0.3, [0, 0, 0.006]), btw("clavicleMid", "acJoint", 0.95, [0, 0, 0.006])], "fleshy", "anterior border and upper surface of the clavicle's lateral third")],
        insertion: [point("upper", lm("deltoidTuberosity", [0.002, -0.012, 0.006]), "tendon", "front of the deltoid tuberosity")],
      },
      {
        id: "acromial", arch: { type: "multipennate" },
        origin: [line("scap", [lm("acromion", [0, 0, 0.01]), lm("acromion", [0.00238, 0, 0.00079]), lm("acromion", [-0.004, 0, -0.014])], "tendon", "lateral margin and upper surface of the acromion, by four tendinous septa")],
        insertion: [point("upper", lm("deltoidTuberosity"), "tendon", "apex of the deltoid tuberosity, by three septa")],
      },
      {
        id: "spinal", arch: { type: "fusiform" }, group: "rear delts",
        origin: [line("scap", [pt(0.115, 0.482, -0.114), btw("scapularSpineRoot", "acromion", 0.95, [0, -0.004, 0])], "fleshy", "lower lip of the scapular spine's crest")],
        insertion: [point("upper", lm("deltoidTuberosity", [0.002, -0.012, -0.006]), "tendon", "back of the deltoid tuberosity")],
      },
    ],
    relations: [],
    activation: {
      group: "shoulders",
      actions: [prime("shoulder", "abduct", 1, ["acromial"]), assist("shoulder", "abduct", 1, ["clavicular", "spinal"]), prime("shoulder", "flex", 1, ["clavicular"]), assist("shoulder", "turn", -1, ["clavicular"]), prime("shoulder", "flex", -1, ["spinal"]), assist("shoulder", "turn", 1, ["spinal"])],
    },
  },
  {
    id: "supraspinatus", kind: "muscle", name: "Supraspinatus", region: "shoulder", compartment: "supraspinous", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "supraspinatus", arch: { type: "bipennate" }, tendon: { distal: { shape: "band" } },
      origin: [area("scap", [lm("superiorAngle", [0.0077, -0.0035, -0.00141]), btw("scapularSpineRoot", "acromion", 0.08, [0, 0.012, 0]), pt(0.1, 0.495, -0.088), pt(0.09, 0.5, -0.097)], "fleshy", "medial two-thirds of the supraspinous fossa")],
      insertion: [point("upper", lm("greaterTubercle", [-0.001, -0.0099, 0.0047]), "tendon", "superior facet of the greater tubercle")],
    }],
    relations: [{ kind: "deep-to", of: "trapezius" }, { kind: "deep-to", of: "deltoid" }],
    activation: { group: "shoulders", actions: [prime("shoulder", "abduct", 1), assist("shoulder", "turn", 1)] },
  },
  {
    id: "infraspinatus", kind: "muscle", name: "Infraspinatus", region: "shoulder", compartment: "infraspinous", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "infraspinatus", arch: { type: "multipennate" }, tendon: { distal: { shape: "band" } },
      origin: [area("scap", [btw("scapularSpineRoot", "scapulaInferiorAngle", 0.1), btw("scapularSpineRoot", "scapulaInferiorAngle", 0.85), btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.45, [-0.01636, -0.00409, -0.00737]), pt(0.1262, 0.4638, -0.0683)], "fleshy", "medial two-thirds of the infraspinous fossa")],
      insertion: [point("upper", lm("greaterTubercle", [-0.002, -0.002, -0.012]), "tendon", "middle facet of the greater tubercle")],
    }],
    relations: [{ kind: "deep-to", of: "deltoid" }, { kind: "deep-to", of: "trapezius" }],
    activation: { group: "rear delts", actions: [prime("shoulder", "turn", 1), assist("shoulder", "flex", -1)] },
  },
  {
    id: "teres-minor", kind: "muscle", name: "Teres minor", region: "shoulder", compartment: "infraspinous", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "teres-minor", arch: { type: "fusiform" },
      origin: [line("scap", [btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.15, [0.00199, -0.00103, -0.00629]), btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.6, [0.00143, -0.00007, -0.00689])], "fleshy", "upper two-thirds of the dorsal surface by the scapula's lateral border")],
      insertion: [point("upper", lm("greaterTubercle", [-0.002, 0.012, -0.012]), "tendon", "inferior facet of the greater tubercle")],
    }],
    relations: [{ kind: "deep-to", of: "deltoid" }],
    activation: { group: "rear delts", actions: [prime("shoulder", "turn", 1), assist("shoulder", "abduct", -1)] },
  },
  {
    id: "teres-major", kind: "muscle", name: "Teres major", region: "shoulder", compartment: "infraspinous", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "teres-major", arch: { type: "fusiform" }, tendon: { distal: { shape: "band" } },
      origin: [area("scap", [lm("scapulaInferiorAngle", [0, 0.006, -0.004]), btw("scapulaInferiorAngle", "infraglenoidTubercle", 0.3, [0.00103, 0.00003, -0.00677]), btw("scapulaInferiorAngle", "scapularSpineRoot", 0.2)], "fleshy", "oval area on the dorsal surface at the inferior angle")],
      insertion: [line("upper", [lm("bicipitalGroove", [-0.00944, 0.01513, -0.00055]), lm("bicipitalGroove", [-0.009, 0.05, -0.004])], "tendon", "medial lip of the intertubercular sulcus (crest of the lesser tubercle)")],
    }],
    relations: [{ kind: "shares-tendon", with: "latissimus-dorsi" }],
    activation: { group: "lats", actions: [prime("shoulder", "abduct", -1), prime("shoulder", "flex", -1), assist("shoulder", "turn", -1)] },
  },
  {
    id: "subscapularis", kind: "muscle", name: "Subscapularis", region: "shoulder", compartment: "subscapular", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "subscapularis", arch: { type: "multipennate" }, tendon: { distal: { shape: "band" } },
      // F16: the last point is re-snapped 1.6 mm out of the scapula after the supraspinous fossa was hollowed, along the surface normal (authored).
      origin: [area("scap", [lm("superiorAngle", [0.004, -0.006, 0.01]), lm("scapulaInferiorAngle", [0.0021, 0.0049, 0.0125]), btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.3, [0, 0, 0.012]), pt(0.12705, 0.46983, -0.04767)], "fleshy", "medial two-thirds of the subscapular fossa, on the scapula's costal surface")],
      insertion: [point("upper", lm("lesserTubercle"), "tendon", "lesser tubercle of the humerus")],
    }],
    relations: [],
    activation: { group: "shoulders", actions: [prime("shoulder", "turn", -1), assist("shoulder", "abduct", -1)] },
  },
];
