import type { V3 } from "../types.js";
import { cross, mix, norm, sub } from "../vec.js";
import { B, C, E, K, M, P, S, type Landmark, type Part, type Shape } from "./layer.js";

// The skeleton layer: the bones a body is built on, placed in the rig's bone
// frames on the reference figure (an adult male, 1.78 m). Positions follow
// published anthropometry: Drillis & Contini's segment fractions of stature,
// ANSUR II landmark heights, and Bell's hip-joint centre from the pelvis's
// bony landmarks. Every bone lives in the frame of the rig bone that moves
// it, so the skeleton follows any pose the solver gives.
//
// Frames: x is the figure's left on central bones and lateral on limbs, y
// runs along the bone (up the trunk, down the limbs from the proximal joint),
// z is the front. The foot's y runs heel → toe and its z is up.

/** The front of the sternum at height `y`; the jugular notch is at 0.494, level with the T2–T3 disc. */
const sternumZ = (y: number) => 0.046 + ((0.494 - y) * 0.05) / 0.184;

// ── Spine ───────────────────────────────────────────────────────────────────

/** Thoracic vertebra `i` (1–12): body centre height and depth in the torso frame. Kyphosis peaks at T7. */
const thoracic = (i: number, lift = true): [y: number, z: number] => [0.532 - (i - 1) * 0.0243 + (lift ? UPPER_THORACIC_LIFT[i - 1] ?? 0 : 0), -0.045 - 0.03 * Math.sin((Math.PI * (i - 1)) / 12)];

/** T1–T3 raised in the torso frame (m), fading to 0 at T4: authored, so the C7 raised below (to meet the ANSUR II cervicale − suprasternale height, 78.7 mm male / 66.0 mm female) keeps a C7–T1 pitch of about 22 mm. Ribs 1–3 follow it at their heads and fade it out along the shaft (full at the head, half at the tubercle, none from the angle on), so their anterior ends and shafts stay put. */
const UPPER_THORACIC_LIFT = [0.012, 0.008, 0.004];

const THORACIC: Shape[] = Array.from({ length: 12 }, (_, n) => {
  const i = n + 1;
  const t = n / 11;
  const [y, z] = thoracic(i);
  const drop = 0.008 + 0.017 * Math.sin(Math.PI * t);
  const shapes: Shape[] = [
    E([0, y, z], [0.014 + 0.008 * t, 0.0092 + 0.003 * t, 0.012 + 0.005 * t]),
    M(C([0.008, y, z - 0.012], [0.006, y - 0.003, z - 0.026], 0.005, 0.005)), // arch
    C([0, y - 0.002, z - 0.024], [0, y - drop, z - 0.05], 0.0042, 0.0032), // spinous process
    M(C([0.01, y + 0.003, z - 0.018], [0.03 - 0.008 * t, y + 0.005, z - 0.03], 0.0045, 0.004)), // transverse
  ];
  if (i < 12) shapes.push(E([0, y - 0.0122, z + 0.0005], [0.014 + 0.008 * t, 0.0022, 0.011 + 0.005 * t], { tissue: "disc" }));
  return shapes;
}).flat();

const LUMBAR_LEVELS: [y: number, z: number][] = [
  [0.232, -0.05],
  [0.197, -0.04],
  [0.162, -0.033],
  [0.127, -0.031],
  [0.092, -0.037],
];

const LUMBAR: Shape[] = LUMBAR_LEVELS.flatMap(([y, z], n) => [
  E([0, y, z], [0.022 + 0.001 * n, 0.0125, 0.016 + 0.0005 * n]),
  E([0, y + 0.0175, z + 0.002], [0.021 + 0.001 * n, 0.003, 0.015], { tissue: "disc" }),
  M(C([0.009, y + 0.002, z - 0.014], [0.008, y, z - 0.03], 0.0055, 0.005)), // arch
  M(E([0.014, y + 0.008, z - 0.03], [0.006, 0.01, 0.006])), // facets
  E([0, y - 0.002, z - 0.045], [0.0035, 0.011, 0.014]), // spinous process, a hatchet
  // Transverse process: tip-to-tip widths of 68, 75, 84, 79 and 86 mm at L1-L5 (Bonczar et al. 2024, Surg Radiol Anat 47:22, doi 10.1007/s00276-024-03509-4; pooled means, the paper does not say where they are taken)
  // put the tips 3.4-4.3 cm from the midline; L1-L4 were already past that. L5 is lengthened to 4.1 cm and the base thickened to a 6.5 mm radius (both authored, not measured), so the process is a plate-like lever and not a rod.
  M(C([0.012, y + 0.001, z - 0.02], [n === 2 ? 0.045 : n === 4 ? 0.041 : 0.038, y + 0.002, z - 0.026], 0.0065, 0.0042)), // transverse
]);

/** Cervical vertebrae C7 → C2 in the neck frame (origin at the chest point, torso y 0.5; y up to the head).
 * ESTIMATED (F7, accepted 2026-12-15 as an interim estimate): C7 is raised so cervicale − suprasternale meets ANSUR II
 * (`ansur2`, 78.7 mm male / 66.0 mm female) with C2 and the head unmoved, which compresses the levels to a 12.5 mm pitch
 * (was 16 mm) and the bodies/discs below to approx. 9.0 / 2.8 mm tall (were 11.6 / 3.2 mm). Fitted, not from a vertebral-geometry source. */
const CERVICAL_LEVELS: [y: number, z: number][] = [
  [0.066, -0.04],
  [0.0785, -0.033],
  [0.091, -0.026],
  [0.1035, -0.02],
  [0.116, -0.015],
  [0.129, -0.012],
];

const CERVICAL: Shape[] = [
  ...CERVICAL_LEVELS.flatMap(([y, z], n) => {
    const c7 = n === 0;
    const c2 = n === 5;
    return [
      E([0, y, z], [c7 ? 0.014 : 0.012, 0.0045, c7 ? 0.01 : 0.009]),
      E([0, y + 0.0066, z + 0.001], [0.011, 0.0014, 0.008], { tissue: "disc" }),
      M(E([0.016, y, z - 0.015], [0.006, 0.009, 0.007])), // articular pillars
      M(C([0.008, y, z - 0.004], [0.025, y, z - 0.006], 0.0035, 0.003)), // transverse
      M(C([0.012, y, z - 0.02], [0.004, y - 0.002, z - 0.03], 0.0035, 0.0035)), // lamina
      C([0, y - 0.002, z - 0.028], [0, y - (c7 ? 0.002 : 0.008), z - (c7 ? 0.05 : c2 ? 0.042 : 0.034)], c2 ? 0.005 : 0.004, c7 ? 0.0045 : 0.0035),
    ];
  }),
  C([0, 0.132, -0.01], [0, 0.157, -0.008], 0.005, 0.0045), // dens
  // Atlas: a ring under the skull.
  E([0, 0.152, 0.003], [0.008, 0.005, 0.004]),
  M(E([0.018, 0.152, -0.01], [0.008, 0.007, 0.01])),
  M(K([[0.018, 0.152, -0.018], [0.012, 0.152, -0.034], [0, 0.152, -0.04]], 0.0035, 0.0035)),
  M(C([0.022, 0.152, -0.01], [0.036, 0.152, -0.013], 0.004, 0.0035)),
  // Larynx and windpipe (cartilage): the Adam's apple and the rings below it.
  E([0, 0.09, 0.034], [0.016, 0.017, 0.011], { tissue: "cartilage", rot: [10, 0, 0] }),
  C([0, 0.07, 0.026], [0, -0.04, 0.01], 0.0095, 0.009, { tissue: "cartilage" }),
  E([0, 0.122, 0.03], [0.018, 0.004, 0.012], { tissue: "bone" }), // hyoid
];

