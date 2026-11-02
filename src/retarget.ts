import type { Motion, Part, Pose, V3 } from "./types.js";
import type { Body } from "./body.js";
import { BODY, solve } from "./rig.js";
import { siteOf } from "./sites.js";
import { HOLDS } from "./audit.js";

// Motions authored for the reference figure, played by another body. A
// device fits itself to whoever uses it; a free-weight move is authored once,
// so its points scale with the body about where the body bears its weight:
// the floor under it, the bar it hangs from, or the bench or seat it rests on.
// Feet that stood on the floor stay on it.

/** Equipment the body hangs from by the hands. */
const HANGS = new Set<Part["kind"]>(["pullupBar", "dipBars"]);

/** Where a motion's body bears its weight, which stays put as the body changes size. */
export function supportOf(m: Motion, equipment: Part[] = []): V3 {
  const k = m.keys[0];
  if (equipment.some((p) => HANGS.has(p.kind))) return k.hands[0].map((v, i) => (v + k.hands[1][i]) / 2) as V3;
  // Seated or lying on a bench, seat or station: the point under the trunk where it meets it.
  if (equipment.some((p) => HOLDS.has(p.kind) && !HANGS.has(p.kind)) && k.pelvis[1] < 0.75) {
    const sk = solve(k);
    const y = Math.min(...(["seat", "lowerBack", "upperBack"] as const).map((s) => siteOf(sk, s).at[1]));
    if (y > 0.15) return [k.pelvis[0], y, k.pelvis[2]];
  }
  return [0, 0, 0];
}

/** A motion authored for the reference figure, for `body`: its points scaled with the body about its support. */
export function retarget(m: Motion, body: Body, equipment: Part[] = []): Motion {
  const s = body.scale;
  if (s === 1) return m;
  const a = supportOf(m, equipment);
  const at = (v: V3): V3 => [a[0] + (v[0] - a[0]) * s, a[1] + (v[1] - a[1]) * s, a[2] + (v[2] - a[2]) * s];
  const all = [...m.keys, ...(m.phases ?? []).flatMap((p) => p.keys ?? [])];
  // A foot whose lowest point stood on the floor keeps it there, lifted or lowered as one through the motion.
  const lift = ([0, 1] as const).map((i) => {
    const low = Math.min(...all.map((p) => p.feet[i][1]));
    return low - BODY.ankle < 0.03 ? low - BODY.ankle + body.ankle - at([0, low, 0])[1] : 0;
  });
  const pose = (p: Pose): Pose => ({
    ...p,
    pelvis: at(p.pelvis),
    hands: [at(p.hands[0]), at(p.hands[1])],
    feet: [add1(at(p.feet[0]), lift[0]), add1(at(p.feet[1]), lift[1])],
    ...(p.shrug !== undefined && { shrug: p.shrug * s }),
  });
  return { ...m, keys: m.keys.map(pose), ...(m.phases && { phases: m.phases.map((ph) => (ph.keys ? { ...ph, keys: ph.keys.map(pose) } : ph)) }) };
}

const add1 = (v: V3, dy: number): V3 => [v[0], v[1] + dy, v[2]];
