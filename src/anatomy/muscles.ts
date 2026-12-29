import type { Muscle, V3 } from "../types.js";
import { F, K, S, type BoneName, type Part, type Pt, type Shape } from "./layer.js";

// The muscle layer: the skeletal muscles that give the body its shape, each
// from its origin to its insertion on the bones of the skeleton layer, in the
// same bone frames. A muscle that crosses a joint hangs its points from the
// bones on either side, so it stretches and shortens as the joint moves.
//
// Bellies (F) are lens-shaped sheets laid along a path round a bone; flat
// muscles (trapezius, latissimus, pectoralis, gluteus, obliques) are sheets
// (S) from their origin line to their insertion. Each belly runs into a
// tendon at its ends (`ends`), and flat muscles turn to aponeurosis where
// they do in life (`sinew`): the back's fascia, the oblique's front sheet.
// Thicknesses are a lean adult male's (Gray's Anatomy; cross-sections from
// the Visible Human male); the fat and skin layer goes over them.

const at =
  (bone: BoneName) =>
  (x: number, y: number, z: number): Pt => ({ bone, p: [x, y, z] });
const T = at("torso");
const L = at("lumbar");
const Pv = at("pelvis");
const Nk = at("neck");
const Sc = at("scap");
const Up = at("upper");
/** The upper arm without its turn: x out, z forward, whichever way the elbow faces. */
const Sw = (x: number, y: number, z: number): Pt => ({ bone: "upper", p: [x, y, z], swing: true });
const Fo = at("fore");
const Hn = at("hand");
const Th = at("thigh");
const Sh = at("shin");
const Ft = at("foot");
/** The head, in cm from the porion (as the skull is written). */
const Hd = (x: number, y: number, z: number): Pt => ({ bone: "head", p: [x / 100, y / 100, z / 100 - 0.012] });

const muscle = (name: string, group: Muscle | undefined, bone: BoneName, ...shapes: Shape[]): Part => ({ name, group, bone, shapes });
const tendon = (pts: Pt[], r0: number, r1 = r0): Shape => K(pts, r0, r1, { tissue: "tendon", k: 0.004 });
/** No thinner than this (a radius), or a thin edge breaks up when meshed. */
const THIN = 0.0035;
/** A flat muscle: rows of points from origin to insertion, half-thickness per point, and where it is tendon (aponeurosis) rather than red fibre. */
const sheet = (rows: Pt[][], t: number[][], sinew?: number[][]): Shape => S(rows, t.map((r) => r.map((v) => Math.max(v, THIN))), { tissue: "muscle", k: 0.004, sinew });
/** A flat band of tendon (the iliotibial band, the Achilles). */
const band = (path: Pt[], w: number[], t: number, about: [Pt, Pt]): Shape => F(path, w, path.map(() => Math.max(t, THIN) / 0.6), about, { tissue: "tendon", curl: 0.2 });
const rows = (n: number, t: number[]) => Array.from({ length: n }, () => t);

/** The back of the shoulder blade: a point on its plane (through the superior and inferior angles and the glenoid's neck), `off` out from it. */
function onScap(x: number, y: number, off: number): Pt {
  const n: V3 = [0.743, 0.14, -0.658];
  return Sc(x + n[0] * off, y + n[1] * off, 1.13 * x + 0.213 * y - 0.3 + n[2] * off);
}

// Axes the bellies are curled round.
const HUMERUS: [Pt, Pt] = [Up(0.004, 0.03, 0), Up(-0.002, 0.26, -0.004)];
const FOREARM: [Pt, Pt] = [Fo(0, 0, 0), Fo(0, 0.22, 0)];
const FEMUR: [Pt, Pt] = [Th(0.035, 0.05, 0), Th(0.005, 0.38, 0)];
const THIGH: [Pt, Pt] = [Th(0, 0.02, 0), Th(0, 0.4, 0)];
const TIBIA: [Pt, Pt] = [Sh(-0.004, 0.02, -0.005), Sh(-0.008, 0.42, -0.005)];
const NECK: [Pt, Pt] = [Nk(0, -0.02, 0.01), Nk(0, 0.2, 0.01)];
/** Far in front of the trunk: muscles of the back lie flat across it. */
const FRONT: [Pt, Pt] = [T(0, 0.6, 0.15), Pv(0, -0.1, 0.15)];
/** Far behind it: muscles of the front lie flat. */
const BACK: [Pt, Pt] = [T(0, 0.6, -0.2), Pv(0, -0.1, -0.2)];

// ── Head and neck ───────────────────────────────────────────────────────────

const HEAD_NECK: Part[] = [
  muscle(
    "sternocleidomastoid",
    undefined,
    "scap",
    F([Hd(4.9, -2.2, -1.6), Nk(0.045, 0.11, 0.008), Nk(0.034, 0.06, 0.036), T(0.024, 0.488, 0.06)], [0.011, 0.014, 0.013, 0.011], [0.003, 0.005, 0.005, 0.0035], NECK, { curl: 0.15, ends: [0.1, 0.2], cord: [0.005, 0.003] }),
    tendon([Nk(0.034, 0.06, 0.036), T(0.045, 0.497, 0.052)], 0.004, 0.003), // clavicular head
  ),
  muscle(
    "splenius and semispinalis",
    "traps",
    "scap",
    F([Hd(2.6, 0.6, -8.0), Nk(0.024, 0.11, -0.045), Nk(0.022, 0.06, -0.06), T(0.018, 0.5, -0.095)], [0.022, 0.022, 0.02, 0.014], [0.011, 0.013, 0.011, 0.006], [Nk(0, -0.02, 0.06), Nk(0, 0.2, 0.06)], { ends: [0.06, 0] }),
  ),
  muscle(
    "levator scapulae",
    "traps",
    "scap",
    F([Nk(0.032, 0.13, -0.016), Nk(0.045, 0.08, -0.03), Sc(0.068, 0.522, -0.095)], [0.008, 0.011, 0.008], [0.005, 0.007, 0.004], NECK, { ends: [0.2, 0.05] }),
  ),
  muscle("scalenes", undefined, "scap", F([Nk(0.028, 0.11, -0.006), Nk(0.042, 0.055, 0.002), T(0.055, 0.497, 0.012)], [0.009, 0.012, 0.011], [0.005, 0.007, 0.005], NECK, { ends: [0.12, 0.1] })),
  muscle(
    "masseter",
    undefined,
    "scap",
    F([Hd(5.75, -1.2, 3.7), Hd(5.55, -3.5, 2.9), Hd(5.35, -6.0, 2.2), Hd(5.0, -7.6, 1.8)], [0.012, 0.013, 0.012, 0.008], [0.003, 0.005, 0.005, 0.003], [Hd(0, 0, 2.5), Hd(0, -8, 2.5)], { curl: 0.1, ends: [0.15, 0], cord: [0.01, 0.003] }),
  ),
  muscle(
    "temporalis",
    undefined,
    "scap",
    sheet(
      [
        [Hd(6.65, 6.5, -3.5), Hd(7.0, 7.0, 0), Hd(6.35, 6.5, 3.5), Hd(5.2, 5.0, 6.0)],
        [Hd(7.3, 3.5, -2.5), Hd(7.4, 4.0, 0.5), Hd(7.0, 3.5, 3.0), Hd(6.2, 2.8, 4.8)],
        [Hd(6.7, 1.0, 0.8), Hd(6.75, 1.2, 2.0), Hd(6.55, 1.0, 3.2), Hd(6.0, 0.8, 4.3)],
        [Hd(5.2, -1.8, 3.3), Hd(5.2, -1.8, 3.6), Hd(5.2, -1.8, 3.9), Hd(5.1, -1.8, 4.2)],
      ],
      [rows(1, [0.0015, 0.0015, 0.0015, 0.0015])[0], [0.004, 0.0045, 0.004, 0.003], [0.006, 0.007, 0.006, 0.005], [0.003, 0.003, 0.003, 0.003]],
      [[0, 0, 0, 0], [0, 0, 0, 0], [0.3, 0.3, 0.3, 0.3], [1, 1, 1, 1]],
    ),
  ),
];