// ── Ribcage ─────────────────────────────────────────────────────────────────

/** Per rib: lateral half-width, bony front end [x, y], and where its cartilage joins (sternum, or the cartilage above), or null for floating ribs. */
const RIBS: [w: number, end: [number, number], joins: [number, number] | null][] = [
  [0.062, [0.042, 0.486], [0.024, 0.479]],
  [0.09, [0.058, 0.446], [0.022, 0.453]],
  [0.108, [0.072, 0.41], [0.02, 0.424]],
  [0.12, [0.083, 0.38], [0.02, 0.396]],
  [0.129, [0.093, 0.347], [0.02, 0.369]],
  [0.135, [0.1, 0.314], [0.019, 0.341]],
  [0.139, [0.105, 0.284], [0.018, 0.317]],
  [0.141, [0.112, 0.256], [0.062, 0.289]],
  [0.14, [0.12, 0.228], [0.088, 0.262]],
  [0.136, [0.126, 0.202], [0.108, 0.236]],
  [0.124, [0.12, 0.2], null],
  [0.095, [0.088, 0.214], null],
];

/** The front of the ribcage at height `y`, `x` from the midline. */
const frontZ = (x: number, y: number) => sternumZ(y) - 4.5 * (x - 0.02) ** 2 - 0.008;

const RIBCAGE: Shape[] = RIBS.flatMap(([w, [xe, ye], joins], n) => {
  const [ys, zv] = thoracic(n + 1, false);
  const lift = UPPER_THORACIC_LIFT[n] ?? 0;
  const zb = zv - 0.04;
  const floating = !joins;
  const zm = n === 11 ? -0.06 : n === 10 ? -0.03 : -0.022;
  const ze = n === 11 ? -0.05 : n === 10 ? 0.0 : frontZ(xe, ye);
  const yw = ys - 0.045;
  const pts: V3[] = [
    [0.018, ys + lift, zv],
    [0.032, ys + lift - 0.002, zv - 0.022],
    [Math.max(0.4 * w, 0.042), ys + lift / 2 - 0.008, zb],
    [0.82 * w, ys - 0.024, (zb + zm) / 2 - 0.012],
  ];
  if (n < 11) pts.push([w, yw, zm]);
  if (!floating) pts.push([(w + xe) / 2 + 0.012, (yw + ye) / 2, (zm + ze) / 2 + 0.012]);
  pts.push([xe, ye, ze]);
  const shapes: Shape[] = [M(K(pts, 0.0048, n > 9 ? 0.0035 : 0.0045, { steps: 4 }))];
  if (joins) {
    const [xc, yc] = joins;
    const zc = n < 7 ? sternumZ(yc) - 0.004 : frontZ(xc, yc);
    // Costal cartilage of ribs 2-7 thickened to a 6.5 mm radius (authored/estimated: no cartilage cross-section source was found) so the front of the cage closes up.
    shapes.push(M(K([[xe, ye, ze], [(xe + xc) / 2, (ye + yc) / 2 - (n < 7 ? 0 : 0.006), (ze + zc) / 2 + 0.006], [xc, yc, zc]], n > 0 && n < 7 ? 0.0065 : 0.0045, n > 0 && n < 7 ? 0.0065 : 0.004, { tissue: "cartilage", steps: 3 })));
  }
  return shapes;
});

const STERNUM: Shape[] = [
  E([0, 0.473, 0.051], [0.025, 0.022, 0.0075], { rot: [-17, 0, 0] }), // manubrium
  E([0, 0.382, 0.07], [0.017, 0.064, 0.0075], { rot: [-17, 0, 0] }), // body
  E([0, 0.3, 0.093], [0.009, 0.0175, 0.004], { rot: [-17, 0, 0], tissue: "cartilage" }), // xiphoid
  M(E([0.026, 0.493, 0.044], [0.009, 0.008, 0.009])), // the clavicle's sternal end
];

// ── Shoulder girdle (shoulder-blade frame: the chest's, glided with the arm) ──

const SA: V3 = [0.07, 0.512, -0.112]; // superior angle, level with T2
const IA: V3 = [0.088, 0.36, -0.124]; // inferior angle, just below T7
const GN: V3 = [0.152, 0.462, -0.03]; // neck of the glenoid
const SCAP_N = norm(cross(sub(IA, SA), sub(GN, SA)));

/** The blade between its borders: a thin sheet from the medial border to the glenoid's neck, hollowed in front to lie on the ribs. */
const SCAPULA_BODY: Shape = (() => {
  const back = SCAP_N[2] < 0 ? SCAP_N : (SCAP_N.map((v) => -v) as V3);
  const vs = [0, 0.3, 0.6, 0.85];
  const rows = vs.map((v) =>
    [0, 0.25, 0.5, 0.75, 1].map((u): V3 => {
      const p = mix(mix(SA, IA, u), GN, v);
      // The blade bows backwards over its middle. Above the spine (columns a quarter and a half way down the medial border) the bow is
      // replaced by a hollow, so the supraspinous fossa lies below the rim of the superior border. Its 6 mm depth is authored: no published fossa depth was found.
      const fossa = u === 0.25 ? 1 : u === 0.5 ? 0.5 : 0, arc = Math.sin((Math.PI * v) / 0.85);
      const bow = 0.005 * Math.sin(Math.PI * u) * arc * (1 - fossa) - 0.006 * fossa * arc;
      return [p[0] + back[0] * bow, p[1] + back[1] * bow, p[2] + back[2] * bow];
    }),
  );
  return S(rows, vs.map((v) => [0, 0, 0, 0, 0].map(() => (v > 0.8 ? 0.006 : 0.003))), { k: 0.006 });
})();

const SHOULDER_GIRDLE: Shape[] = [
  // Clavicle: an S from the sternum to the acromion, nearly level, its inner two thirds bowed forward.
  K([{ bone: "torso", p: [0.026, 0.493, 0.044] }, { bone: "torso", p: [0.07, 0.499, 0.052] }, [0.128, 0.499, 0.028], [0.18, 0.5, -0.002]], 0.0075, 0.0058, { steps: 4 }),
  // Shoulder blade: a triangle of thin bone on the back of the ribcage.
  C(SA, IA, 0.0045, 0.0045), // medial border
  C(IA, GN, 0.0055, 0.0075), // lateral border
  C(SA, GN, 0.0035, 0.0045), // superior border
  SCAPULA_BODY,
  K([[0.074, 0.478, -0.12], [0.11, 0.486, -0.118], [0.15, 0.492, -0.088], [0.176, 0.497, -0.042]], 0.0045, 0.0062), // spine
  E([0.19, 0.497, -0.014], [0.022, 0.0055, 0.016], { rot: [0, 20, 0] }), // acromion
  E([0.162, 0.468, -0.008], [0.006, 0.018, 0.012], { rot: [0, -30, 0] }), // glenoid
  K([[0.15, 0.468, -0.03], [0.152, 0.479, -0.005], [0.16, 0.471, 0.02]], 0.006, 0.0045), // coracoid
];

