// The body: proportions and joints, defined once. The solver (rig.ts) poses
// whatever body it is given; devices attach to its sites (sites.ts).

/** Segment lengths, metres. */
export interface Segments {
  /** Pelvis centre → hip joint, sideways. */
  hipHalf: number;
  /** Chest centre → shoulder joint, sideways. */
  shoulderHalf: number;
  /** Pelvis centre → base of neck. */
  torso: number;
  neck: number;
  /** Top of neck → centre of head. */
  head: number;
  upperArm: number;
  /** Elbow → grip point. */
  forearm: number;
  thigh: number;
  shin: number;
  /** Ankle joint height above the sole. */
  ankle: number;
  /** Ankle → toe tip. */
  foot: number;
}

/** A body the solver can pose. */
export interface Body extends Readonly<Segments> {
  /** Standing height, metres. */
  readonly height: number;
  /** Size against the reference figure: trunk and limb girths, and the solver's distances, scale with it. */
  readonly scale: number;
}

/** Height of the reference figure, metres. */
export const REFERENCE_HEIGHT = 1.78;

/** The reference figure: an adult male of average build, whom the exercises are written for and the mesh is sculpted on. */
const REFERENCE: Segments = {
  hipHalf: 0.095,
  shoulderHalf: 0.19,
  torso: 0.5,
  neck: 0.08,
  head: 0.105,
  upperArm: 0.274,
  forearm: 0.316,
  thigh: 0.4125,
  shin: 0.4575,
  ankle: 0.08,
  foot: 0.19,
};

/** The segments stacked from sole to the centre of the head: change one and the height changes with it. */
const UPRIGHT = ["ankle", "shin", "thigh", "torso", "neck", "head"] as const;

export interface BodySpec {
  /** Standing height, metres (default 1.78). Scales every length before the ratios below. */
  height?: number;
  /** Arm length against the typical for that height (1 = typical). */
  arms?: number;
  /** Leg length (thigh and shin) against the typical; the height grows or shrinks with it. */
  legs?: number;
  /** Shoulder width against the typical. */
  shoulders?: number;
  /** Hip width against the typical. */
  hips?: number;
  /** Segment lengths to set outright, metres, after everything else. */
  segments?: Partial<Segments>;
}

/**
 * A body from a few measurements. Lengths scale with height; the ratios then
 * make arms, legs, shoulders or hips longer or shorter, and `segments` sets
 * any length outright. `bodyOf()` is the reference figure.
 */
export function bodyOf(spec: BodySpec = {}): Body {
  const h = spec.height ?? REFERENCE_HEIGHT;
  if (!(h > 0.5 && h < 2.6)) throw new RangeError(`height ${h} m is not a human's`);
  const scale = h / REFERENCE_HEIGHT;
  const s = Object.fromEntries(Object.entries(REFERENCE).map(([k, v]) => [k, v * scale])) as unknown as Segments;
  const ratio = (r: number | undefined, name: string) => {
    if (r === undefined) return 1;
    if (!(r > 0.6 && r < 1.6)) throw new RangeError(`${name} ratio ${r} is out of a human's range`);
    return r;
  };
  const arms = ratio(spec.arms, "arms");
  const legs = ratio(spec.legs, "legs");
  s.upperArm *= arms;
  s.forearm *= arms;
  s.thigh *= legs;
  s.shin *= legs;
  s.shoulderHalf *= ratio(spec.shoulders, "shoulders");
  s.hipHalf *= ratio(spec.hips, "hips");
  for (const [k, v] of Object.entries(spec.segments ?? {}) as [keyof Segments, number][]) {
    if (!(v > 0)) throw new RangeError(`${k} must be a positive length`);
    s[k] = v;
  }
  // The height follows the upright chain: longer legs make a taller body.
  const chain = (x: Segments) => UPRIGHT.reduce((a, k) => a + x[k], 0);
  return { ...s, height: h + chain(s) - chain(REFERENCE) * scale, scale };
}

// ── Joints ───────────────────────────────────────────────────────────────────

/** A joint's degrees of freedom, as the solver and the audit read them (see jointAngles). */
export type JointAxis = "flex" | "abduct" | "turn";

export interface Joint {
  /** The joint it hangs from; the pelvis is the root. */
  parent: JointName | null;
  /** What a typical, trained adult can do, degrees, per degree of freedom. */
  limits: Partial<Record<JointAxis, readonly [number, number]>>;
  /** A hinge: one axis only, and the solver never folds it past its limit. */
  hinge?: true;
}

export type JointName =
  | "pelvis"
  | "spine"
  | "neck"
  | "shoulderL"
  | "shoulderR"
  | "elbowL"
  | "elbowR"
  | "hipL"
  | "hipR"
  | "kneeL"
  | "kneeR"
  | "ankleL"
  | "ankleR";

/**
 * The joint hierarchy, root first, with each joint's range of motion.
 * Flexion: spine + curls forward; neck + looks down; shoulder 0 arm hanging,
 * 90 forwards, 180 overhead; elbow and knee 0 straight; hip 0 thigh hanging,
 * + forwards; ankle + toes towards the shin. Abduction + away from the body;
 * hip turn is how far the knee's hinge turns from the pelvis's side axis;
 * spine turn + turns the chest left of the hips.
 */
const SHOULDER = { flex: [-65, 185] } as const;
const ELBOW = { flex: [0, 150] } as const;
const HIP = { flex: [-25, 130], abduct: [-30, 55], turn: [0, 60] } as const;
const KNEE = { flex: [0, 155] } as const;
const ANKLE = { flex: [-55, 40] } as const;

export const JOINTS: Record<JointName, Joint> = {
  pelvis: { parent: null, limits: {} },
  spine: { parent: "pelvis", limits: { flex: [-30, 50], turn: [-45, 45] } },
  neck: { parent: "spine", limits: { flex: [-45, 60] } },
  shoulderL: { parent: "spine", limits: SHOULDER },
  shoulderR: { parent: "spine", limits: SHOULDER },
  elbowL: { parent: "shoulderL", limits: ELBOW, hinge: true },
  elbowR: { parent: "shoulderR", limits: ELBOW, hinge: true },
  hipL: { parent: "pelvis", limits: HIP },
  hipR: { parent: "pelvis", limits: HIP },
  kneeL: { parent: "hipL", limits: KNEE, hinge: true },
  kneeR: { parent: "hipR", limits: KNEE, hinge: true },
  ankleL: { parent: "kneeL", limits: ANKLE },
  ankleR: { parent: "kneeR", limits: ANKLE },
};

/** A hinge's flexion limit, degrees. */
export const hingeLimit = (j: JointName): number => JOINTS[j].limits.flex![1];