// ── Back ────────────────────────────────────────────────────────────────────

const BACK_MUSCLES: Part[] = [
  // A diamond from the skull and every spine down to T12, to the outer clavicle, the acromion and the spine of the shoulder blade.
  muscle(
    "trapezius",
    "traps",
    "scap",
    sheet(
      [
        [Hd(0.5, 0.6, -8.8), Nk(0.003, 0.1, -0.062), Nk(0.005, 0.04, -0.099), T(0.005, 0.466, -0.117), T(0.005, 0.386, -0.129), T(0.005, 0.317, -0.127), T(0.005, 0.257, -0.108)],
        [Hd(2.6, 0.1, -8.1), Nk(0.03, 0.09, -0.062), Nk(0.045, 0.035, -0.09), T(0.05, 0.474, -0.132), T(0.05, 0.39, -0.138), T(0.045, 0.33, -0.133), T(0.03, 0.28, -0.116)],
        [Nk(0.045, 0.1, -0.048), Nk(0.075, 0.05, -0.058), Sc(0.105, 0.524, -0.1), Sc(0.102, 0.494, -0.12), Sc(0.09, 0.455, -0.134), Sc(0.075, 0.42, -0.138), Sc(0.06, 0.38, -0.133)],
        [Sc(0.135, 0.507, 0.022), Sc(0.165, 0.51, 0.006), Sc(0.19, 0.508, -0.012), Sc(0.17, 0.503, -0.046), Sc(0.14, 0.497, -0.078), Sc(0.105, 0.49, -0.108), Sc(0.078, 0.483, -0.124)],
      ],
      [
        [0.002, 0.002, 0.002, 0.002, 0.002, 0.002, 0.0015],
        [0.0025, 0.006, 0.006, 0.005, 0.004, 0.0035, 0.003],
        [0.01, 0.011, 0.009, 0.006, 0.005, 0.0045, 0.004],
        [0.003, 0.0035, 0.0035, 0.003, 0.003, 0.003, 0.003],
      ],
      [[1, 0.2, 0.9, 0.9, 0.2, 0.1, 0.7], [1, 0, 0.5, 0.45, 0, 0, 0.1], [0, 0, 0, 0, 0, 0, 0], [0.2, 0.2, 0.3, 0.3, 0.4, 0.7, 0.9]],
    ),
  ),
  muscle(
    "rhomboids",
    "upper back",
    "scap",
    sheet(
      [
        [T(0.004, 0.535, -0.083), T(0.004, 0.49, -0.1), T(0.004, 0.44, -0.113), T(0.004, 0.4, -0.118)],
        [Sc(0.068, 0.508, -0.101), Sc(0.072, 0.47, -0.114), Sc(0.078, 0.42, -0.122), Sc(0.086, 0.375, -0.122)],
      ],
      rows(2, [0.0035, 0.004, 0.004, 0.0035]),
    ),
  ),
  // From the lower spines, the back's fascia and the iliac crest, sweeping up and out round the ribs into the back of the armpit.
  muscle(
    "latissimus dorsi",
    "lats",
    "upper",
    sheet(
      [
        [T(0.004, 0.37, -0.131), T(0.005, 0.29, -0.124), L(0.01, 0.2, -0.114), L(0.02, 0.12, -0.104), Pv(0.07, 0.11, -0.098), Pv(0.122, 0.122, -0.062)],
        [T(0.06, 0.38, -0.14), T(0.07, 0.3, -0.13), L(0.078, 0.21, -0.118), L(0.092, 0.15, -0.104), Pv(0.112, 0.132, -0.088), Pv(0.138, 0.138, -0.055)],
        [T(0.11, 0.39, -0.128), T(0.132, 0.32, -0.104), T(0.141, 0.26, -0.078), T(0.137, 0.21, -0.054), L(0.135, 0.17, -0.038), Pv(0.14, 0.15, -0.024)],
        [T(0.142, 0.42, -0.1), T(0.152, 0.38, -0.086), T(0.157, 0.35, -0.072), T(0.16, 0.33, -0.062), T(0.16, 0.32, -0.056), T(0.16, 0.31, -0.05)],
        [Up(-0.02, 0.05, -0.034), Up(-0.021, 0.056, -0.031), Up(-0.022, 0.062, -0.028), Up(-0.023, 0.068, -0.025), Up(-0.024, 0.074, -0.022), Up(-0.025, 0.08, -0.02)],
      ],
      [
        [0.0015, 0.0015, 0.0015, 0.0015, 0.002, 0.003],
        [0.003, 0.004, 0.003, 0.0025, 0.003, 0.004],
        [0.0035, 0.006, 0.006, 0.005, 0.0045, 0.004],
        [0.005, 0.008, 0.009, 0.008, 0.007, 0.006],
        [0.006, 0.006, 0.006, 0.006, 0.006, 0.006],
      ],
      // Fleshy right into the back of the armpit: its flat tendon is short and lies hidden against the humerus.
      [[0, 0.4, 1, 1, 1, 0.6], [0, 0, 0.5, 0.8, 0.5, 0.1], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0.3, 0.3, 0.3, 0.3, 0.3, 0.3]],
    ),
    tendon([Up(-0.022, 0.065, -0.025), Up(-0.012, 0.062, 0.0), Up(-0.006, 0.06, 0.012)], 0.004, 0.003),
  ),
  muscle(
    "teres major",
    "lats",
    "upper",
    F([Sc(0.095, 0.38, -0.132), Sc(0.13, 0.405, -0.115), Up(-0.03, 0.07, -0.022), Up(-0.012, 0.065, 0.004)], [0.014, 0.015, 0.011, 0.006], [0.007, 0.009, 0.007, 0.003], [T(0.06, 0.55, 0.02), T(0.06, 0.3, 0.02)], { ends: [0, 0.2], cord: [0.009, 0.003] }),
  ),
  muscle(
    "infraspinatus and teres minor",
    "rear delts",
    "upper",
    sheet(
      [
        [onScap(0.077, 0.47, 0.006), onScap(0.081, 0.43, 0.006), onScap(0.085, 0.395, 0.006), onScap(0.089, 0.37, 0.006)],
        [onScap(0.105, 0.48, 0.017), onScap(0.11, 0.443, 0.018), onScap(0.112, 0.407, 0.016), onScap(0.108, 0.382, 0.012)],
        [onScap(0.135, 0.484, 0.017), onScap(0.138, 0.46, 0.017), onScap(0.136, 0.436, 0.013), onScap(0.131, 0.42, 0.011)],
        [Up(0.01, 0.0, -0.028), Up(0.013, 0.008, -0.028), Up(0.016, 0.016, -0.026), Up(0.018, 0.022, -0.022)],
      ],
      [
        [0.003, 0.003, 0.003, 0.003],
        [0.008, 0.009, 0.009, 0.007],
        [0.008, 0.009, 0.008, 0.007],
        [0.004, 0.004, 0.004, 0.004],
      ],
      [[0, 0, 0, 0], [0, 0, 0, 0], [0.2, 0.2, 0.2, 0.2], [1, 1, 1, 1]],
    ),
  ),
  muscle(
    "supraspinatus",
    "shoulders",
    "upper",
    F([Sc(0.085, 0.502, -0.11), Sc(0.12, 0.503, -0.08), Sc(0.16, 0.49, -0.032), Up(0.004, -0.024, 0.0), Up(0.015, -0.012, 0.008)], [0.016, 0.017, 0.014, 0.008, 0.004], [0.009, 0.011, 0.009, 0.005, 0.002], [T(0, 0.35, 0), T(0.3, 0.35, 0)], { ends: [0, 0.3] }),
  ),
  // Two columns either side of the spines, thick in the small of the back, thinning up the ribs to the neck.
  muscle(
    "erector spinae",
    "lower back",
    "torso",
    {
      ...F([Pv(0.03, 0.03, -0.104), L(0.034, 0.1, -0.088), L(0.036, 0.17, -0.082), T(0.036, 0.25, -0.097), T(0.033, 0.33, -0.124), T(0.03, 0.42, -0.125), T(0.024, 0.51, -0.106)], [0.02, 0.028, 0.03, 0.028, 0.022, 0.018, 0.012], [0.008, 0.02, 0.022, 0.017, 0.01, 0.007, 0.005], FRONT, { curl: 0.12, ends: [0.15, 0.05], cord: [0.02, 0.004] }),
      mirror: true,
    },
  ),
];