// ── Pelvis (pelvis frame; hip joints at ±0.095, -0.02, 0) ──────────────────

const ASIS: V3 = [0.125, 0.055, 0.05];
const PSIS: V3 = [0.045, 0.058, -0.105];
const CREST: V3[] = [ASIS, [0.14, 0.09, 0.025], [0.142, 0.112, -0.015], [0.125, 0.118, -0.05], [0.095, 0.105, -0.08], [0.062, 0.08, -0.1], PSIS];
// Where the blade meets the thick body of the ilium: from the anterior inferior spine over the socket to the sacroiliac joint.
const ILIUM_ROOT: V3[] = [[0.108, 0.022, 0.036], [0.104, 0.012, 0.016], [0.098, 0.01, -0.008], [0.088, 0.01, -0.032], [0.074, 0.012, -0.056], [0.06, 0.016, -0.078], [0.05, 0.02, -0.094]];

/** The iliac blade: rows from root to crest, bowed outward (the iliac fossa is its hollow inner face). */
const ILIAC_BLADE: Shape = (() => {
  const rows = [0, 0.25, 0.5, 0.75, 1].map((v) =>
    CREST.map((c, j): V3 => {
      const p = mix(ILIUM_ROOT[j], c, v);
      const out = norm([p[0], 0, p[2] + 0.02]);
      const bow = 0.007 * Math.sin(Math.PI * v) * Math.sin((Math.PI * j) / (CREST.length - 1));
      return [p[0] + out[0] * bow, p[1], p[2] + out[2] * bow];
    }),
  );
  // Thick at the root and the crest, thin across the fossa, thickest at the back where it bears on the sacrum;
  // its front border, between the two anterior spines, is a rounded edge, not a blade.
  const rim = [0.0065, 0.0045];
  const t = [0.008, 0.0034, 0.003, 0.0032, 0.0055].map((h) => CREST.map((_, j) => Math.max(h + (j >= 5 ? 0.003 : 0), rim[j] ?? 0)));
  return S(rows, t, { k: 0.008 });
})();

/** The ring of pubis and ischium round the obturator foramen: its inner edge, then its outer edge. */
const OBTURATOR_RING: Shape = (() => {
  const c: V3 = [0.046, -0.054, 0.016];
  const d: V3 = [0.6, 0, -0.8]; // across the foramen, pubis → ischium
  const inner = Array.from({ length: 8 }, (_, i): V3 => {
    const a = (i * Math.PI) / 4;
    return [c[0] + d[0] * 0.019 * Math.sin(a), c[1] + 0.026 * Math.cos(a), c[2] + d[2] * 0.019 * Math.sin(a)];
  });
  const outer: V3[] = [
    [0.048, -0.014, 0.026], // superior ramus
    [0.085, -0.018, 0.012], // under the socket
    [0.084, -0.05, -0.012], // ischium
    [0.068, -0.088, -0.022], // tuberosity
    [0.045, -0.088, 0.012], // ischiopubic ramus
    [0.016, -0.078, 0.04], // pubic arch
    [0.004, -0.05, 0.054], // symphysis
    [0.018, -0.022, 0.054], // pubic crest
  ];
  return S([inner, outer], [inner.map(() => 0.0034), [0.007, 0.008, 0.01, 0.009, 0.005, 0.005, 0.006, 0.006]], { closed: true, steps: 5, k: 0.006 });
})();

/** The hip socket: a cup round the femoral head, opening out, down and forward, its rim notched at the bottom. */
const ACETABULUM: Shape[] = (() => {
  const hip: V3 = [0.095, -0.02, 0];
  const n = norm([0.68, -0.62, 0.38]);
  const along = (d: number): V3 => [hip[0] + n[0] * d, hip[1] + n[1] * d, hip[2] + n[2] * d];
  const down = norm([-n[0] * -n[1], -1 + n[1] * n[1], -n[2] * -n[1]]); // straight down, in the rim's plane
  const side = cross(n, down);
  const rim = (r: number, a: number): V3 => {
    const c = along(-0.001);
    return [0, 1, 2].map((i) => c[i] + r * (down[i] * Math.cos(a) + side[i] * Math.sin(a))) as V3;
  };
  return [
    E(along(-0.015), [0.0287, 0.0287, 0.0287], { k: 0.012 }),
    K(Array.from({ length: 11 }, (_, i) => rim(0.0265, 0.5 + (i / 10) * (2 * Math.PI - 1))), 0.0048, 0.0048, { steps: 4, k: 0.01 }),
    E(hip, [0.0245, 0.0245, 0.0245], { sub: true, k: 0.002 }), // the socket
    E(rim(0.026, 0), [0.008, 0.008, 0.008], { sub: true, k: 0.003 }), // acetabular notch
  ];
})();

const PELVIS: Shape[] = [
  // Sacrum: five fused vertebrae in one curved wedge, wide at the top where its wings meet the hip bones, down to the tailbone.
  K([[0, 0.056, -0.05], [0, 0.025, -0.07], [0, -0.008, -0.086], [0, -0.038, -0.096], [0, -0.054, -0.098]], 0.017, 0.008),
  P([0, 0.066, -0.048], [0, -0.012, -0.09], [0, 0.45, -1], 0.046, 0.011, { k: 0.01 }),
  P([0, 0.02, -0.074], [0, -0.06, -0.1], [0, 0.2, -1], 0.028, 0.009, { k: 0.01 }),
  K([[0, 0.05, -0.076], [0, 0.0, -0.1], [0, -0.04, -0.108]], 0.004, 0.003), // median crest
  K([[0, -0.058, -0.1], [0, -0.07, -0.096], [0, -0.08, -0.086]], 0.006, 0.003), // tailbone
  E([0, 0.071, -0.04], [0.024, 0.004, 0.017], { tissue: "disc" }), // L5–S1
  M(E([0.04, 0.058, -0.062], [0.024, 0.016, 0.02])), // alae
  // Hip bone: the iliac blade fanning up to its crest, the socket, and the ring of pubis and ischium below.
  M(C([0.088, 0.004, -0.012], [0.055, 0.045, -0.078], 0.012, 0.01, { k: 0.014 })), // body of the ilium to the sacroiliac joint
  M(C([0.06, 0.03, -0.08], [0.045, 0.055, -0.095], 0.012, 0.011)),
  M(ILIAC_BLADE),
  M(E([0.124, 0.053, 0.05], [0.007, 0.008, 0.008])), // anterior superior spine
  M(E([0.108, 0.022, 0.036], [0.008, 0.009, 0.008])), // anterior inferior spine
  M(E([0.141, 0.106, -0.014], [0.006, 0.008, 0.012])), // iliac tubercle
  M(OBTURATOR_RING),
  M(E([0.012, -0.045, 0.05], [0.009, 0.02, 0.01])), // pubic body
  E([0, -0.045, 0.05], [0.004, 0.02, 0.009], { tissue: "cartilage" }), // symphysis
  M(C([0.086, -0.03, -0.012], [0.07, -0.068, -0.026], 0.013, 0.011)), // body of the ischium
  M(E([0.066, -0.076, -0.026], [0.012, 0.014, 0.016])), // ischial tuberosity, level with the lesser trochanter
  M(C([0.074, -0.048, -0.03], [0.06, -0.052, -0.05], 0.006, 0.003)), // ischial spine
  ...ACETABULUM.map(M),
];

