import { area, arm26, assist, grays, line, lm, point, prime, pt, SINCE } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The arm (DESIGN.md §3.3). Gray's Anatomy, 42nd ed., chapter 46 (arm). Fibre
// length, pennation and force for the biceps, brachialis and triceps from the
// OpenSim Arm26 model (Holzbaur 2005); PCSA and volume follow from them only
// with a specific tension, which the model file doesn't state (left for the
// architecture function, DESIGN.md §3.2).

const cite = grays("ch. 46, arm");
const NO_PCSA = "PCSA and volume not given: Arm26 states force, not the specific tension it came from (holzbaur2005, holzbaur2007 to read)";
const PENDING = "architecture numbers pending: holzbaur2007 (volume), langenderfer2004 (fibre length, PCSA) not yet in hand";

export const ARM: MuscleRecord[] = [
  {
    id: "biceps-brachii", kind: "muscle", name: "Biceps brachii", region: "arm", compartment: "arm-anterior", layer: 2, sided: true, cite, since: SINCE, approx: NO_PCSA,
    parts: [
      {
        id: "long-head", arch: { type: "fusiform" }, ...arm26("BIClong"), tendon: { proximal: { shape: "cord" }, distal: { shape: "cord" } },
        origin: [point("scap", lm("supraglenoidTubercle", [0.00051, 0.00119, 0.00021]), "tendon", "supraglenoid tubercle, the tendon arching over the humeral head inside the joint and down the intertubercular sulcus")],
        insertion: [point("fore", lm("radialTuberosity", [-0.00132, 0.00392, -0.00047]), "tendon", "posterior part of the radial tuberosity, by the common tendon; the bicipital aponeurosis to the forearm's deep fascia")],
      },
      {
        id: "short-head", arch: { type: "fusiform" }, ...arm26("BICshort"), tendon: { proximal: { shape: "cord" }, distal: { shape: "cord" } },
        origin: [point("scap", lm("coracoid", [0.002, -0.004, 0]), "tendon", "tip of the coracoid process, with coracobrachialis")],
        insertion: [point("fore", lm("radialTuberosity"), "tendon", "radial tuberosity, by the common tendon")],
      },
    ],
    relations: [{ kind: "shares-tendon", with: "coracobrachialis" }],
    activation: { group: "biceps", actions: [prime("elbow", "flex", 1), prime("forearm", "supinate", 1), assist("shoulder", "flex", 1), assist("shoulder", "abduct", 1, ["long-head"])] },
  },
  {
    id: "brachialis", kind: "muscle", name: "Brachialis", region: "arm", compartment: "arm-anterior", layer: 1, sided: true, cite, since: SINCE, approx: NO_PCSA,
    parts: [{
      id: "brachialis", arch: { type: "unipennate", tendonSide: "deep" }, ...arm26("BRA"),
      origin: [area("upper", [lm("deltoidTuberosity", [-0.012, 0.004, 0.008]), pt(-0.008, 0.13, 0.01), pt(-0.02, 0.24, 0.01), pt(0.012, 0.24, 0.008)], "fleshy", "distal half of the humerus's anterior surface, from either side of the deltoid insertion, and the intermuscular septa")],
      insertion: [point("fore", lm("ulnarTuberosity"), "tendon", "ulnar tuberosity and the front of the coronoid process")],
    }],
    relations: [{ kind: "deep-to", of: "biceps-brachii" }],
    activation: { group: "biceps", actions: [prime("elbow", "flex", 1)] },
  },
  {
    id: "coracobrachialis", kind: "muscle", name: "Coracobrachialis", region: "arm", compartment: "arm-anterior", layer: 1, sided: true, cite, since: SINCE, approx: PENDING,
    parts: [{
      id: "coracobrachialis", arch: { type: "fusiform" },
      origin: [point("scap", lm("coracoid", [0.002, -0.006, -0.002]), "tendon", "tip of the coracoid process, with the biceps' short head")],
      insertion: [line("upper", [pt(-0.008, 0.11, 0.004), pt(-0.008, 0.14, 0.004)], "tendon", "middle of the humerus's medial border")],
    }],
    relations: [{ kind: "deep-to", of: "biceps-brachii" }],
    activation: { group: "biceps", actions: [assist("shoulder", "flex", 1), assist("shoulder", "abduct", -1)] },
  },
  {
    id: "triceps-brachii", kind: "muscle", name: "Triceps brachii", region: "arm", compartment: "arm-posterior", layer: 1, sided: true, cite, since: SINCE, approx: NO_PCSA,
    parts: [
      {
        id: "long-head", arch: { type: "unipennate", tendonSide: "superficial" }, ...arm26("TRIlong"),
        origin: [point("scap", lm("infraglenoidTubercle"), "tendon", "infraglenoid tubercle of the scapula")],
        insertion: [point("fore", lm("olecranon", [0, -0.008, 0.006]), "tendon", "upper surface of the olecranon, by the common tendon")],
      },
      {
        id: "lateral-head", arch: { type: "unipennate", tendonSide: "superficial" }, ...arm26("TRIlat"),
        origin: [line("upper", [pt(0.0063, 0.0306, -0.0151), pt(0.008, 0.11, -0.012)], "fleshy", "posterior surface of the humerus above the radial groove, and the lateral intermuscular septum")],
        insertion: [point("fore", lm("olecranon", [0.004, -0.008, 0.006]), "tendon", "olecranon, by the common tendon")],
      },
      {
        id: "medial-head", arch: { type: "unipennate", tendonSide: "superficial" }, ...arm26("TRImed"),
        origin: [area("upper", [pt(-0.004, 0.13, -0.012), pt(0.006, 0.13, -0.012), pt(0.01, 0.24, -0.012), pt(-0.0267, 0.2394, -0.0101)], "fleshy", "posterior surface of the humerus below the radial groove, and both intermuscular septa")],
        insertion: [point("fore", lm("olecranon", [-0.002, -0.006, 0.006]), "tendon", "olecranon, partly directly, and the joint capsule")],
      },
    ],
    relations: [],
    activation: { group: "triceps", actions: [prime("elbow", "flex", -1), assist("shoulder", "flex", -1, ["long-head"]), assist("shoulder", "abduct", -1, ["long-head"])] },
  },
  {
    id: "anconeus", kind: "muscle", name: "Anconeus", region: "arm", compartment: "arm-posterior", layer: 2, sided: true, cite, since: SINCE, approx: PENDING + "; Gray's places it with the forearm's posterior compartment, DESIGN.md §4.4 with the arm's",
    parts: [{
      id: "anconeus", arch: { type: "flat" },
      origin: [point("upper", lm("lateralEpicondyle", [-0.004, 0.002, -0.008]), "tendon", "posterior surface of the lateral epicondyle")],
      insertion: [area("fore", [lm("olecranon", [0.01, 0.006, 0.004]), pt(-0.004, 0.03, -0.013), pt(-0.004, 0.06, -0.013)], "fleshy", "lateral side of the olecranon and the upper posterior ulna")],
    }],
    relations: [{ kind: "blends-with", with: "triceps-brachii" }],
    activation: { group: "triceps", actions: [assist("elbow", "flex", -1)] },
  },
];