// ── Chest and abdomen ───────────────────────────────────────────────────────

const FRONT_MUSCLES: Part[] = [
  // From the clavicle, the sternum and the upper cartilages to the humerus, folding into the front of the armpit; its lower fibres insert highest.
  muscle(
    "pectoralis major",
    "chest",
    "upper",
    sheet(
      [
        [T(0.095, 0.507, 0.048), T(0.04, 0.502, 0.058), T(0.017, 0.44, 0.073), T(0.019, 0.36, 0.09), T(0.06, 0.29, 0.088)],
        [T(0.12, 0.492, 0.042), T(0.08, 0.476, 0.068), T(0.068, 0.43, 0.084), T(0.075, 0.37, 0.092), T(0.1, 0.32, 0.078)],
        [T(0.145, 0.476, 0.032), T(0.125, 0.46, 0.056), T(0.12, 0.43, 0.068), T(0.125, 0.395, 0.07), T(0.135, 0.37, 0.058)],
        [Up(-0.012, 0.075, 0.03), Up(-0.014, 0.065, 0.031), Up(-0.016, 0.055, 0.03), Up(-0.018, 0.045, 0.028), Up(-0.02, 0.04, 0.025)],
        [Up(0.008, 0.09, 0.016), Up(0.008, 0.08, 0.016), Up(0.008, 0.07, 0.016), Up(0.008, 0.06, 0.016), Up(0.008, 0.05, 0.016)],
      ],
      // A flat box, not a dome: the clavicular head is thickest, the sternal part thin, and the lower border rolls into the front of the armpit.
      [
        [0.0045, 0.004, 0.0035, 0.0035, 0.004],
        [0.011, 0.009, 0.008, 0.009, 0.011],
        [0.012, 0.01, 0.01, 0.012, 0.014],
        [0.009, 0.008, 0.009, 0.01, 0.011],
        [0.003, 0.003, 0.003, 0.003, 0.003],
      ],
      [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0.25, 0.25, 0.25, 0.25, 0.25], [1, 1, 1, 1, 1]],
    ),
  ),
  muscle("pectoralis minor", "chest", "scap", F([T(0.085, 0.39, 0.065), T(0.115, 0.43, 0.056), Sc(0.152, 0.466, 0.026)], [0.025, 0.02, 0.006], [0.004, 0.005, 0.003], [T(0, 0.6, -0.05), T(0, 0.3, -0.05)], { curl: 0.15, ends: [0.05, 0.2] })),
  // From the inner face of the shoulder blade's medial border round the ribs to its saw-toothed slips on ribs 1–8.
  muscle(
    "serratus anterior",
    "chest",
    "scap",
    sheet(
      [
        [Sc(0.068, 0.5, -0.1), Sc(0.073, 0.45, -0.106), Sc(0.078, 0.4, -0.112), Sc(0.086, 0.365, -0.115)],
        [T(0.115, 0.48, -0.065), T(0.128, 0.43, -0.068), T(0.138, 0.38, -0.063), T(0.142, 0.34, -0.058)],
        [T(0.108, 0.455, -0.02), T(0.133, 0.41, -0.02), T(0.146, 0.365, -0.018), T(0.152, 0.32, -0.016)],
        [T(0.09, 0.45, 0.03), T(0.117, 0.405, 0.032), T(0.132, 0.36, 0.036), T(0.139, 0.315, 0.04)],
      ],
      [
        [0.003, 0.003, 0.003, 0.003],
        [0.004, 0.0045, 0.0045, 0.004],
        [0.005, 0.0055, 0.0055, 0.005],
        [0.003, 0.003, 0.003, 0.003],
      ],
    ),
  ),
  // Straps either side of the linea alba, crossed by three tendinous intersections (the costal margin, midway, the navel).
  muscle(
    "rectus abdominis",
    "abs",
    "torso",
    {
      ...F([T(0.044, 0.34, 0.082), T(0.044, 0.31, 0.087), T(0.043, 0.26, 0.092), L(0.042, 0.21, 0.096), L(0.041, 0.16, 0.097), L(0.039, 0.11, 0.095), Pv(0.033, 0.05, 0.085), Pv(0.022, 0.0, 0.074), Pv(0.013, -0.025, 0.066)], [0.041, 0.039, 0.037, 0.035, 0.034, 0.033, 0.029, 0.021, 0.012], [0.005, 0.004, 0.009, 0.005, 0.009, 0.005, 0.009, 0.008, 0.005], BACK, { curl: 0.12, sinew: [0.3, 0.8, 0, 0.8, 0, 0.8, 0, 0, 0], ends: [0, 0.1], cord: [0.012, 0.003] }),
      mirror: true,
    },
  ),
  // Transversus abdominis and internal oblique, beneath: from the back's fascia round the flank to the linea alba, closing the belly.
  muscle(
    "transversus and internal oblique",
    "obliques",
    "torso",
    {
      ...sheet(
        [
          [T(0.09, 0.3, -0.07), T(0.125, 0.3, -0.035), T(0.135, 0.3, 0.005), T(0.12, 0.3, 0.045), T(0.075, 0.3, 0.075), T(0.0, 0.3, 0.083)],
          [L(0.09, 0.2, -0.07), L(0.118, 0.2, -0.035), L(0.124, 0.2, 0.005), L(0.115, 0.2, 0.05), L(0.08, 0.2, 0.083), L(0.0, 0.2, 0.087)],
          [L(0.09, 0.12, -0.065), L(0.121, 0.12, -0.03), L(0.127, 0.12, 0.005), L(0.118, 0.12, 0.05), L(0.08, 0.12, 0.083), L(0.0, 0.12, 0.087)],
          [Pv(0.12, 0.05, -0.04), Pv(0.135, 0.05, -0.015), Pv(0.137, 0.05, 0.01), Pv(0.125, 0.05, 0.045), Pv(0.075, 0.04, 0.073), Pv(0.0, 0.03, 0.078)],
        ],
        rows(4, [0.004, 0.005, 0.005, 0.004, 0.003, 0.003]),
      [[0.7, 0, 0, 0, 0.8, 1], [0.7, 0, 0, 0, 0.8, 1], [0.7, 0, 0, 0, 0.8, 1], [0.7, 0, 0, 0, 0.8, 1]],
    ),
      mirror: true,
    },
  ),
  // The outer of the three flat layers of the flank (the inner two bundled in): ribs 5–12 down to the iliac crest, turning to aponeurosis in front.
  muscle(
    "external oblique",
    "obliques",
    "torso",
    {
      ...sheet(
        [
          [T(0.137, 0.31, -0.045), T(0.151, 0.35, 0.0), T(0.149, 0.38, 0.048), T(0.13, 0.385, 0.077), T(0.101, 0.36, 0.091)],
          [T(0.139, 0.26, -0.045), T(0.148, 0.285, 0.0), T(0.145, 0.3, 0.055), T(0.124, 0.31, 0.084), T(0.089, 0.305, 0.094)],
          // Over the lower edge of the rib cage, which stands out further than the waist under it.
          [T(0.138, 0.235, -0.043), T(0.145, 0.24, 0.0), T(0.146, 0.245, 0.046), T(0.125, 0.24, 0.081), T(0.087, 0.25, 0.095)],
          [L(0.126, 0.2, -0.04), L(0.133, 0.2, 0.0), L(0.13, 0.2, 0.056), L(0.114, 0.2, 0.086), L(0.082, 0.2, 0.096)],
          [L(0.126, 0.15, -0.035), L(0.131, 0.15, 0.0), L(0.124, 0.145, 0.05), L(0.109, 0.14, 0.078), L(0.08, 0.14, 0.09)],
          [Pv(0.144, 0.118, -0.022), Pv(0.145, 0.105, 0.008), Pv(0.138, 0.08, 0.038), Pv(0.123, 0.052, 0.062), Pv(0.085, 0.03, 0.08)],
        ],
        rows(6, [0.007, 0.008, 0.007, 0.0055, 0.0055]),
      [[0, 0, 0, 0.2, 0.8], [0, 0, 0, 0.3, 1], [0, 0, 0, 0.4, 1], [0, 0, 0.1, 0.5, 1], [0, 0, 0.2, 0.6, 1], [0, 0, 0.3, 0.9, 1]],
    ),
      mirror: true,
    },
  ),
];