// ── Arm ─────────────────────────────────────────────────────────────────────

// Upper arm: origin at the shoulder joint, y down to the elbow, z the front.
const HUMERUS: Shape[] = [
  E([-0.004, -0.002, -0.003], [0.022, 0.022, 0.022]), // head, facing in, up and back
  C([0.004, 0.008, 0], [0.006, 0.05, 0.002], 0.019, 0.012, { k: 0.012 }), // neck, flaring from the shaft to the head
  E([0.017, 0.008, 0.002], [0.012, 0.02, 0.015]), // greater tubercle, the shoulder's outer point
  E([0.004, 0.016, 0.019], [0.007, 0.009, 0.007]), // lesser tubercle
  K([[0.006, 0.03, 0.002], [0.004, 0.12, 0], [0, 0.2, -0.003], [-0.002, 0.24, -0.004]], 0.012, 0.0105),
  E([0.014, 0.12, 0.004], [0.005, 0.02, 0.006]), // deltoid tuberosity
  // The lower end flattens into a wide, thin paddle between two ridges, hollowed behind for the olecranon.
  C([0.008, 0.17, -0.003], [0.025, 0.27, -0.004], 0.0065, 0.0065), // lateral supracondylar ridge
  C([-0.006, 0.2, -0.003], [-0.031, 0.27, -0.005], 0.0065, 0.008), // medial
  P([-0.003, 0.215, -0.004], [-0.003, 0.28, -0.004], [0, 0, 1], 0.025, 0.0075),
  E([0.026, 0.274, -0.004], [0.007, 0.009, 0.008]), // lateral epicondyle
  E([-0.034, 0.27, -0.006], [0.01, 0.009, 0.008]), // medial epicondyle, the bigger
  E([-0.005, 0.262, -0.013], [0.01, 0.011, 0.006], { sub: true, k: 0.003 }), // olecranon fossa
  E([-0.011, 0.284, 0], [0.0125, 0.0115, 0.0125]), // trochlea, for the ulna
  E([0.012, 0.283, 0.005], [0.0095, 0.0095, 0.0095]), // capitulum, for the radius
  // Intertubercular (bicipital) groove between the tubercles, whose floor takes the latissimus
  // dorsi's tendon (Gray's Anatomy 1918, the humerus). Placement from Gray's; size authored.
  E([0.011, 0.055, 0.016], [0.0035, 0.022, 0.006], { sub: true, k: 0.002 }),
];

// Forearm: origin at the elbow, y to the grip (wrist at 0.225), z the palm side, x the thumb side.
const FOREARM: Shape[] = [
  // Ulna: the hook of the olecranon behind the elbow, tapering to the wrist on the little-finger side.
  // Ulna: a hook round the back of the humerus's trochlea, the coronoid its lip in front.
  E([-0.009, -0.008, -0.017], [0.0105, 0.015, 0.009]), // olecranon
  E([-0.009, 0.016, -0.006], [0.0095, 0.016, 0.01]),
  E([-0.009, 0.013, 0.01], [0.008, 0.006, 0.007]), // coronoid process
  K([[-0.01, 0.025, -0.006], [-0.013, 0.11, -0.004], [-0.016, 0.205, -0.002]], 0.009, 0.006),
  E([-0.017, 0.214, -0.002], [0.008, 0.008, 0.008]),
  E([-0.02, 0.224, -0.006], [0.004, 0.005, 0.004]), // ulnar styloid
  // Radius: a disc of a head at the elbow, widening to carry the wrist on the thumb side.
  E([0.016, 0.01, 0.002], [0.011, 0.006, 0.011]),
  K([[0.016, 0.015, 0.002], [0.017, 0.04, 0.004], [0.02, 0.12, 0.004], [0.014, 0.2, 0.003]], 0.0065, 0.01),
  E([0.011, 0.198, 0.002], [0.016, 0.026, 0.01], { k: 0.01 }), // the lower end, widening over its last 5 cm
  E([0.008, 0.214, 0.002], [0.017, 0.007, 0.0105], { k: 0.008 }),
  E([0.026, 0.222, 0], [0.005, 0.005, 0.005]), // radial styloid
];

// Hand, gripping: origin on the handle's axis, y along the forearm, x along the handle (thumb at +x, the radius' side), z the palm.
// The joints are the skin's own (the template's, closed round a 33 mm handle), so the bones lie inside the fingers. AUTHORED.
const HAND: Shape[] = (() => {
  const JOINTS: V3[][] = [
    [[0.033, 0.014, -0.029], [0.031, 0.026, -0.007], [0.029, 0.026, 0.016], [0.028, 0.008, 0.026]],
    [[0.009, 0.018, -0.028], [0.008, 0.028, 0.003], [0.008, 0.016, 0.025], [0.007, -0.006, 0.027]],
    [[-0.011, 0.015, -0.03], [-0.01, 0.028, -0.004], [-0.0095, 0.022, 0.018], [-0.009, 0.001, 0.027]],
    [[-0.031, 0.009, -0.029], [-0.029, 0.022, -0.011], [-0.027, 0.027, 0.002], [-0.026, 0.018, 0.018]],
  ];
  const near = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const finger = (j: V3[], s: number): Shape[] => [
    C([j[0][0] * 0.6, -0.048, -0.017], j[0], 0.0048 * s, 0.0042 * s), // metacarpal
    E(j[0], [0.0055 * s, 0.0055 * s, 0.0055 * s]),
    C(near(j[0], j[1], 0.12), near(j[0], j[1], 0.92), 0.0045 * s, 0.0038 * s),
    C(near(j[1], j[2], 0.1), near(j[1], j[2], 0.9), 0.0036 * s, 0.0032 * s),
    C(near(j[2], j[3], 0.1), near(j[2], j[3], 0.85), 0.0031 * s, 0.0026 * s),
  ];
  return [
    // Carpals, two rows of four, packed joint against joint.
    E([0.014, -0.069, -0.014], [0.0084, 0.0073, 0.0067], { rot: [0, 0, -25], k: 0.002 }), // scaphoid
    E([0.002, -0.07, -0.013], [0.0073, 0.0067, 0.0073], { k: 0.002 }), // lunate
    E([-0.011, -0.068, -0.015], [0.0073, 0.0062, 0.0067], { k: 0.002 }), // triquetrum
    E([-0.014, -0.067, -0.007], [0.0045, 0.0045, 0.0045], { k: 0.002 }), // pisiform
    E([0.021, -0.056, -0.012], [0.0067, 0.0067, 0.0073], { k: 0.002 }), // trapezium
    E([0.01, -0.054, -0.016], [0.0056, 0.0062, 0.0067], { k: 0.002 }), // trapezoid
    E([-0.001, -0.056, -0.016], [0.0067, 0.009, 0.0078], { k: 0.002 }), // capitate
    E([-0.013, -0.055, -0.016], [0.0067, 0.0078, 0.0073], { k: 0.002 }), // hamate
    E([-0.012, -0.054, -0.009], [0.0034, 0.0034, 0.0045], { k: 0.002 }), // its hook
    ...JOINTS.flatMap((j, f) => finger(j, [1, 1.05, 1, 0.9][f])),
    C([0.022, -0.05, -0.012], [0.0205, -0.033, -0.003], 0.006, 0.005), // thumb
    C([0.0205, -0.028, 0.002], [0.021, -0.009, 0.0235], 0.0047, 0.004),
    C([0.021, -0.003, 0.0275], [0.021, 0.012, 0.0335], 0.0038, 0.003),
  ];
})();

