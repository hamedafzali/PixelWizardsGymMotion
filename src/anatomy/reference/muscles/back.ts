import { area, assist, btw, grays, line, lm, point, prime, pt, SINCE } from "./build.js";
import type { MuscleRecord } from "./types.js";

// The back (DESIGN.md §3.3). Gray's Anatomy, 42nd ed., chapter 46 (superficial
// back and the scapula's muscles) and chapter 43 (the deep back). Spinous
// processes are written on the bone that carries them: C1–C7 the neck, T1–T12
// the chest ("torso"), L1–L5 the lumbar spine, the sacrum the pelvis.

const PENDING = "architecture numbers pending: no source in hand for the back yet";
const superficial = grays("ch. 46, superficial back");
const deep = grays("ch. 43, back: the intrinsic muscles");

export const BACK: MuscleRecord[] = [
  {
    id: "trapezius", kind: "muscle", continuous: true, name: "Trapezius", region: "back", compartment: "superficial-back", layer: 3, sided: true, cite: superficial, since: SINCE, approx: PENDING,
    parts: [
      {
        id: "descending", arch: { type: "flat" },
        origin: [
          line("head", [lm("inion", [0, -0.00061, -0.00641]), lm("inion", [0.02854, -0.00295, 0.00007])], "fleshy", "medial third of the superior nuchal line and the external occipital protuberance"),
          // Authored (2026-12-17, option (a)): the cervicale point moved 0.65 mm back so it sits 0.14-0.15 mm outside the C7 spinous process on all four gate bodies; fitted to clear the bone, not from a source.
          line("neck", [pt(0, 0.14334, -0.04745), pt(0, 0.09, -0.0787), lm("cervicale", [0, 0, -0.00065])], "aponeurosis", "ligamentum nuchae, down to the spinous process of C7"),
        ],
        insertion: [line("scap", [btw("clavicleMid", "acJoint", 0.35, [0, 0.004, -0.01]), btw("clavicleMid", "acJoint", 0.95, [0, 0.004, -0.008])], "fleshy", "posterior border of the clavicle's lateral third")],
      },
      {
        id: "transverse", arch: { type: "flat" },
        origin: [line("torso", [pt(0, 0.5, -0.1), pt(0, 0.46, -0.106)], "aponeurosis", "spinous processes and supraspinous ligaments of T1–T3 (with C7 above)")],
        insertion: [line("scap", [lm("acromion", [-0.01191, 0.00504, -0.00818]), pt(0.13925, 0.49479, -0.09237)], "fleshy", "medial margin of the acromion and upper lip of the scapular spine")],
      },
      {
        id: "ascending", arch: { type: "flat" },
        origin: [line("torso", [pt(0, 0.44, -0.108), lm("t7"), lm("t12")], "aponeurosis", "spinous processes of T4–T12, by a triangular aponeurosis")],
        insertion: [point("scap", lm("scapularSpineRoot", [0.004, 0.004, -0.004]), "tendon", "tubercle at the medial end of the scapular spine")],
      },
    ],
    relations: [],
    activation: {
      group: "traps",
      actions: [prime("scapula", "elevate", 1, ["descending"]), prime("scapula", "upwardRotate", 1, ["descending", "ascending"]), prime("scapula", "retract", 1, ["transverse"]), assist("scapula", "retract", 1, ["descending", "ascending"]), prime("scapula", "elevate", -1, ["ascending"]), assist("neck", "flex", -1, ["descending"]), assist("neck", "abduct", 1, ["descending"]), assist("neck", "turn", -1, ["descending"])],
    },
  },
  {
    id: "latissimus-dorsi", kind: "muscle", name: "Latissimus dorsi", region: "back", compartment: "superficial-back", layer: 2, sided: true, cite: superficial, since: SINCE, approx: PENDING,
    parts: [{
      id: "latissimus-dorsi", arch: { type: "convergent", twist: { deg: 180, about: "insertion" } }, tendon: { distal: { shape: "band" } },
      origin: [
        line("torso", [lm("t7"), lm("t12")], "aponeurosis", "spinous processes of T7–T12"),
        line("lumbar", [pt(0, 0.20036, -0.0976), lm("l4"), pt(0, 0.07812, -0.08105)], "aponeurosis", "the thoracolumbar fascia over the lumbar spinous processes and sacrum"),
        line("pelvis", [lm("psis", [0.01, 0.02, 0]), btw("psis", "iliacCrest", 0.45)], "aponeurosis", "posterior third of the iliac crest"),
        line("torso", [pt(0.1199, 0.2488, -0.0458), pt(0.1247, 0.2158, -0.0128), pt(0.1225, 0.1975, 0)], "fleshy", "the lowest three or four ribs", true),
        point("scap", lm("scapulaInferiorAngle", [0, 0.002, -0.006]), "fleshy", "a slip from the inferior angle, often", true),
      ],
      insertion: [line("upper", [lm("bicipitalGroove", [0, 0.012, -0.004]), lm("bicipitalGroove", [0, 0.045, -0.004])], "tendon", "floor of the intertubercular sulcus")],
    }],
    relations: [{ kind: "shares-tendon", with: "teres-major" }],
    activation: { group: "lats", actions: [prime("shoulder", "abduct", -1), prime("shoulder", "flex", -1), prime("shoulder", "turn", -1), assist("scapula", "elevate", -1), assist("spine", "abduct", 1), assist("spine", "flex", -1)] },
  },
  {
    id: "rhomboids", kind: "muscle", name: "Rhomboids (minor and major)", region: "back", compartment: "superficial-back", layer: 1, sided: true, cite: superficial, since: SINCE, approx: PENDING,
    parts: [
      {
        id: "minor", arch: { type: "flat" },
        // Authored (2026-12-17, option (a)): the cervicale point moved 0.65 mm back so it sits 0.14-0.15 mm outside the C7 spinous process on all four gate bodies; fitted to clear the bone, not from a source.
        origin: [point("neck", lm("cervicale", [0, 0, -0.00065]), "aponeurosis", "lower ligamentum nuchae and the spinous process of C7"), point("torso", pt(0, 0.5, -0.1), "aponeurosis", "spinous process of T1")],
        insertion: [point("scap", lm("scapularSpineRoot", [-0.002, 0.006, 0]), "fleshy", "medial border at the root of the spine")],
      },
      {
        id: "major", arch: { type: "flat" },
        origin: [line("torso", [pt(0, 0.49, -0.102), pt(0, 0.43, -0.11)], "aponeurosis", "spinous processes and supraspinous ligaments of T2–T5")],
        insertion: [line("scap", [lm("scapularSpineRoot", [-0.002, -0.006, 0]), lm("scapulaInferiorAngle", [-0.00484, 0.00376, -0.00097])], "fleshy", "medial border from the spine's root to the inferior angle")],
      },
    ],
    relations: [{ kind: "deep-to", of: "trapezius" }],
    activation: { group: "upper back", actions: [prime("scapula", "retract", 1), prime("scapula", "upwardRotate", -1), assist("scapula", "elevate", 1)] },
  },
  {
    id: "levator-scapulae", kind: "muscle", name: "Levator scapulae", region: "back", compartment: "superficial-back", layer: 1, sided: true, cite: superficial, since: SINCE, approx: PENDING,
    parts: [{
      id: "levator-scapulae", arch: { type: "strap" },
      origin: [line("neck", [pt(0.02566, 0.14927, -0.02029), pt(0.02521, 0.10131, -0.0237)], "tendon", "posterior tubercles of the transverse processes of C1–C4")],
      insertion: [line("scap", [lm("superiorAngle"), lm("scapularSpineRoot", [0, 0.006, 0])], "fleshy", "medial border from the superior angle to the root of the spine")],
    }],
    relations: [{ kind: "deep-to", of: "trapezius" }],
    activation: { group: "traps", actions: [prime("scapula", "elevate", 1), assist("scapula", "upwardRotate", -1), assist("neck", "abduct", 1), assist("neck", "turn", 1)] },
  },
  {
    id: "erector-spinae", kind: "muscle", name: "Erector spinae", region: "back", compartment: "erector-spinae", layer: 2, sided: true, cite: deep, since: SINCE, approx: PENDING,
    parts: [
      {
        id: "iliocostalis", arch: { type: "multipennate" },
        origin: [line("pelvis", [lm("psis", [0.005, 0.01, 0]), btw("psis", "iliacCrest", 0.3)], "tendon", "common tendon from the iliac crest and sacrum")],
        insertion: [line("torso", [pt(0.0743, 0.2388, -0.0909), pt(0.07, 0.33, -0.11), pt(0.065, 0.45, -0.105)], "tendon", "angles of the ribs (lumborum, thoracis); cervicis continues to C4–C6, left for the neck")],
      },
      {
        id: "longissimus", arch: { type: "multipennate" },
        // F16: the lumbar line's first point is re-snapped 0.8 mm out of the thicker lumbar transverse process along its surface normal (authored).
        origin: [line("pelvis", [lm("psis", [-0.01, 0, 0]), pt(0.0163, 0.0148, -0.0873)], "tendon", "common tendon from the sacrum and iliac crest"), line("lumbar", [pt(0.02973, 0.20061, -0.06846), pt(0.03, 0.12, -0.06)], "tendon", "transverse processes of the lumbar vertebrae")],
        insertion: [line("torso", [pt(0.0425, 0.252, -0.0926), pt(0.035, 0.35, -0.105), pt(0.035, 0.47, -0.1)], "tendon", "transverse processes of the thoracic vertebrae and the ribs between tubercle and angle; capitis to the mastoid, left for the neck")],
      },
      {
        id: "spinalis", arch: { type: "fusiform" },
        origin: [point("lumbar", pt(0, 0.20036, -0.0976), "tendon", "spinous processes of L1–L2"), point("torso", lm("t12"), "tendon", "spinous processes of T11–T12")],
        insertion: [line("torso", [pt(0, 0.46, -0.106), lm("t7")], "tendon", "spinous processes of the upper thoracic vertebrae")],
      },
    ],
    relations: [{ kind: "deep-to", of: "latissimus-dorsi" }, { kind: "deep-to", of: "trapezius" }],
    activation: { group: "lower back", actions: [prime("spine", "flex", -1), assist("spine", "abduct", 1, ["iliocostalis", "longissimus"])] },
  },
  {
    id: "multifidus", kind: "muscle", name: "Multifidus", region: "back", compartment: "erector-spinae", layer: 1, sided: true, cite: deep, since: SINCE, approx: PENDING + "; written for its lumbar part, the bulk; the thoracic and cervical parts are left for later",
    parts: [{
      id: "lumbar", arch: { type: "multipennate" },
      // F16: the lumbar line's upper point is re-snapped 1.1 mm out of the thicker lumbar transverse process along its surface normal (authored).
      origin: [area("pelvis", [pt(0.015, 0.0, -0.095), pt(0.0394, 0.0519, -0.108), pt(0.0062, 0.0345, -0.0827)], "tendon", "back of the sacrum and the PSIS"), line("lumbar", [pt(0.02, 0.1, -0.06), pt(0.02138, 0.20158, -0.06788)], "tendon", "mamillary processes of the lumbar vertebrae")],
      insertion: [line("lumbar", [lm("l4"), pt(0, 0.20036, -0.0976)], "tendon", "spinous processes two to four levels above each origin")],
    }],
    relations: [{ kind: "deep-to", of: "erector-spinae" }],
    activation: { group: "lower back", actions: [prime("spine", "flex", -1), assist("spine", "turn", -1)] },
  },
  {
    id: "quadratus-lumborum", kind: "muscle", name: "Quadratus lumborum", region: "back", compartment: "quadratus-lumborum", layer: 1, sided: true, cite: deep, since: SINCE, approx: PENDING,
    parts: [{
      id: "quadratus-lumborum", arch: { type: "flat" },
      origin: [line("pelvis", [pt(0.0806, 0.0806, -0.0814), pt(0.127, 0.1034, -0.0334)], "fleshy", "iliolumbar ligament and the posterior iliac crest")],
      insertion: [point("torso", pt(0.0616, 0.2493, -0.0898), "fleshy", "medial half of the twelfth rib's lower border"), line("lumbar", [pt(0.0225, 0.1996, -0.0411), pt(0.0234, 0.1233, -0.0343)], "tendon", "apices of the transverse processes of L1–L4")],
    }],
    relations: [{ kind: "deep-to", of: "erector-spinae" }],
    activation: { group: "lower back", actions: [prime("spine", "abduct", 1), assist("spine", "flex", -1)] },
  },
];