// ── Shoulder and arm ────────────────────────────────────────────────────────

/**
 * The deltoid's cap round the shoulder, front to back: its origin on the
 * clavicle, acromion and spine, rings over the head of the humerus, and its
 * insertion. The rings hang from the shoulder blade and do not turn with the
 * arm; only the insertion does.
 */
const DELTOID_ROWS: Pt[][] = [
  [Sc(0.13, 0.504, 0.035), Sc(0.165, 0.507, 0.017), Sc(0.2, 0.506, -0.006), Sc(0.19, 0.503, -0.038), Sc(0.15, 0.497, -0.08), Sc(0.115, 0.49, -0.11)],
  // Each ring narrows toward the lateral head, so the three heads close into a V on the insertion.
  // The front reaches round past the pectoral's tendon, which tucks in beneath it.
  ...[
    [0.0, 0.044, 1],
    [0.045, 0.04, 0.95],
    [0.085, 0.031, 0.7],
    [0.112, 0.022, 0.42],
  ].map(([y, r, s]) =>
    [-35, 10, 55, 95, 135, 170].map((deg0) => {
      // The hindmost fibres run straight from the spine of the blade to the arm, across the hollow behind the joint.
      if (y === 0 && deg0 === 170) return Sc(0.158, 0.443, -0.083);
      const deg = 60 + (deg0 - 60) * s;
      return Sw(r * Math.sin((deg * Math.PI) / 180) + 0.006, y, (r + (deg0 < 30 ? 0.005 : 0)) * Math.cos((deg * Math.PI) / 180) - 0.003);
    }),
  ),
  [Up(0.019, 0.128, 0.009), Up(0.02, 0.129, 0.008), Up(0.021, 0.13, 0.006), Up(0.021, 0.13, 0.004), Up(0.02, 0.129, 0.003), Up(0.019, 0.128, 0.002)],
];
// An upside-down pyramid, thickest just below the middle; the lateral head is the largest, the posterior wider and flatter.
const DELTOID_T = [
  [0.004, 0.004, 0.004, 0.004, 0.004, 0.004],
  [0.008, 0.01, 0.011, 0.01, 0.008, 0.006],
  [0.01, 0.013, 0.015, 0.014, 0.01, 0.007],
  [0.009, 0.011, 0.014, 0.013, 0.009, 0.006],
  [0.005, 0.006, 0.007, 0.007, 0.005, 0.004],
  [0.002, 0.002, 0.002, 0.002, 0.002, 0.002],
];
/** Fleshy from its origin; a short tendon on the humerus. */
const DELTOID_SINEW = [0, 0, 0, 0, 0.3, 1].map((v) => Array(6).fill(v));