// ── Leg ─────────────────────────────────────────────────────────────────────

// Thigh: origin at the hip joint, y down to the knee (0.44), z the front, x lateral.
const FEMUR: Shape[] = [
  E([0, 0, 0], [0.0235, 0.0235, 0.0235]), // head
  C([0, 0, 0], [0.045, 0.028, -0.008], 0.016, 0.018), // neck
  E([0.055, 0.02, -0.012], [0.016, 0.028, 0.02]), // greater trochanter
  C([0.034, 0.058, -0.012], [0.015, 0.062, -0.018], 0.009, 0.007), // lesser trochanter
  C([0.05, 0.03, -0.01], [0.018, 0.06, -0.012], 0.012, 0.012),
  // Shaft, bowed forward. Its mid-section is placed on the Visible Human Male's femur (F27; reference-only, CC BY 4.0, doi 10.56902/COB.vh.2022.2): there, as a
  // fraction of the hip-to-knee-centre length, the shaft's section centroid sits 3.4 % (mid-shaft) lateral and 4.0 % anterior of that line (right femur; the left
  // gives 3.0 % and 5.8 %), against 6.3 % and 2.9 % here before. The points below are moved medially by 8, 11.4, 10.7 and 4 mm and forward by 1, 3.5, 6.7 and 3 mm,
  // the profile that matches the section at 20 %-80 % of the length, and tapered to nothing at the head and the knee, whose centres do not move.
  K([[0.037, 0.05, -0.004], [0.0206, 0.15, 0.0095], [0.0063, 0.28, 0.0127], [0.002, 0.36, 0.001]], 0.0145, 0.0135),
  // The lower end flares over its last 10 cm into two condyles that roll on the shin, bulging out behind.
  C([0.002, 0.31, 0.006], [0, 0.39, -0.008], 0.0145, 0.019, { k: 0.015 }),
  E([0, 0.39, -0.008], [0.03, 0.035, 0.02], { k: 0.012 }),
  E([0.021, 0.4055, -0.008], [0.0145, 0.024, 0.029]), // lateral condyle
  E([-0.022, 0.4055, -0.01], [0.0155, 0.024, 0.03]), // medial condyle
  E([0.022, 0.3925, -0.027], [0.013, 0.022, 0.012]),
  E([-0.024, 0.3925, -0.029], [0.014, 0.022, 0.012]),
  E([0.032, 0.408, -0.01], [0.006, 0.009, 0.009], { k: 0.01 }), // epicondyles
  E([-0.035, 0.404, -0.01], [0.0075, 0.01, 0.01], { k: 0.01 }),
  E([0, 0.4175, -0.022], [0.008, 0.016, 0.018], { sub: true, k: 0.003 }), // the notch between the condyles
  E([0, 0.398, 0.01], [0.026, 0.024, 0.014]), // trochlea
  E([0, 0.398, 0.027], [0.006, 0.022, 0.006], { sub: true, k: 0.008 }), // and its groove (blend widened, authored: with the kneecap moved down the groove is open to the quadriceps and the sampled distance needs a gentler edge)
  // Kneecap: a thick, rounded triangle sitting in the groove, point down, its own bone.
  E([0, 0.427, 0.028], [0.022, 0.019, 0.011], { rot: [-8, 0, 0], k: 0.002 }),
  C([0, 0.437, 0.03], [0, 0.453, 0.027], 0.012, 0.004, { k: 0.006 }),
  // Cartilage over the condyles where they bear on the shin.
  E([0.021, 0.4075, -0.01], [0.0135, 0.0235, 0.027], { tissue: "cartilage", k: 0.002 }),
  E([-0.022, 0.4075, -0.012], [0.0145, 0.0235, 0.028], { tissue: "cartilage", k: 0.002 }),
  // The impression on the greater trochanter's medial surface, above the trochanteric fossa, where
  // the obturator internus and gemelli insert (Gray's Anatomy 1918, the femur). Size authored.
  E([0.0545, 0.0105, -0.0265], [0.006, 0.006, 0.006], { sub: true, k: 0.002 }),
];

// Shin: origin at the knee, y down to the ankle (0.43).
const SHIN: Shape[] = [
  // A wide, flat table on top, narrowing like a trumpet over 10 cm into the shaft.
  E([-0.003, 0.0075, -0.008], [0.037, 0.012, 0.025], { k: 0.015 }), // tibial plateau
  // Its two shallow facets, flat under each condyle, and the spine between them.
  E([0.02, -0.0015, -0.008], [0.016, 0.007, 0.022], { k: 0.008 }),
  E([-0.024, -0.0015, -0.01], [0.017, 0.007, 0.024], { k: 0.008 }),
  E([-0.002, -0.0055, -0.008], [0.005, 0.006, 0.01], { k: 0.006 }),
  E([-0.004, 0.03, -0.006], [0.03, 0.034, 0.02], { k: 0.012 }),
  C([-0.004, 0.035, -0.003], [-0.006, 0.105, 0.002], 0.021, 0.015, { k: 0.012 }),
  // Menisci: C-shaped wedges round each half of the table, open toward the middle.
  K(Array.from({ length: 9 }, (_, j): V3 => { const a = ((-150 + 37.5 * j) * Math.PI) / 180; return [0.02 + 0.014 * Math.cos(a), -0.0085, -0.008 + 0.017 * Math.sin(a)]; }), 0.0025, 0.0025, { tissue: "cartilage", k: 0.001 }),
  K(Array.from({ length: 9 }, (_, j): V3 => { const a = ((30 + 37.5 * j) * Math.PI) / 180; return [-0.024 + 0.015 * Math.cos(a), -0.0085, -0.008 + 0.02 * Math.sin(a)]; }), 0.0025, 0.0025, { tissue: "cartilage", k: 0.001 }),
  E([0, 0.05, 0.016], [0.011, 0.02, 0.007], { k: 0.015 }), // tibial tuberosity
  K([[-0.005, 0.06, 0.002], [-0.006, 0.15, 0.006], [-0.008, 0.3, 0.003], [-0.009, 0.37, 0]], 0.015, 0.0115),
  // Lower end: widening again into a square socket over the talus, the medial malleolus its inner wall.
  E([-0.007, 0.395, 0], [0.019, 0.035, 0.017], { k: 0.012 }),
  E([-0.006, 0.416, 0], [0.017, 0.009, 0.015], { k: 0.012 }),
  C([-0.022, 0.405, 0.002], [-0.024, 0.437, 0.002], 0.009, 0.006), // medial malleolus
  // Fibula, along the outside: its head tucked under the tibia's lateral condyle, its foot the outer ankle bone.
  E([0.034, 0.0135, -0.02], [0.01, 0.012, 0.01]),
  K([[0.034, 0.0215, -0.02], [0.03, 0.2, -0.015], [0.025, 0.37, -0.01], [0.027, 0.42, -0.012]], 0.0065, 0.0075),
  E([0.026, 0.437, -0.013], [0.0085, 0.018, 0.011]), // lateral malleolus
];

