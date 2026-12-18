import type { V3 } from "./types.js";
import { JOINT_CONTENT } from "./frames.js";
import { BODY, local, sideSign, type Skeleton } from "./rig.js";
import { add, dot, len, mix, mul, norm, sub } from "./vec.js";

// Where devices meet the body: named places on the skin of a solved skeleton,
// each with the way out of the body there. A pad, roller, seat or handle is
// placed against a site, so it fits whatever body is in the machine.

/** A place on the body's surface. */
export interface Site {
  /** On the skin, world metres. */
  at: V3;
  /** Unit vector out of the body: the way a pad or seat pushes back against it. */
  normal: V3;
}

export const SITE_NAMES = [
  "gripL",
  "gripR",
  "soleL",
  "soleR",
  "ballL",
  "ballR",
  "shinL",
  "shinR",
  "calfL",
  "calfR",
  "thighL",
  "thighR",
  "kneeOuterL",
  "kneeOuterR",
  "kneeInnerL",
  "kneeInnerR",
  "upperArmL",
  "upperArmR",
  "seat",
  "chest",
  "upperBack",
  "lowerBack",
] as const;
export type SiteName = (typeof SITE_NAMES)[number];

/**
 * Where the shin, thigh and upper-arm sites sit between their joints. They
 * stay on the same place on the bone now that the knee and elbow are the ISB
 * joint centres: 80 % down the shin, 75 % down the thigh and 70 % down the
 * upper arm of the earlier joints, carried to the new ones (JOINT_CONTENT).
 */
const SHIN_SITE = (0.8 * JOINT_CONTENT.ankle + (BODY.shin - JOINT_CONTENT.ankle)) / BODY.shin;
const THIGH_SITE = (0.75 * JOINT_CONTENT.knee) / BODY.thigh;
const ARM_SITE = (0.7 * JOINT_CONTENT.elbow) / BODY.upperArm;

/** Reference figure's limb radii at the sites, metres; they scale with the body. */
const R = { shin: 0.045, thigh: 0.07, knee: 0.055, upperArm: 0.045 };

/** `v` with its part along the unit `axis` removed, as a unit vector, or `fallback` when nothing is left. */
function across(v: V3, axis: V3, fallback: V3): V3 {
  const p = sub(v, mul(axis, dot(v, axis)));
  return len(p) > 1e-6 ? norm(p) : fallback;
}

/** Where `name` is on a solved skeleton. */
export function siteOf(sk: Skeleton, name: SiteName): Site {
  const sc = sk.body.scale;
  const f = sk.frame;
  const back = mul(f.fwd, -1);
  const i = name.endsWith("R") ? 1 : 0;
  const s = sideSign(i);
  const shinAxis = norm(sub(sk.ankle[i], sk.knee[i]));
  const thighAxis = norm(sub(sk.knee[i], sk.hip[i]));
  // The front of the shin faces where the toes point.
  const shinFront = across(sub(sk.toe[i], sk.ankle[i]), shinAxis, f.fwd);
  const onShin = (normal: V3): Site => ({ at: add(mix(sk.knee[i], sk.ankle[i], SHIN_SITE), mul(normal, R.shin * sc)), normal });
  const atKnee = (normal: V3): Site => ({ at: add(sk.knee[i], mul(normal, R.knee * sc)), normal });
  const outer = () => across(mul(sk.pelvisFrame.left, s), thighAxis, mul(f.left, s));
  switch (name) {
    case "gripL":
    case "gripR":
      return { at: sk.hand[i], normal: norm(sub(sk.hand[i], sk.elbow[i])) };
    case "soleL":
    case "soleR":
    case "ballL":
    case "ballR": {
      // On the sole, the ankle's height under the joint in the foot's own
      // frame, so a pointed foot's sole faces back and a flat one the floor:
      // mid-foot, or the ball of the foot that rests on a step's edge.
      const along = norm(sub(sk.toe[i], sk.ankle[i]));
      const up = across(sub(sk.knee[i], sk.ankle[i]), along, f.up);
      const ahead = name.startsWith("ball") ? 0.14 : 0.04;
      return { at: add(add(sk.ankle[i], mul(along, ahead * sc)), mul(up, -sk.body.ankle)), normal: mul(up, -1) };
    }
    case "shinL":
    case "shinR":
      return onShin(shinFront);
    case "calfL":
    case "calfR":
      return onShin(mul(shinFront, -1));
    case "thighL":
    case "thighR": {
      // Above the knee, on top of the thigh: the knee's fold points away
      // from it, and a straight leg's thigh faces where the shin does.
      const normal = across(add(mul(shinAxis, -1), shinFront), thighAxis, f.fwd);
      return { at: add(mix(sk.hip[i], sk.knee[i], THIGH_SITE), mul(normal, R.thigh * sc)), normal };
    }
    case "kneeOuterL":
    case "kneeOuterR":
      return atKnee(outer());
    case "kneeInnerL":
    case "kneeInnerR":
      return atKnee(mul(outer(), -1));
    case "upperArmL":
    case "upperArmR": {
      // The back of the upper arm above the elbow, where a preacher pad sits:
      // away from the forearm's fold, or behind a straight arm.
      const axis = norm(sub(sk.elbow[i], sk.shoulder[i]));
      const normal = across(add(norm(sub(sk.elbow[i], sk.hand[i])), mul(back, 0.3)), axis, back);
      return { at: add(mix(sk.shoulder[i], sk.elbow[i], ARM_SITE), mul(normal, R.upperArm * sc)), normal };
    }
    case "seat":
      return { at: local(sk.pelvis, sk.pelvisFrame, [0, -0.11 * sc, 0]), normal: mul(sk.pelvisFrame.up, -1) };
    case "chest":
      return { at: local(sk.chest, f, mul([0, -0.12, 0.11], sc)), normal: f.fwd };
    case "upperBack":
      return { at: local(sk.chest, f, mul([0, -0.12, -0.12], sc)), normal: back };
    case "lowerBack":
      return { at: local(sk.pelvis, f, mul([0, 0.16, -0.095], sc)), normal: back };
  }
}

/** Every site on a solved skeleton. */
export function sitesOf(sk: Skeleton): Record<SiteName, Site> {
  return Object.fromEntries(SITE_NAMES.map((n) => [n, siteOf(sk, n)])) as Record<SiteName, Site>;
}