const ARM: Part[] = [
  muscle(
    "deltoid",
    "shoulders",
    "upper",
    sheet(
      DELTOID_ROWS.map((r) => r.slice(0, 4)),
      DELTOID_T.map((r) => r.slice(0, 4)),
      DELTOID_SINEW.map((r) => r.slice(0, 4)),
    ),
  ),
  muscle(
    "posterior deltoid",
    "rear delts",
    "upper",
    sheet(
      DELTOID_ROWS.map((r) => r.slice(3)),
      DELTOID_T.map((r) => r.slice(3)),
      DELTOID_SINEW.map((r) => r.slice(3)),
    ),
  ),
  muscle(
    "biceps brachii",
    "biceps",
    "upper",
    F([Up(0.004, 0.05, 0.0269), Up(0.0031, 0.1, 0.0378), Up(0.0021, 0.15, 0.0406), Up(0.0, 0.2, 0.0354), Up(0.0021, 0.24, 0.0247)], [0.0087, 0.0203, 0.0238, 0.019, 0.0076], [0.0059, 0.0138, 0.0166, 0.0124, 0.0047], HUMERUS, { curl: 0.45, ends: [0.12, 0.15] }),
    tendon([Sc(0.163, 0.482, -0.012), Up(0.0, -0.016, 0.014), Up(0.009, 0.02, 0.022), Up(0.006, 0.055, 0.026)], 0.0025), // long head, over the humerus's head and down its groove
    K([Sc(0.16, 0.471, 0.024), Up(-0.008, 0.03, 0.026), Up(-0.002, 0.07, 0.03)], 0.003, 0.008, { tissue: "muscle", k: 0.004 }), // short head, from the coracoid
    tendon([Up(0.002, 0.235, 0.024), Up(0.004, 0.27, 0.02), Fo(0.01, 0.03, 0.01)], 0.0035, 0.003),
  ),
  muscle(
    "brachialis",
    "biceps",
    "upper",
    F([Up(0.0064, 0.12, 0.0177), Up(0.0053, 0.18, 0.0275), Up(0.0005, 0.24, 0.0298), Up(-0.0045, 0.272, 0.0266), Fo(-0.009, 0.026, 0.014)], [0.0195, 0.0297, 0.0282, 0.0194, 0.0073], [0.0058, 0.0146, 0.0168, 0.0126, 0.0044], HUMERUS, { curl: 0.5, ends: [0, 0.15], cord: [0.007, 0.003] }),
  ),
  muscle(
    "triceps brachii",
    "triceps",
    "upper",
    F([Up(0.0019, 0.04, -0.0237), Up(0.0031, 0.09, -0.0351), Up(-0.0003, 0.15, -0.0384), Up(-0.0036, 0.21, -0.0334), Up(-0.0053, 0.25, -0.0224)], [0.016, 0.0314, 0.034, 0.0288, 0.016], [0.0077, 0.0181, 0.0214, 0.0165, 0.0065], HUMERUS, { curl: 0.45, ends: [0.05, 0.14], taper: [0.2, 0.42], cord: [0.014, 0.004] }),
    K([Sc(0.15, 0.452, -0.036), Up(-0.012, 0.03, -0.022), Up(-0.01, 0.08, -0.032)], 0.004, 0.011, { tissue: "muscle", k: 0.006 }), // long head, from below the socket
    tendon([Up(-0.005, 0.245, -0.022), Up(-0.006, 0.27, -0.02), Fo(-0.008, -0.018, -0.024)], 0.007, 0.005),
  ),
  muscle("coracobrachialis", "biceps", "upper", F([Sc(0.158, 0.47, 0.02), Up(-0.012, 0.05, 0.014), Up(-0.01, 0.13, 0.006)], [0.006, 0.009, 0.005], [0.004, 0.007, 0.003], HUMERUS, { ends: [0.15, 0.1] })),
  // Forearm: the extensors behind and on the thumb side, from the lateral epicondyle; the flexors in front, from the medial.
  muscle(
    "brachioradialis",
    "forearms",
    "fore",
    F([Up(0.02, 0.19, 0.006), Up(0.032, 0.26, 0.012), Fo(0.0395, 0.04, 0.0153), Fo(0.0322, 0.1, 0.015), Fo(0.0245, 0.15, 0.0102)], [0.0088, 0.0144, 0.0169, 0.0132, 0.0055], [0.0059, 0.0113, 0.0127, 0.0085, 0.0036], FOREARM, { curl: 0.3, ends: [0.03, 0.12], taper: [0.2, 0.42], cord: [0.006, 0.003] }),
    tendon([Fo(0.024, 0.15, 0.01), Fo(0.027, 0.215, 0.004)], 0.0025),
  ),
  muscle(
    "wrist extensors",
    "forearms",
    "fore",
    F([Up(0.028, 0.24, -0.004), Fo(0.0343, 0.04, -0.0107), Fo(0.0276, 0.11, -0.0138), Fo(0.0203, 0.15, -0.0142)], [0.0075, 0.0138, 0.0115, 0.0054], [0.0057, 0.0104, 0.0078, 0.0034], FOREARM, { curl: 0.3, ends: [0.06, 0.1], taper: [0.25, 0.45] }),
    F([Up(0.03, 0.272, -0.01), Fo(0.0172, 0.05, -0.0258), Fo(0.0075, 0.12, -0.0237), Fo(0.0031, 0.17, -0.0184)], [0.0064, 0.015, 0.0138, 0.0075], [0.0046, 0.0091, 0.0078, 0.0034], FOREARM, { curl: 0.3, ends: [0.06, 0.1], taper: [0.25, 0.45] }),
    F([Fo(0.0021, 0.03, -0.0226), Fo(-0.0128, 0.12, -0.0213), Fo(-0.0183, 0.19, -0.0132)], [0.0064, 0.0092, 0.0043], [0.0046, 0.0065, 0.0034], FOREARM, { ends: [0.05, 0.12], taper: [0.25, 0.45] }),
    tendon([Fo(0.003, 0.17, -0.018), Fo(0.0, 0.23, -0.02), Hn(0.0, -0.05, -0.03)], 0.003),
    band([Fo(0.012, 0.15, -0.019), Fo(0.006, 0.2, -0.019), Fo(0.003, 0.228, -0.019)], [0.008, 0.012, 0.013], 0.0025, FOREARM), // the finger and thumb extensors' tendons, fanned over the back of the wrist
  ),
  muscle(
    "wrist flexors",
    "forearms",
    "fore",
    F([Up(-0.04, 0.272, 0.004), Fo(-0.0234, 0.04, 0.0258), Fo(-0.0095, 0.1, 0.0284), Fo(-0.0021, 0.16, 0.019)], [0.01, 0.0233, 0.0209, 0.0111], [0.0073, 0.0161, 0.0147, 0.0061], FOREARM, { curl: 0.5, ends: [0.05, 0.1], taper: [0.25, 0.45] }),
    F([Up(-0.038, 0.27, -0.006), Fo(-0.0272, 0.05, -0.0045), Fo(-0.0258, 0.13, 0.0045), Fo(-0.0196, 0.19, 0.0062)], [0.0067, 0.0123, 0.0111, 0.0055], [0.0048, 0.0103, 0.0088, 0.0036], FOREARM, { ends: [0.05, 0.12], taper: [0.25, 0.45] }),
    tendon([Fo(-0.002, 0.16, 0.018), Fo(0.0, 0.22, 0.012), Hn(0.0, -0.06, -0.004)], 0.0035),
    band([Fo(-0.008, 0.14, 0.016), Fo(-0.004, 0.19, 0.013), Fo(-0.002, 0.226, 0.011)], [0.012, 0.012, 0.011], 0.0045, FOREARM), // the finger flexors' tendons, bundled for the carpal tunnel
  ),
  muscle("pronator teres", "forearms", "fore", F([Up(-0.036, 0.255, 0.01), Fo(-0.0093, 0.03, 0.0278), Fo(0.0208, 0.1, 0.0125)], [0.0069, 0.0119, 0.0057], [0.0065, 0.01, 0.0039], FOREARM, { ends: [0.05, 0.25], cord: [0.007, 0.003] })),
];