// Foot: origin at the ankle, y heel → toe, z up, x lateral; the sole is at z = -0.08.
const FOOT: Shape[] = (() => {
  // Metatarsals: base, head, girth; then the toe from the head. They climb from the heads on the ground to bases high in the arch.
  const rays: [base: V3, head: V3, r: number, toe: [x: number, y: number, len: number, r: number]][] = [
    [[-0.02, 0.084, -0.04], [-0.026, 0.142, -0.064], 0.0085, [-0.027, 0.146, 0.057, 0.0075]],
    [[-0.006, 0.081, -0.034], [-0.008, 0.149, -0.066], 0.0055, [-0.008, 0.153, 0.035, 0.0042]],
    [[0.006, 0.082, -0.038], [0.009, 0.143, -0.067], 0.0052, [0.009, 0.147, 0.032, 0.004]],
    [[0.016, 0.074, -0.046], [0.022, 0.133, -0.068], 0.005, [0.022, 0.137, 0.029, 0.0038]],
    [[0.026, 0.065, -0.054], [0.036, 0.121, -0.069], 0.0055, [0.037, 0.125, 0.026, 0.0036]],
  ];
  // A toe: the proximal phalanx lifts a little off its metatarsal head, the others curl back down to the pad.
  const toe = (x: number, y: number, z: number, l: number, r: number): Shape =>
    K([[x, y, z], [x, y + 0.45 * l, z + 0.004], [x + (x < 0 ? 0 : 0.001), y + 0.78 * l, z + 0.001], [x + (x < 0 ? 0 : 0.001), y + l, z - 0.003]], r, r * 0.75);
  // The tarsals pack tight, joint against joint, so they barely blend.
  const tight = { k: 0.003 };
  return [
    // Talus: a saddle-topped body under the shin, flat-sided between the malleoli, its neck and head reaching forward and in to the navicular.
    B([0, -0.002, -0.013], [0.007, 0.01, 0.004], 0.0105),
    C([-0.003, 0.012, -0.018], [-0.011, 0.036, -0.026], 0.012, 0.0105, { k: 0.008 }),
    E([-0.013, 0.042, -0.028], [0.0125, 0.01, 0.0115], { k: 0.006 }),
    E([0.016, -0.002, -0.025], [0.006, 0.009, 0.006]), // lateral process
    // Heel bone: tall at the back where the Achilles tendon pulls, sloping up and narrowing forward to the cuboid, a facet on top for the talus.
    E([0.004, -0.043, -0.053], [0.0155, 0.014, 0.022], { rot: [-15, 0, 0] }),
    C([0.005, -0.034, -0.057], [0.015, 0.022, -0.052], 0.0155, 0.0105, { k: 0.012 }),
    E([0.006, -0.008, -0.04], [0.014, 0.02, 0.01], { k: 0.008 }), // posterior facet, under the talus
    E([0.017, 0.026, -0.05], [0.009, 0.01, 0.011], { k: 0.006 }), // anterior process, for the cuboid
    E([-0.017, 0.008, -0.04], [0.008, 0.012, 0.005], { k: 0.006 }), // sustentaculum tali, the shelf under the talus
    E([-0.014, 0.056, -0.033], [0.016, 0.0065, 0.013], { rot: [0, 0, -18], ...tight }), // navicular
    E([-0.028, 0.054, -0.042], [0.006, 0.007, 0.006], tight), // its tuberosity, the arch's keystone
    B([0.02, 0.052, -0.05], [0.007, 0.011, 0.008], 0.005, { rot: [15, 0, 0], ...tight }), // cuboid
    B([-0.019, 0.072, -0.04], [0.005, 0.009, 0.01], 0.004, tight), // medial cuneiform
    B([-0.006, 0.07, -0.033], [0.004, 0.007, 0.008], 0.004, tight), // intermediate
    B([0.006, 0.072, -0.039], [0.004, 0.009, 0.008], 0.004, tight), // lateral
    E([0.031, 0.06, -0.056], [0.007, 0.008, 0.007]), // fifth metatarsal's tuberosity
    ...rays.flatMap(([b, h, r, [x, y, l, tr]]) => [
      E(b, [r * 1.25, r * 1.4, r * 1.35], tight), // base
      C(b, h, r * 0.95, r * 0.8),
      E(h, [r * 1.1, r * 1.15, r * 1.2]),
      toe(x, y, h[2] - 0.002, l, tr),
    ]),
  ];
})();

// ── Skull (head frame: origin at the head point, near the ear's height) ─────
//
// Written in centimetres from the porion (the top of the ear canal) with the
// Frankfurt plane level, which puts the porion at head-frame z = -0.012.
// Adult male craniometry: length (glabella–opisthocranion) 19.5, breadth
// 14.5, porion–vertex 12.6, bizygomatic 13.5, nasion–menton 12.2, bigonial
// 10, orbits 4 × 3.4. The face hangs under the front third of the braincase,
// no further forward than the brow.

/** A point `x, y, z` cm from the porion, in the head frame. */
const po = (x: number, y: number, z: number): V3 => [x / 100, y / 100, z / 100 - 0.012];
/** A size in cm. */
const cm = (x: number, y: number, z: number): V3 => [x / 100, y / 100, z / 100];

/** The rim of the left orbit: a ring 4 × 3.5 cm, its outer edge set well back, its upper edge forward under the brow. */
const ORBIT_RIM: V3[] = Array.from({ length: 13 }, (_, j) => {
  const a = (j / 12) * 2 * Math.PI;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return po(3.25 + 2.15 * c, 1.6 + 1.85 * s, 7.9 + 0.55 * Math.max(0, s) - 1.2 * Math.max(0, c) + 0.4 * Math.max(0, -c));
});

