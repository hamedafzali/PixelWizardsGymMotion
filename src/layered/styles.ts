import * as THREE from "three";
import type { V3 } from "../types.js";
import { ease } from "./frames.js";
import type { HeadPlace, LayerMesh } from "./pack.js";

// Ready-made looks: skin, hair, eyes, lips and the shape of the face, put on a
// built body as it is shown. AUTHORED, by eye; each is one typical face, not a
// measure of a people.

/** A face against the built one: 0 is the built face, and each runs from about -1 to 1.5. */
export interface FaceShape {
  /** Height of the nose's bridge, how level it runs, width at the nostrils, roundness of the tip and how far it hangs. */
  nose: number;
  straight: number;
  wide: number;
  tip: number;
  droop: number;
  /** Fullness of the lips, and how far forward the mouth stands. */
  lips: number;
  mouth: number;
  /** How open the eyes are, fullness over the upper lid, outer corner up, and how deep they sit. */
  eye: number;
  fold: number;
  slant: number;
  deep: number;
  /** Narrower and longer; width across the face; cheekbones; width of the jaw; chin forward and firm. */
  long: number;
  broad: number;
  cheek: number;
  jaw: number;
  chin: number;
}

export interface BodyStyle {
  label: string;
  /** Colours, as 0xRRGGBB. */
  skin: number;
  hair: number;
  iris: number;
  lips: number;
  /** Whether a man of this style has a beard unless told otherwise. */
  beard: boolean;
  /** A fine curl to the hair's surface, 0 to 1. */
  coil?: number;
  face: FaceShape;
}

export type BodyStyleName = "middleeastern" | "mediterranean" | "european" | "african" | "eastasian" | "southasian";
export const DEFAULT_STYLE: BodyStyleName = "middleeastern";

export const STYLES: Record<BodyStyleName, BodyStyle> = {
  middleeastern: {
    label: "Middle Eastern",
    skin: 0xd0a07c, hair: 0x1a1310, iris: 0x40240f, lips: 0xb06c5c, beard: true,
    face: { nose: 1.4, straight: -0.5, wide: 0.1, tip: 0.1, droop: 1, lips: 0.3, mouth: 0, eye: 1.1, fold: -0.2, slant: 0, deep: 0.6, long: 1, broad: -0.1, cheek: 0.3, jaw: 0.3, chin: 0.4 },
  },
  mediterranean: {
    label: "Mediterranean",
    skin: 0xd6a988, hair: 0x2e1d13, iris: 0x5a3a1c, lips: 0xb87064, beard: false,
    face: { nose: 0.9, straight: 0.3, wide: 0.1, tip: 0.3, droop: 0.3, lips: 0.4, mouth: 0, eye: 0.6, fold: 0, slant: 0, deep: 0.4, long: 0.4, broad: 0, cheek: 0.2, jaw: 0.6, chin: 0.3 },
  },
  european: {
    label: "Northern European",
    skin: 0xe6bda4, hair: 0x8a6438, iris: 0x4f7390, lips: 0xc47f76, beard: false,
    face: { nose: 0.8, straight: 1, wide: -0.8, tip: -0.4, droop: -0.4, lips: -0.9, mouth: -0.2, eye: 0.1, fold: 0.1, slant: -0.2, deep: 0.8, long: 0.7, broad: -0.2, cheek: 0, jaw: 0.7, chin: 0.8 },
  },
  african: {
    label: "African",
    skin: 0x7a4c33, hair: 0x0e0a08, iris: 0x2c170a, lips: 0x7e4338, beard: false, coil: 1,
    face: { nose: -0.8, straight: 0, wide: 1.5, tip: 0.9, droop: -0.2, lips: 1.5, mouth: 1, eye: 0.5, fold: 0, slant: 0.2, deep: -0.3, long: -0.1, broad: 0.3, cheek: 0.7, jaw: 0.2, chin: -0.2 },
  },
  eastasian: {
    label: "East Asian",
    skin: 0xdcb08c, hair: 0x120e0d, iris: 0x2f1a0c, lips: 0xbb7468, beard: false,
    face: { nose: -1.1, straight: 0, wide: 0.4, tip: 0.3, droop: -0.2, lips: 0.2, mouth: 0.2, eye: -0.8, fold: 1.2, slant: 0.8, deep: -1, long: -0.4, broad: 0.8, cheek: 1, jaw: -0.2, chin: -0.2 },
  },
  southasian: {
    label: "South Asian",
    skin: 0xa87450, hair: 0x120d0a, iris: 0x34190a, lips: 0x935347, beard: true,
    face: { nose: 0.6, straight: -0.2, wide: 0.7, tip: 0.8, droop: 0.4, lips: 0.8, mouth: 0.2, eye: 1.1, fold: 0.2, slant: 0.1, deep: 0.3, long: 0, broad: 0.2, cheek: 0.1, jaw: -0.2, chin: -0.1 },
  },
};