// ── Hip and thigh ───────────────────────────────────────────────────────────

const HIP_THIGH: Part[] = [
  // From the back of the ilium (its upper border from just above the PSIS, thin, obliquely down to the
  // greater trochanter), the sacrum and the tailbone, down and out over the hip to the iliotibial band and the femur.
  muscle(
    "gluteus maximus",
    "glutes",
    "thigh",
    sheet(
      [
        [Pv(0.062, 0.085, -0.108), Pv(0.05, 0.06, -0.115), Pv(0.03, 0.02, -0.115), Pv(0.022, -0.02, -0.112), Pv(0.012, -0.06, -0.1)],
        [Pv(0.09, 0.07, -0.112), Pv(0.083, 0.045, -0.122), Pv(0.07, 0.01, -0.125), Pv(0.06, -0.035, -0.118), Pv(0.05, -0.075, -0.098)],
        [Pv(0.122, 0.035, -0.09), Pv(0.12, 0.008, -0.106), Pv(0.114, -0.022, -0.111), Pv(0.105, -0.055, -0.102), Pv(0.095, -0.09, -0.082)],
        [Th(0.072, 0.0, -0.045), Th(0.074, 0.03, -0.05), Th(0.068, 0.06, -0.054), Th(0.058, 0.09, -0.054), Th(0.046, 0.12, -0.045)],
        [Th(0.075, 0.04, -0.02), Th(0.075, 0.06, -0.025), Th(0.07, 0.08, -0.03), Th(0.06, 0.1, -0.03), Th(0.05, 0.12, -0.025)],
      ],
      [
        [0.005, 0.006, 0.006, 0.006, 0.005],
        [0.006, 0.011, 0.013, 0.012, 0.009],
        [0.007, 0.012, 0.015, 0.013, 0.008],
        [0.009, 0.011, 0.011, 0.009, 0.006],
        [0.004, 0.004, 0.004, 0.004, 0.004],
      ],
      [[0.3, 0.3, 0.3, 0.3, 0.3], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0.4, 0.3, 0, 0, 0], [1, 1, 1, 1, 1]],
    ),
  ),
  muscle(
    "gluteus medius",
    "abductors",
    "thigh",
    sheet(
      [
        [Pv(0.13, 0.075, 0.04), Pv(0.143, 0.1, 0.01), Pv(0.143, 0.112, -0.025), Pv(0.128, 0.11, -0.06), Pv(0.1, 0.1, -0.09)],
        [Pv(0.137, 0.05, 0.035), Pv(0.14, 0.07, 0.005), Pv(0.138, 0.075, -0.03), Pv(0.13, 0.07, -0.06), Pv(0.115, 0.06, -0.085)],
        [Pv(0.142, 0.015, 0.02), Pv(0.145, 0.025, 0.0), Pv(0.145, 0.025, -0.025), Pv(0.14, 0.02, -0.05), Pv(0.13, 0.015, -0.065)],
        [Th(0.068, -0.01, 0.008), Th(0.072, -0.005, 0.0), Th(0.072, 0.0, -0.008), Th(0.07, 0.0, -0.016), Th(0.066, 0.002, -0.022)],
      ],
      [
        [0.004, 0.004, 0.004, 0.004, 0.004],
        [0.009, 0.01, 0.011, 0.01, 0.008],
        [0.01, 0.011, 0.011, 0.011, 0.009],
        [0.004, 0.004, 0.004, 0.004, 0.004],
      ],
      [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [1, 1, 1, 1, 1]],
    ),
  ),
  muscle(
    "deep hip rotators",
    "glutes",
    "thigh",
    F([Pv(0.035, 0.0, -0.096), Pv(0.07, -0.015, -0.076), Th(0.04, 0.02, -0.036)], [0.02, 0.025, 0.014], [0.011, 0.013, 0.007], [Pv(0.06, 0.2, -0.02), Pv(0.06, -0.2, -0.02)], { ends: [0, 0.3], cord: [0.008, 0.004] }),
  ),
  muscle(
    "tensor fasciae latae",
    "abductors",
    "thigh",
    F([Pv(0.13, 0.058, 0.044), Th(0.064, 0.02, 0.036), Th(0.079, 0.1, 0.02)], [0.011, 0.015, 0.011], [0.006, 0.009, 0.005], THIGH, { ends: [0.08, 0.05], taper: [0.2, 0.3] }),
    // The iliotibial band, lying on vastus lateralis all the way down (path set from its measured surface).
    band([Th(0.079, 0.085, 0.018), Th(0.0855, 0.125, 0.011), Th(0.085, 0.17, 0.006), Th(0.081, 0.22, 0.003), Th(0.0745, 0.28, 0.0), Th(0.06, 0.38, 0.002), Sh(0.036, 0.025, 0.01)], [0.01, 0.015, 0.018, 0.019, 0.018, 0.014, 0.008], 0.0016, THIGH),
  ),
  muscle(
    "iliopsoas",
    undefined,
    "thigh",
    F([L(0.035, 0.2, -0.02), L(0.045, 0.13, -0.005), Pv(0.07, 0.06, 0.02), Pv(0.085, 0.0, 0.042), Th(-0.006, 0.03, 0.026), Th(0.02, 0.06, 0.0)], [0.0135, 0.0204, 0.0319, 0.0255, 0.0178, 0.009], [0.0125, 0.022, 0.022, 0.0188, 0.0141, 0.0063], [L(0, 0.2, 0.02), Th(0, 0.15, 0)], { ends: [0, 0.2], cord: [0.007, 0.004] }),
  ),
  muscle(
    "sartorius",
    undefined,
    "thigh",
    F([Pv(0.122, 0.045, 0.062), Th(0.0202, 0.06, 0.0767), Th(-0.0121, 0.15, 0.0748), Th(-0.0425, 0.25, 0.0527), Th(-0.0577, 0.34, 0.0122), Th(-0.0505, 0.41, -0.0142), Sh(-0.035, 0.05, 0.0)], [0.0105, 0.0143, 0.0143, 0.0143, 0.0132, 0.0099, 0.0052], [0.0033, 0.0047, 0.0053, 0.0053, 0.0047, 0.0036, 0.0022], THIGH, { curl: 0.2, ends: [0.04, 0.14], taper: [0.12, 0.3], cord: [0.006, 0.003] }),
  ),
  muscle(
    "rectus femoris",
    "quads",
    "thigh",
    F([Pv(0.106, 0.016, 0.046), Th(0.0156, 0.05, 0.0541), Th(0.0125, 0.15, 0.0647), Th(0.0083, 0.25, 0.0613), Th(0.004, 0.33, 0.0506)], [0.0084, 0.0178, 0.0244, 0.0222, 0.0137], [0.0055, 0.0122, 0.0158, 0.0134, 0.0066], THIGH, { curl: 0.4, steps: 5, ends: [0.1, 0.1], taper: [0.22, 0.36], cord: [0.011, 0.004] }),
    band([Th(0.0055, 0.29, 0.0555), Th(0.003, 0.33, 0.05), Th(0.001, 0.37, 0.044), Th(0.0, 0.412, 0.036)], [0.011, 0.014, 0.018, 0.019], 0.0035, THIGH), // the quadriceps tendon, broad on to the top of the kneecap
  ),
  muscle(
    "vastus lateralis",
    "quads",
    "thigh",
    F([Th(0.066, 0.04, 0.0044), Th(0.07, 0.12, 0.0085), Th(0.064, 0.22, 0.011), Th(0.054, 0.31, 0.0201), Th(0.0351, 0.37, 0.0333), Th(0.017, 0.413, 0.033)], [0.032, 0.05, 0.048, 0.036, 0.0137, 0.007], [0.013, 0.017, 0.017, 0.015, 0.0077, 0.004], FEMUR, { curl: 0.45, steps: 5, ends: [0.04, 0.14], taper: [0.2, 0.36], cord: [0.012, 0.004] }),
  ),
  muscle(
    "vastus medialis",
    "quads",
    "thigh",
    F([Th(-0.006, 0.12, 0.0226), Th(-0.024, 0.24, 0.0332), Th(-0.0414, 0.33, 0.0344), Th(-0.0358, 0.37, 0.0339), Th(-0.0165, 0.386, 0.039), Th(-0.014, 0.414, 0.034)], [0.0134, 0.0225, 0.03, 0.025, 0.0112, 0.007], [0.0062, 0.0152, 0.0228, 0.0182, 0.0062, 0.004], FEMUR, { curl: 0.4, steps: 5, ends: [0, 0.06], taper: [0.1, 0.36], cord: [0.012, 0.004] }),
  ),
  muscle(
    "vastus intermedius",
    "quads",
    "thigh",
    // Deep: between the front of the femur and the back of rectus femoris, never level with it (thickness authored to fit that space).
    F([Th(0.0353, 0.07, 0.0286), Th(0.0258, 0.18, 0.0395), Th(0.0119, 0.3, 0.0375), Th(0.0037, 0.36, 0.029)], [0.0232, 0.0363, 0.0331, 0.018], [0.0096, 0.0155, 0.0115, 0.007], FEMUR, { curl: 0.5, ends: [0, 0.08], taper: [0.1, 0.3], cord: [0.012, 0.004] }),
  ),
  muscle("patellar ligament", "quads", "shin", band([Th(0.0, 0.442, 0.039), Sh(0.0, 0.025, 0.032), Sh(0.0, 0.045, 0.0275), Sh(0.0, 0.058, 0.0245)], [0.012, 0.013, 0.014, 0.012], 0.0025, TIBIA)),
  muscle(
    "adductor longus",
    "adductors",
    "thigh",
    F([Pv(0.025, -0.035, 0.05), Th(-0.055, 0.06, 0.044), Th(-0.042, 0.14, 0.0249), Th(-0.0161, 0.21, 0.0022)], [0.014, 0.03, 0.0259, 0.0114], [0.01, 0.018, 0.0161, 0.0051], THIGH, { steps: 5, ends: [0.12, 0.06], taper: [0.36, 0.25], cord: [0.006, 0.004] }),
  ),
  muscle(
    "adductor magnus",
    "adductors",
    "thigh",
    F([Pv(0.05, -0.082, -0.015), Th(-0.056, 0.1, -0.027), Th(-0.05, 0.2, -0.0226), Th(-0.044, 0.3, -0.0166), Th(-0.0408, 0.37, -0.0123)], [0.028, 0.05, 0.042, 0.03, 0.0089], [0.015, 0.022, 0.02, 0.016, 0.0049], THIGH, { ends: [0.05, 0.08], taper: [0.28, 0.36], cord: [0.008, 0.004] }),
  ),
  muscle(
    "gracilis",
    "adductors",
    "thigh",
    F([Pv(0.012, -0.062, 0.036), Th(-0.067, 0.1, 0.0), Th(-0.066, 0.25, -0.0103), Th(-0.0583, 0.38, -0.0204), Sh(-0.036, 0.06, 0.0)], [0.0133, 0.0172, 0.0123, 0.0073, 0.0044], [0.0049, 0.0089, 0.0074, 0.0044, 0.0024], THIGH, { curl: 0.2, ends: [0.04, 0.24], taper: [0.2, 0.35] }),
  ),
  muscle("pectineus", "adductors", "thigh", F([Pv(0.05, -0.016, 0.046), Th(-0.038, 0.03, 0.038), Th(-0.0208, 0.065, 0.0187)], [0.0136, 0.0168, 0.0091], [0.0076, 0.0113, 0.0051], THIGH, { ends: [0.05, 0.1] })),
  // Hamstrings, from the sitting bone: biceps femoris out to the fibula, the semis in to the tibia.
  muscle(
    "biceps femoris",
    "hamstrings",
    "thigh",
    F([Pv(0.07, -0.09, -0.036), Th(-0.0103, 0.12, -0.0516), Th(0.0155, 0.22, -0.0557), Th(0.0307, 0.32, -0.0491), Th(0.0402, 0.38, -0.0362)], [0.0103, 0.0213, 0.0234, 0.0171, 0.0083], [0.0085, 0.019, 0.0205, 0.0145, 0.0053], THIGH, { ends: [0.08, 0.12], taper: [0.25, 0.38] }),
    F([Th(0.0182, 0.16, -0.0222), Th(0.0308, 0.25, -0.0308), Th(0.0408, 0.33, -0.0306), Th(0.0422, 0.39, -0.0301)], [0.0103, 0.016, 0.0139, 0.0072], [0.0053, 0.0101, 0.009, 0.0042], THIGH, { ends: [0, 0.1], taper: [0.1, 0.35] }), // short head, from the back of the femur
    tendon([Th(0.04, 0.375, -0.036), Th(0.045, 0.42, -0.03), Sh(0.042, 0.028, -0.024)], 0.004),
  ),
  muscle(
    "semitendinosus",
    "hamstrings",
    "thigh",
    F([Pv(0.062, -0.09, -0.036), Th(-0.0365, 0.12, -0.0646), Th(-0.0363, 0.22, -0.0643), Th(-0.0405, 0.3, -0.0476)], [0.0106, 0.0182, 0.0182, 0.0106], [0.0079, 0.014, 0.0127, 0.0068], THIGH, { ends: [0.08, 0.12], taper: [0.25, 0.42] }),
    tendon([Th(-0.04, 0.3, -0.046), Th(-0.047, 0.38, -0.032), Sh(-0.032, 0.03, -0.012), Sh(-0.03, 0.065, 0.004)], 0.003),
  ),
  muscle(
    "semimembranosus",
    "hamstrings",
    "thigh",
    F([Pv(0.06, -0.085, -0.025), Th(-0.0384, 0.14, -0.044), Th(-0.0493, 0.26, -0.0493), Th(-0.0484, 0.36, -0.0377), Sh(-0.03, 0.02, -0.02)], [0.011, 0.0218, 0.0267, 0.0195, 0.0067], [0.0072, 0.0172, 0.0201, 0.0143, 0.0048], THIGH, { ends: [0.26, 0.1], taper: [0.22, 0.32], cord: [0.012, 0.003] }),
  ),
];