/**
 * One side's teeth, crowns from the midline back: centred along the arch
 * z = front − bend·x², `w` their widths, `h` half their heights, `d` half
 * their depths; `edge` is the biting edge's height at the front and back.
 */
function teeth(front: number, bend: number, w: number[], h: number[], d: number[], edge: [number, number], up: 1 | -1): Shape[] {
  const arch: [x: number, z: number, len: number][] = [];
  for (let x = 0, len = 0; x <= 4; x += 0.01) {
    const z = front - bend * x * x;
    if (arch.length) len += Math.hypot(x - arch[arch.length - 1][0], z - arch[arch.length - 1][1]);
    arch.push([x, z, len]);
  }
  const total = w.reduce((a, b) => a + b, 0);
  let along = 0.03;
  return w.map((wi, i) => {
    const [x, z] = arch.find((p) => p[2] >= along + wi / 2) ?? arch[arch.length - 1];
    along += wi;
    const t = norm([1, 0, -2 * bend * x]);
    const out: V3 = [-t[2], 0, t[0]];
    const y = edge[0] + ((edge[1] - edge[0]) * along) / total + up * h[i];
    return M(E(po(x, y, z), cm(wi / 2, h[i], d[i]), { axes: [t, [0, 1, 0], out], k: 0.0008, tissue: "tooth" }));
  });
}

/** The ridge of bone the teeth sit in, along the same arch at height `y`. */
const alveolus = (front: number, bend: number, y: number): V3[] => [0, 1.2, 2.2, 2.9].map((x) => po(x, y, front - bend * x * x));

/**
 * One half of the lower jaw as a sheet: its upper edge along the tooth ridge
 * and up the ramus's front edge, its lower edge along the lower border, round
 * the angle and up the ramus's back edge to the condyle's neck.
 */
const MANDIBLE: Shape = S(
  [
    [po(0, -6.6, 8.35), po(1.2, -6.6, 7.4), po(2.2, -6.55, 5.1), po(2.95, -6.45, 2.9), po(4.1, -6.3, 1.9), po(4.45, -4.4, 3.1), po(4.55, -2.0, 4.1)],
    [po(0, -8.2, 8.6), po(1.45, -8.1, 7.7), po(2.6, -7.85, 5.5), po(3.5, -7.45, 3.25), po(4.4, -6.9, 1.55), po(4.6, -4.9, 2.0), po(4.7, -3.4, 2.5)],
    [po(0, -9.75, 8.5), po(1.7, -9.5, 7.75), po(3.0, -9.1, 5.85), po(3.95, -8.4, 3.6), po(4.55, -7.5, 1.3), po(4.75, -4.6, 0.95), po(4.9, -1.8, 1.2)],
  ],
  [
    [0.0055, 0.0055, 0.0055, 0.005, 0.004, 0.003, 0.003],
    [0.005, 0.005, 0.005, 0.0045, 0.0038, 0.0032, 0.0032],
    [0.0058, 0.0055, 0.0055, 0.005, 0.0048, 0.0042, 0.0042],
  ],
  { k: 0.004, steps: 5 },
);
/** One half of the upper jaw's face: from the orbit's lower rim down to the tooth ridge, midline out to the cheekbone. */
const MAXILLA: Shape = S(
  [
    [po(0, -0.5, 8.9), po(1.2, -0.5, 8.5), po(2.2, -0.5, 7.95), po(3.4, -0.5, 7.45), po(4.8, -0.5, 6.5)],
    [po(0, -1.8, 9.2), po(1.4, -1.8, 8.55), po(2.6, -1.8, 7.55), po(3.9, -1.8, 6.95), po(5.0, -1.8, 6.1)],
    [po(0, -3.0, 9.2), po(1.3, -3.0, 8.6), po(2.4, -3.0, 7.45), po(3.4, -3.0, 6.2), po(4.2, -3.0, 5.0)],
    [po(0, -4.1, 8.7), po(1.1, -4.1, 8.0), po(2.0, -4.1, 6.5), po(2.7, -4.1, 4.3), po(3.2, -4.1, 2.8)],
  ],
  [
    [0.0035, 0.0035, 0.0035, 0.0045, 0.006],
    [0.0035, 0.0035, 0.0035, 0.0045, 0.006],
    [0.0035, 0.0035, 0.0035, 0.004, 0.005],
    [0.005, 0.005, 0.005, 0.005, 0.005],
  ],
  { k: 0.006, steps: 4 },
);