/** The tint numbers a skin or fat layer's points carry: skin, shirt, shorts, eyes (3 to 7), hair and its shades, brows, lips… Those from `BEARD` on are the beard. */
const SHIRT = 1;
const SHORTS = 2;
const EYES = [3, 7];
const HAIR: ReadonlySet<number> = new Set([8, 9, 10, 19, 20]);
const BEARD = 21;

// ── The face ───────────────────────────────────────────────────────────────
// Points of the head are in the template's metres, face to +z.

const step = (from: number, to: number, x: number) => ease((x - from) / (to - from));
const bump = (x: number, y: number, z: number, c: V3, r: V3) => Math.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2));
/** The width of the whole face at a height, which the eyes move with too. */
const across = (k: FaceShape, y: number) => 1 + 0.028 * k.broad * step(1.43, 1.5, y) * step(1.62, 1.58, y);
/** How far to each side the eyes stand, and how high. */
const EYE = { x: 0.0308, y: 1.545 };

/** Moves a point of the head for a face. */
function shapeFace([x, y, z]: V3, k: FaceShape, female: boolean): V3 {
  const X = Math.abs(x);
  const h = female ? 0.7 : 1;
  /** The front of the head, clear of the ears. */
  const front = step(0.02, 0.06, z);
  const near = (c: V3, r: V3) => bump(X, y, z, c, r);
  x *= across(k, y);
  x *= 1 - 0.035 * k.long * step(1.44, 1.47, y) * step(1.6, 1.55, y) * step(0.02, 0.06, X);
  x *= 1 + (female ? 0.03 : 0.05) * k.jaw * step(1.505, 1.462, y) * step(1.4, 1.44, y) * step(0.01, 0.045, X);
  // Cheekbones out and forward; the chin forward.
  x *= 1 + 0.035 * k.cheek * front * near([0.056, 1.522, 0.085], [0.024, 0.017, 0.05]);
  z += 0.0034 * k.cheek * near([0.045, 1.523, 0.105], [0.018, 0.013, 0.04]);
  z += 0.0036 * k.chin * near([0, 1.437, 0.128], [0.022, 0.014, 0.03]);
  y -= 0.0014 * k.chin * near([0, 1.43, 0.12], [0.03, 0.012, 0.03]);
  // Nose: the root and bridge, the tip, the nostrils.
  z +=
    h * k.nose * (0.0044 * near([0, 1.538, 0.137], [0.0085, 0.015, 0.03]) + 0.0024 * near([0, 1.519, 0.15], [0.009, 0.012, 0.02])) +
    h * k.straight * (0.0016 * near([0, 1.55, 0.13], [0.008, 0.01, 0.025]) - 0.001 * near([0, 1.527, 0.147], [0.008, 0.008, 0.02]));
  y -= h * k.droop * 0.0026 * near([0, 1.507, 0.155], [0.011, 0.009, 0.014]);
  const tip = near([0.004, 1.509, 0.152], [0.009, 0.009, 0.014]);
  x *= 1 + 0.17 * k.tip * tip;
  z += (k.tip > 0 ? -0.0006 : 0.001) * k.tip * tip;
  x *= 1 + 0.2 * k.wide * near([0.012, 1.507, 0.14], [0.011, 0.011, 0.02]);
  if (k.wide > 0) z -= 0.0012 * k.wide * near([0, 1.508, 0.153], [0.012, 0.011, 0.014]);
  // Mouth.
  z += 0.0036 * k.mouth * near([0, 1.478, 0.135], [0.026, 0.018, 0.03]);
  z += k.lips * 0.0022 * near([0.006, 1.477, 0.143], [0.017, 0.011, 0.014]);
  y += k.lips * (0.0014 * near([0.008, 1.487, 0.143], [0.016, 0.005, 0.014]) - 0.0018 * near([0.004, 1.467, 0.14], [0.018, 0.006, 0.014]));
  // Eyes: how open, the flesh over the lid, the outer corner, and the depth of the socket.
  y += k.eye * (0.0014 * near([0.031, 1.551, 0.12], [0.014, 0.0032, 0.016]) - 0.0005 * near([0.031, 1.5395, 0.12], [0.013, 0.0028, 0.016]));
  z += k.fold * 0.0024 * near([0.029, 1.5565, 0.118], [0.017, 0.0052, 0.02]);
  y -= Math.max(0, k.fold) * 0.0008 * near([0.022, 1.5515, 0.12], [0.007, 0.0035, 0.016]);
  y += k.slant * (0.0013 * near([0.043, 1.548, 0.108], [0.008, 0.006, 0.02]) - 0.0006 * near([0.0175, 1.545, 0.118], [0.005, 0.005, 0.016]));
  z += k.deep * (0.0018 * near([0.024, 1.567, 0.125], [0.026, 0.007, 0.02]) - 0.0012 * near([0.021, 1.556, 0.12], [0.009, 0.006, 0.02]));
  return [x, y, z];
}