// ── Lower leg ───────────────────────────────────────────────────────────────

const LEG: Part[] = [
  muscle(
    "gastrocnemius",
    "calves",
    "shin",
    F([Th(-0.025, 0.39, -0.03), Sh(-0.0279, 0.05, -0.0517), Sh(-0.0278, 0.12, -0.065), Sh(-0.0194, 0.2, -0.0592), Sh(-0.0101, 0.25, -0.0499)], [0.0112, 0.0252, 0.0277, 0.0202, 0.0089], [0.0087, 0.0185, 0.0215, 0.0154, 0.0049], TIBIA, { curl: 0.4, ends: [0.05, 0.04], taper: [0.25, 0.35], cord: [0.01, 0.003] }),
    F([Th(0.025, 0.39, -0.028), Sh(0.0249, 0.05, -0.0505), Sh(0.0249, 0.11, -0.0602), Sh(0.0168, 0.17, -0.0569), Sh(0.0083, 0.21, -0.0499)], [0.0089, 0.0202, 0.0214, 0.0151, 0.0068], [0.0074, 0.0154, 0.0169, 0.0123, 0.0049], TIBIA, { curl: 0.4, ends: [0.05, 0.04], taper: [0.25, 0.35], cord: [0.01, 0.003] }),
  ),
  muscle(
    "soleus",
    "calves",
    "shin",
    F([Sh(0.0273, 0.06, -0.0319), Sh(0.0085, 0.15, -0.0521), Sh(0.0026, 0.25, -0.046), Sh(-0.0001, 0.32, -0.036), Sh(0.0006, 0.36, -0.03)], [0.0312, 0.0543, 0.046, 0.026, 0.0124], [0.009, 0.0226, 0.017, 0.009, 0.005], TIBIA, { curl: 0.5, ends: [0, 0.05], taper: [0.1, 0.4], cord: [0.014, 0.004] }),
    band([Sh(0.0, 0.26, -0.047), Sh(0.0, 0.34, -0.041), Sh(0.002, 0.4, -0.036), Ft(0.004, -0.05, -0.03), Ft(0.004, -0.061, -0.046)], [0.014, 0.01, 0.008, 0.008, 0.009], 0.003, TIBIA), // Achilles tendon
  ),
  // Tibialis posterior and the long toe flexors, deep to the soleus between tibia and fibula.
  muscle(
    "deep calf flexors",
    "calves",
    "shin",
    F([Sh(0.0087, 0.08, -0.0251), Sh(0.0126, 0.18, -0.0318), Sh(0.008, 0.28, -0.0294), Sh(-0.0017, 0.36, -0.021)], [0.0181, 0.028, 0.0242, 0.0113], [0.0063, 0.0126, 0.011, 0.005], TIBIA, { ends: [0.05, 0.12], taper: [0.2, 0.4] }),
    tendon([Sh(-0.002, 0.36, -0.02), Sh(-0.02, 0.42, -0.016), Ft(-0.028, 0.0, -0.035), Ft(-0.03, 0.04, -0.05)], 0.0028),
  ),
  muscle(
    "tibialis anterior",
    undefined,
    "shin",
    F([Sh(0.019, 0.06, 0.0211), Sh(0.0227, 0.15, 0.0281), Sh(0.0178, 0.25, 0.0242), Sh(0.0084, 0.33, 0.0206)], [0.011, 0.0144, 0.012, 0.0066], [0.0095, 0.0141, 0.0099, 0.0048], TIBIA, { ends: [0.05, 0.14], taper: [0.2, 0.42] }),
    tendon([Sh(0.008, 0.33, 0.02), Sh(0.0, 0.41, 0.026), Ft(-0.012, 0.03, -0.008), Ft(-0.022, 0.06, -0.034)], 0.0035, 0.003),
  ),
  muscle(
    "extensor digitorum longus",
    undefined,
    "shin",
    F([Sh(0.0361, 0.05, 0.0063), Sh(0.0384, 0.15, 0.0123), Sh(0.0328, 0.26, 0.0144), Sh(0.0206, 0.35, 0.0164)], [0.0078, 0.0113, 0.01, 0.0056], [0.0062, 0.0106, 0.0091, 0.0037], TIBIA, { ends: [0.05, 0.14], taper: [0.2, 0.42] }),
    tendon([Sh(0.02, 0.35, 0.016), Sh(0.012, 0.42, 0.024), Ft(0.006, 0.05, -0.02), Ft(0.008, 0.11, -0.05)], 0.0028),
  ),
  muscle(
    "fibularis",
    undefined,
    "shin",
    F([Sh(0.0464, 0.04, -0.0101), Sh(0.0501, 0.15, -0.0104), Sh(0.0446, 0.27, -0.0125), Sh(0.0369, 0.34, -0.0162)], [0.009, 0.0138, 0.0125, 0.0067], [0.0074, 0.0121, 0.0106, 0.0049], TIBIA, { ends: [0.05, 0.14], taper: [0.2, 0.42] }),
    tendon([Sh(0.036, 0.34, -0.018), Sh(0.035, 0.42, -0.028), Ft(0.035, 0.0, -0.05), Ft(0.045, 0.05, -0.064)], 0.003),
  ),
];

export const MUSCULATURE: Part[] = [...HEAD_NECK, ...BACK_MUSCLES, ...FRONT_MUSCLES, ...ARM, ...HIP_THIGH, ...LEG];