const SKULL: Shape[] = [
  // Braincase: one long oval, the forehead rising almost straight from the brow, the base cut away under the face.
  E(po(0, 4.6, -0.2), cm(7.2, 8.0, 9.2)),
  E(po(0, 5.0, 3.5), cm(6.0, 6.6, 6.4)), // frontal bone
  E(po(0, 0.6, -4.6), cm(5.6, 3.8, 4.4), { k: 0.03 }), // occipital: the back of the skull reaches below the ears
  E(po(0, 1.2, -8.6), cm(1.1, 0.6, 0.5)), // external occipital protuberance
  M(C(po(5.3, -0.4, -1.4), po(5.0, -2.4, -1.2), 0.012, 0.0055, { k: 0.018 })), // mastoids
  M(E(po(6.4, 0, 0), cm(0.9, 0.45, 0.45), { sub: true, k: 0.003 })), // ear canals
  B(po(0, -5.2, 7.3), cm(8, 4.6, 5.6), 0.005, { sub: true, k: 0.01 }),
  // Face: brow ridge, cheekbones, the upper jaw under the orbits; the orbits and the nose carved out, their rims laid back on.
  M(E(po(2.0, 3.7, 9.15), cm(1.9, 0.5, 0.7), { rot: [0, 20, 0] })), // brow ridges, sitting on the upper rim of each orbit
  E(po(0, 3.5, 9.55), cm(1.2, 0.7, 0.6)), // glabella
  E(po(0, 1.2, 8.8), cm(1.0, 1.4, 0.6)), // root of the nose
  M(P(po(4.8, -2.4, 6.3), po(5.3, 0.8, 6.1), [0.7, 0, 0.7], 0.016, 0.006)), // cheekbones: a broad plate under and outside the orbit
  M(C(po(3.0, -0.6, 7.6), po(5.0, -1.2, 6.6), 0.006, 0.007)), // and the floor of the orbit's rim, joining it to the maxilla
  M(C(po(5.1, 0.4, 6.5), po(4.9, 3.0, 7.0), 0.005, 0.005)), // outer orbit wall
  M(P(po(5.7, -0.7, 5.6), po(6.6, -0.6, 3.2), [1, 0, 0], 0.005, 0.0022)), // zygomatic arches, bowed out from the temples
  M(P(po(6.6, -0.6, 3.2), po(6.3, -0.3, 0.9), [1, 0, 0], 0.0045, 0.0022)),
  E(po(0, -2.6, 5.4), cm(3.0, 1.8, 2.6)), // the palate and the body of the maxilla, behind its face
  M(MAXILLA),
  M(E(po(4.4, -1.0, 6.0), cm(1.1, 1.3, 1.0), { k: 0.008 })), // the cheekbone's body, under the orbit's outer corner
  M(C(po(4.3, -1.8, 5.6), po(3.4, -3.6, 4.9), 0.007, 0.006, { k: 0.008 })), // and its buttress down to the first molar
  M(K(alveolus(8.6, 0.64, -4.0), 0.0055, 0.0055, { steps: 2 })),
  M(E(po(3.25, 1.6, 7.3), cm(2.0, 1.75, 1.8), { rot: [0, 15, 0], sub: true, k: 0.004 })), // orbits: a mouth under the rim, then a cone back toward the optic canal
  M(C(po(3.1, 1.5, 7.0), po(1.9, 1.1, 3.6), 0.016, 0.005, { sub: true, k: 0.004 })),
  M(P(po(0.75, 2.3, 9.2), po(1.25, -0.8, 8.6), [0.6, 0, 0.8], 0.006, 0.0028)), // the maxilla's frontal process, beside the nasal bones up to the brow
  E(po(0, -1.3, 9.0), cm(1.0, 1.6, 2.6), { sub: true, k: 0.003 }), // the nose's pear-shaped opening, into the nasal cavity
  E(po(0, -2.3, 9.0), cm(1.25, 0.8, 2.6), { sub: true, k: 0.003 }),
  M(K(ORBIT_RIM, 0.003, 0.003, { steps: 2, k: 0.009 })),
  P(po(0, 2.4, 9.3), po(0, 0.1, 10.0), [0, 0.3, 1], 0.0055, 0.0022), // nasal bones
  C(po(0, -3.0, 8.6), po(0, -3.1, 9.5), 0.004, 0.0015), // nasal spine
  ...teeth(8.75, 0.64, [0.85, 0.68, 0.78, 0.7, 0.66, 1.0, 0.9, 0.85], [0.55, 0.5, 0.55, 0.42, 0.4, 0.38, 0.36, 0.34], [0.35, 0.32, 0.4, 0.45, 0.45, 0.55, 0.52, 0.5], [-5.6, -5.3], 1),
  ...teeth(8.45, 0.68, [0.54, 0.6, 0.7, 0.72, 0.72, 1.1, 1.05, 1.0], [0.48, 0.48, 0.55, 0.42, 0.4, 0.37, 0.35, 0.33], [0.3, 0.32, 0.38, 0.4, 0.42, 0.52, 0.5, 0.48], [-5.4, -5.3], -1),
  // Jaw: the condyle in its socket just in front of the ear, the ramus straight down to the angle, the body a curved plate round to the chin.
  // Its sheet's top edge runs up the coronoid, its middle dips into the notch, its lower edge rises to the condyle's neck.
  M(E(po(5.0, -1.1, 1.25), cm(1.0, 0.5, 0.45))), // condyle
  M(MANDIBLE),
  E(po(0, -9.1, 8.7), cm(1.2, 0.7, 0.35), { k: 0.008 }), // the chin
  M(K(alveolus(8.3, 0.68, -6.9), 0.0055, 0.0055, { steps: 2 })),
];

export const SKELETON: Part[] = [
  { bone: "torso", shapes: [...THORACIC, ...RIBCAGE, ...STERNUM] },
  { bone: "lumbar", shapes: LUMBAR },
  { bone: "pelvis", shapes: PELVIS },
  { bone: "scap", shapes: SHOULDER_GIRDLE },
  { bone: "neck", shapes: CERVICAL },
  { bone: "head", shapes: SKULL },
  { bone: "upper", shapes: HUMERUS },
  { bone: "fore", shapes: FOREARM },
  { bone: "hand", shapes: HAND },
  { bone: "thigh", shapes: FEMUR },
  { bone: "shin", shapes: SHIN },
  { bone: "foot", shapes: FOOT },
];

/**
 * The skeleton's anatomical landmarks: the bony points anthropometry
 * measures from, and where devices will rest (pads on the shins, the bar on
 * the shoulder blades' spines, a seat under the ischial tuberosities).
 */
export const SKELETAL_LANDMARKS: Record<string, Landmark> = {
  vertex: { bone: "head", p: [0, 0.126, -0.015] },
  glabella: { bone: "head", p: [0, 0.034, 0.09] },
  nasion: { bone: "head", p: [0, 0.024, 0.0815] },
  menton: { bone: "head", p: [0, -0.098, 0.072] },
  inion: { bone: "head", p: [0, 0.012, -0.102] },
  tragion: { bone: "head", p: [0.068, -0.004, -0.012], sided: true },
  gonion: { bone: "head", p: [0.048, -0.073, -0.003], sided: true },
  cervicale: { bone: "neck", p: [0, 0.064, -0.094] },
  sternalNotch: { bone: "torso", p: [0, 0.494, 0.054] },
  xiphoid: { bone: "torso", p: [0, 0.284, 0.098] },
  acromion: { bone: "scap", p: [0.21, 0.497, -0.014] },
  scapulaInferiorAngle: { bone: "scap", p: [0.088, 0.355, -0.128] },
  lateralEpicondyle: { bone: "upper", p: [0.031, 0.276, -0.004] },
  medialEpicondyle: { bone: "upper", p: [-0.042, 0.272, -0.006] },
  olecranon: { bone: "fore", p: [-0.008, -0.022, -0.02] },
  radialStyloid: { bone: "fore", p: [0.031, 0.222, 0] },
  ulnarStyloid: { bone: "fore", p: [-0.024, 0.226, -0.008] },
  iliacCrest: { bone: "pelvis", p: [0.143, 0.12, -0.015], sided: true },
  asis: { bone: "pelvis", p: [0.127, 0.055, 0.057], sided: true },
  psis: { bone: "pelvis", p: [0.045, 0.058, -0.112], sided: true },
  pubicSymphysis: { bone: "pelvis", p: [0, -0.026, 0.059] },
  ischialTuberosity: { bone: "pelvis", p: [0.066, -0.09, -0.026], sided: true },
  greaterTrochanter: { bone: "thigh", p: [0.071, 0.012, -0.012] },
  lateralFemoralEpicondyle: { bone: "thigh", p: [0.044, 0.415, -0.01] },
  medialFemoralEpicondyle: { bone: "thigh", p: [-0.047, 0.41, -0.008] },
  patella: { bone: "thigh", p: [0, 0.431, 0.043] },
  tibialTuberosity: { bone: "shin", p: [0, 0.045, 0.028] },
  fibularHead: { bone: "shin", p: [0.044, 0.0135, -0.02] },
  lateralMalleolus: { bone: "shin", p: [0.0345, 0.44, -0.013] },
  medialMalleolus: { bone: "shin", p: [-0.032, 0.425, -0.002] },
  heel: { bone: "foot", p: [0.005, -0.057, -0.056] },
  firstMetatarsalHead: { bone: "foot", p: [-0.036, 0.142, -0.064] },
  fifthMetatarsalHead: { bone: "foot", p: [0.042, 0.121, -0.069] },
  toeTip: { bone: "foot", p: [-0.027, 0.208, -0.066] },
};