const wool = ([x, y, z]: V3) => Math.sin(x * 1500 + 2 * Math.sin(z * 900)) * Math.sin(y * 1500 + 2 * Math.sin(x * 1100)) * Math.sin(z * 1500 + 2 * Math.sin(y * 1000));

// ── A look on a body ───────────────────────────────────────────────────────

/** The 24 colours of a look, by tint number. */
export function colours(style: BodyStyleName, female: boolean): THREE.Color[] {
  const s = STYLES[style];
  const c = (x: number | THREE.Color) => new THREE.Color(x);
  const mix = (a: number, b: number, t: number) => c(a).lerp(c(b), t);
  const hair = (k: number) => (k < 1 ? c(s.hair).multiplyScalar(k) : c(s.hair).lerp(c(0xffffff), (k - 1) * 0.12));
  const lips = female ? c(s.lips) : mix(s.lips, s.skin, 0.4);
  return [
    c(s.skin), c(0x3a78b5), c(0x2c3240), // skin, shirt, shorts
    c(0xf1ede8), c(0x080504), c(s.iris), c(s.iris).multiplyScalar(0.35), c(0xffffff), // eyes
    hair(0.6), hair(1), hair(1.45), c(s.hair).multiplyScalar(0.75), // hair, brows
    lips, lips.clone().lerp(c(s.skin), 0.5), mix(s.skin, 0xc06050, 0.2), mix(s.skin, 0xc06050, 0.1), // lips, flush
    c(s.hair), c(s.hair), mix(0x120b08, s.hair, 0.3), hair(0.8), hair(1.22),
    mix(s.skin, s.hair, 0.5), mix(s.skin, s.hair, 0.85), hair(1.1), // beard
  ];
}

/** A skin layer in a look: the face reshaped, the beard kept or left off. `place` is where the head stands. */
export function styled<L extends LayerMesh>(l: L, place: HeadPlace, style: BodyStyleName, female: boolean, beard: boolean): L {
  const { tint, index } = l;
  if (!tint) return l;
  const s = STYLES[style];
  const { s: k, o } = place;
  const move = (P: Float32Array) => {
    const out = P.slice();
    for (let v = 0; v < tint.length; v++) {
      const t = tint[v];
      if (t === SHIRT || t === SHORTS) continue;
      const p: V3 = [(P[3 * v] - o[0]) / k, (P[3 * v + 1] - o[1]) / k, (P[3 * v + 2] - o[2]) / k];
      // Below the chin, or out along the arms.
      if (p[1] < 1.4 || Math.abs(p[0]) > 0.1) continue;
      if (t >= EYES[0] && t <= EYES[1]) {
        out[3 * v] += Math.sign(p[0]) * EYE.x * (across(s.face, EYE.y) - 1) * k;
        continue;
      }
      const m = shapeFace(p, s.face, female);
      if (s.coil && HAIR.has(t)) {
        const middle: V3 = [0, 1.55, 0.04];
        const w = 0.0011 * s.coil * wool(p);
        const r = Math.hypot(p[0], p[1] - middle[1], p[2] - middle[2]);
        for (let c = 0; c < 3; c++) m[c] += (w * (p[c] - middle[c])) / r;
      }
      for (let c = 0; c < 3; c++) out[3 * v + c] = m[c] * k + o[c];
    }
    return out;
  };
  let kept = index;
  if (!beard) {
    const shaven: number[] = [];
    for (let t = 0; t < index.length; t += 3) if (tint[index[t]] < BEARD) shaven.push(index[t], index[t + 1], index[t + 2]);
    kept = Uint32Array.from(shaven);
  }
  return { ...l, position: move(l.position), open: l.open && move(l.open), index: kept };
}
