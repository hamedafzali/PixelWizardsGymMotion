import type { Motion, Part, Pose, V3 } from "./types.js";
import type { Body, Segments } from "./body.js";
import { BODY, frameOf, sideSign, solve, type Frame, type Skeleton } from "./rig.js";
import { siteOf } from "./sites.js";
import { add, comb, cross, dot, len, mix, mul, norm, rad, sub } from "./vec.js";
import { HOLDS } from "./audit.js";

// Motions authored for the reference figure, played by another body. A
// device fits itself to whoever uses it; a free-weight move is authored once,
// so its points scale with the body about where the body bears its weight:
// the floor under it, the bar it hangs from, or the bench or seat it rests on.
// Feet that stood on the floor stay on it. A body built differently (longer
// legs, shorter arms) keeps the reference's joint angles: the hips ride up on
// longer legs, hands hang lower from longer arms.

/** Equipment the body hangs from by the hands. */
const HANGS = new Set<Part["kind"]>(["pullupBar", "dipBars"]);

/** Whether the body bears on its hands: from a bar, or propped on a box its hips are clear of (a bench dip). */
function onHands(k: Pose, equipment: Part[]): boolean {
  return equipment.some((p) => {
    if (HANGS.has(p.kind)) return true;
    if (p.kind !== "benchBox") return false;
    const over = (v: V3, pad: number) => Math.abs(v[0] - p.at[0]) <= p.size[0] / 2 + pad && Math.abs(v[2] - p.at[2]) <= p.size[2] / 2 + pad;
    const top = p.at[1] + p.size[1] / 2;
    return !over(k.pelvis, 0) && k.hands.every((h) => over(h, 0.03) && Math.abs(h[1] - top) < 0.06);
  });
}

/** Where a motion's body bears its weight, which stays put as the body changes size. */
export function supportOf(m: Motion, equipment: Part[] = []): V3 {
  const k = m.keys[0];
  if (onHands(k, equipment)) return k.hands[0].map((v, i) => (v + k.hands[1][i]) / 2) as V3;
  // Seated or lying on a bench, seat or station: the point under the trunk where it meets it.
  if (equipment.some((p) => HOLDS.has(p.kind) && !HANGS.has(p.kind)) && k.pelvis[1] < 0.75) {
    const sk = solve(k);
    const y = Math.min(...(["seat", "lowerBack", "upperBack"] as const).map((s) => siteOf(sk, s).at[1]));
    if (y > 0.15) return [k.pelvis[0], y, k.pelvis[2]];
  }
  return [0, 0, 0];
}

/** A motion authored for the reference figure, for `body`: its points scaled with the body about its support, then fitted to its proportions. */
export function retarget(m: Motion, body: Body, equipment: Part[] = []): Motion {
  const s = body.scale;
  // Each length against the reference's scaled to this body's size: 1 for a body built like the reference.
  const q = (k: keyof Segments) => body[k] / (BODY[k] * s);
  const shaped = (["thigh", "shin", "upperArm", "forearm", "torso", "shoulderHalf"] as const).some((k) => Math.abs(q(k) - 1) > 1e-6);
  if (s === 1 && !shaped) return m;
  const a = supportOf(m, equipment);
  const at = (v: V3): V3 => [a[0] + (v[0] - a[0]) * s, a[1] + (v[1] - a[1]) * s, a[2] + (v[2] - a[2]) * s];
  const all = [...m.keys, ...(m.phases ?? []).flatMap((p) => p.keys ?? [])];
  // A foot whose lowest point stood on the floor keeps it there, lifted or lowered as one through the motion.
  const floored = ([0, 1] as const).map((i) => Math.min(...all.map((p) => p.feet[i][1])) - BODY.ankle < 0.03);
  // Unless it bridges from a hold above the floor to its heels on straight
  // legs (an inverted row, a bench dip): that body turns about its hands
  // instead, to bring its heels down.
  const stretched = (sk: Skeleton) => ([0, 1] as const).every((i) => len(sub(sk.ankle[i], sk.hip[i])) > 0.97 * (BODY.thigh + BODY.shin));
  const first = solve(m.keys[0]);
  const bridge = a[1] > 0 && floored[0] && floored[1] && stretched(first);
  const lift = ([0, 1] as const).map((i) => {
    const low = Math.min(...all.map((p) => p.feet[i][1]));
    return floored[i] && !bridge ? low - BODY.ankle + body.ankle - at([0, low, 0])[1] : 0;
  });
  // What holds still as the proportions change: the hands on a bar, the hips
  // on a seat or lying on the floor, or else whatever of the legs is on the
  // floor, the hips riding on the legs. A body held clear of the floor (a
  // captain's chair) keeps its hips.
  const hang = onHands(m.keys[0], equipment);
  // How high each foot is off the floor, flat or up on its toes.
  const above = (sk: Skeleton, i: 0 | 1) => Math.min(sk.ankle[i][1] - BODY.ankle, sk.toe[i][1]);
  const stands = !hang && a[1] === 0 && m.keys[0].pelvis[1] > 0.2 && (shaped ? all.some((p) => [0, 1].some((i) => above(solve(p), i as 0 | 1) < 0.03)) : false);
  // A standing body's foot that never moves stands on something (a box), floor or not.
  const still = ([0, 1] as const).map((i) => stands && all.every((p) => len(sub(p.feet[i], m.keys[0].feet[i])) < 0.005));
  // What each key's proportions change: how far each hip moves from its
  // ankle and each hand from its shoulder, and where the hips go.
  const fit = (p: Pose) => {
    const sk = solve(p);
    const d = (from: V3, to: V3, r: number) => mul(sub(to, from), s * (r - 1));
    const leg = ([0, 1] as const).map((i) => plus(d(sk.ankle[i], sk.knee[i], q("shin")), d(sk.knee[i], sk.hip[i], q("thigh"))));
    const reach = ([0, 1] as const).map((i) => sub(sk.hand[i], sk.shoulder[i]));
    // A straight or tightly folded arm keeps its elbow's angle; one between
    // keeps its hand where it was against the shoulder (a bar on the back),
    // unless that would all but straighten a shorter arm.
    const straight = (i: 0 | 1) => {
      const open = len(reach[i]) / (BODY.upperArm + BODY.forearm);
      return Math.max(smoothstep(0.8, 0.97, open), 1 - smoothstep(0.3, 0.36, open), smoothstep(0.85, 0.95, (len(reach[i]) * s) / (body.upperArm + body.forearm)));
    };
    const limb = ([0, 1] as const).map((i) => plus(d(sk.shoulder[i], sk.elbow[i], q("upperArm")), d(sk.elbow[i], sk.hand[i], q("forearm"))));
    const arm = ([0, 1] as const).map((i) => (hang ? limb[i] : mul(limb[i], straight(i))));
    const shoulder = ([0, 1] as const).map((i) => plus(d(sk.pelvis, sk.chest, q("torso")), mul(sk.frame.left, sideSign(i) * s * BODY.shoulderHalf * (q("shoulderHalf") - 1))));
    // Each leg bears on its knee when kneeling, else on its foot as far as the foot is on the floor this moment.
    const kneel = ([0, 1] as const).map((i) => sk.knee[i][1] < 0.1);
    const down = ([0, 1] as const).map((i) => (kneel[i] || bridge ? 0 : still[i] ? 1 : 1 - smoothstep(0.02, 0.06, above(sk, i))));
    // A hand on the floor bears weight there, for a body up on its legs; lying down, it rests beside it.
    const planted = ([0, 1] as const).map((i) => (stands ? 1 - smoothstep(0.06, 0.15, p.hands[i][1]) : 0));
    let move: V3 = [0, 0, 0];
    if (hang) move = mul(plus(...([0, 1] as const).map((i) => sub(mul(arm[i], -1), shoulder[i]))), 0.5);
    else if (stands) {
      // Weighted by how much each leg bears; in the air both count a little, so the hips carry on smoothly.
      const w = ([0, 1] as const).map((i) => (kneel[i] ? 1 : down[i]) + 0.05);
      const bear = ([0, 1] as const).map((i) => (kneel[i] ? d(sk.knee[i], sk.hip[i], q("thigh")) : leg[i]));
      move = mul(plus(mul(bear[0], w[0]), mul(bear[1], w[1])), 1 / (w[0] + w[1]));
    }
    return { sk, leg, reach, limb, arm, shoulder, kneel, down, planted, move };
  };
  const fits = new Map(shaped ? all.map((p) => [p, fit(p)]) : []);
  // A hand on the floor stays where it is put for the whole motion: along
  // the floor as far as the hips go on average while it is down.
  const placed = ([0, 1] as const).map((i): V3 => {
    let [sum, n]: [V3, number] = [[0, 0, 0], 0];
    for (const f of fits.values()) [sum, n] = [add(sum, mul([f.move[0], 0, f.move[2]], f.planted[i])), n + f.planted[i]];
    return n > 0 ? mul(sum, 1 / n) : [0, 0, 0];
  });
  // A bridging body held in one line (an inverted row) keeps it, set where
  // its arms open furthest; elsewhere they bend a little more or less. One
  // whose hips sink between its hands and heels (a bench dip) keeps its arms.
  const open = (f: ReturnType<typeof fit>) => len(f.reach[0]) + len(f.reach[1]);
  const steady = [...fits.values()].reduce<ReturnType<typeof fit> | undefined>((b, f) => (!b || open(f) > open(b) ? f : b), undefined)?.move ?? [0, 0, 0];
  const line = bridge && all.every((p) => stretched(solve(p)));
  const held = (f: ReturnType<typeof fit>) => (line ? steady : f.move);
  let heels: V3[] | undefined;
  // Each foot's stance: along the floor as far as its leg would take it
  // from the hips, on average while it is down. Legs bearing unlike shares
  // (a lunge) stand closer or wider; alike (a squat), they stay put.
  const stance = ([0, 1] as const).map((i): V3 => {
    let [sum, n]: [V3, number] = [[0, 0, 0], 0];
    for (const f of fits.values()) {
      const shift = sub(held(f), f.leg[i]);
      [sum, n] = [add(sum, mul([shift[0], 0, shift[2]], f.down[i])), n + f.down[i]];
    }
    return n > 0 ? mul(sum, 1 / n) : [0, 0, 0];
  });
  // A walk scales from the hips down as one by the legs' length, its stride
  // with them, so the knees bend as before and a planted foot stays put.
  const k = (body.thigh + body.shin) / (BODY.thigh + BODY.shin);
  const stride = (v: V3): V3 => [a[0] + (v[0] - a[0]) * k, a[1] + (v[1] - BODY.ankle - a[1]) * k + body.ankle, a[2] + (v[2] - a[2]) * k];
  const pose = (p: Pose): Pose => {
    let pelvis = at(p.pelvis);
    let hands: V3[] = [at(p.hands[0]), at(p.hands[1])];
    let feet: V3[] = [add1(at(p.feet[0]), lift[0]), add1(at(p.feet[1]), lift[1])];
    let trunk = p.torso;
    const f = fits.get(p);
    if (m.travel) {
      const move = sub(stride(p.pelvis), pelvis);
      [pelvis, feet] = [stride(p.pelvis), [stride(p.feet[0]), stride(p.feet[1])]];
      if (f) hands = ([0, 1] as const).map((i) => add(hands[i], plus(move, f.shoulder[i], f.arm[i])));
    } else if (f) {
      const { sk, leg, reach, limb, arm, shoulder, kneel, down, planted } = f;
      const move = held(f);
      pelvis = add(pelvis, move);
      // A foot off the floor goes with the hips and reaches as far as its leg
      // does; one on the floor stays where its stance puts it.
      feet = ([0, 1] as const).map((i) => add(feet[i], mix(sub(move, leg[i]), stance[i], down[i])));
      hands = ([0, 1] as const).map((i) => (hang ? hands[i] : add(hands[i], mix(plus(move, shoulder[i], arm[i]), placed[i], planted[i]))));
      if (planted[0] + planted[1] > 0) {
        // The body tips as one about what bears the legs, keeping the hips'
        // angle, until each planted arm is as far open as the reference's.
        const bears = ([0, 1] as const).map((i) => (stands ? (kneel[i] ? 1 : down[i]) : 0));
        const base = bears[0] + bears[1] > 0 ? mul(plus(...([0, 1] as const).map((i) => mul(kneel[i] ? at(sk.knee[i]) : feet[i], bears[i]))), 1 / (bears[0] + bears[1])) : pelvis;
        // Tipped by pitch, or by roll for a body lying sideways to its line (a side plank).
        const line = sub(at(mul(add(sk.shoulder[0], sk.shoulder[1]), 0.5)), base);
        const level = frameOf([0, p.torso[1], 0]);
        const axis = Math.abs(dot(cross(line, [0, 1, 0]), level.left)) >= Math.abs(dot(cross(line, [0, 1, 0]), level.fwd)) ? 0 : 2;
        const torso = (deg: number): V3 => p.torso.map((v, j) => (j === axis ? v + deg : v)) as V3;
        const tipped = (deg: number) => add(base, rebase(sub(pelvis, base), frameOf(p.torso), frameOf(torso(deg))));
        const open = ([0, 1] as const).map((i) => (len(reach[i]) / (BODY.upperArm + BODY.forearm)) * (body.upperArm + body.forearm));
        const miss = (deg: number) => {
          const k = solve({ ...p, ...(p.shrug !== undefined && { shrug: p.shrug * s }), pelvis: tipped(deg), hands: [hands[0], hands[1]], feet: [feet[0], feet[1]], torso: torso(deg) }, body);
          return ([0, 1] as const).reduce<number>((sum, i) => sum + (len(sub(hands[i], k.shoulder[i])) - open[i]) * planted[i], 0);
        };
        const m0 = miss(0);
        let [x0, x1, y0, y1] = [0, 2, m0, miss(2)];
        for (let n = 0; n < 4 && Math.abs(y1 - y0) > 1e-6; n++) {
          const x = Math.max(-20, Math.min(20, x1 - (y1 * (x1 - x0)) / (y1 - y0)));
          [x0, y0, x1, y1] = [x1, y1, x, miss(x)];
        }
        if (Math.abs(y1) < Math.abs(m0)) {
          // A hand free of the floor (on the hip) tips with the body.
          const carry = (v: V3) => add(base, rebase(sub(v, base), frameOf(p.torso), frameOf(torso(x1))));
          [trunk, pelvis] = [torso(x1), carry(pelvis)];
          hands = hands.map((h, i) => mix(carry(h), h, planted[i]!));
        }
      }
    }
    if (bridge) {
      const hold = mul(add(hands[0], hands[1]), 0.5);
      const swing = (deg: number) => (v: V3) => add(hold, turn(sub(v, hold), first.frame.left, deg));
      // How far the heels are above where they should be, turned by `deg`;
      // it changes one way over a quarter turn either side, so halve the range until it is nil.
      const want = (p.feet[0][1] + p.feet[1][1]) / 2 - BODY.ankle + body.ankle;
      const high = (deg: number) => (swing(deg)(feet[0])[1] + swing(deg)(feet[1])[1]) / 2 - want;
      let [lo, hi] = [-45, 45];
      const rising = high(hi) > high(lo);
      for (let n = 0; n < 30; n++) {
        const at = (lo + hi) / 2;
        if (high(at) > 0 === rising) hi = at;
        else lo = at;
      }
      const deg = (lo + hi) / 2;
      // The heels stay where the first pose put them.
      [pelvis, hands, feet, trunk] = [swing(deg)(pelvis), hands.map(swing(deg)), heels ?? feet.map(swing(deg)), [trunk[0] + deg, trunk[1], trunk[2]]];
    }
    return {
      ...p,
      pelvis,
      torso: trunk,
      hands: [hands[0], hands[1]],
      feet: [feet[0], feet[1]],
      ...(p.shrug !== undefined && { shrug: p.shrug * s }),
    };
  };
  if (bridge) heels = pose(m.keys[0]).feet;
  // A foot that hangs clear of the floor keeps as clear as it was, up to
  // 4 cm: longer legs turn it up about the knee (a captain's chair folds
  // them, a leg extension starts a little higher), each the way its shin
  // leans while it is low.
  const clear = ([0, 1] as const).map((i) => body.ankle + Math.min(0.04, Math.min(...all.map((p) => p.feet[i][1])) - BODY.ankle) * s);
  const shaped0 = new Map(all.map((p) => [p, pose(p)]));
  const shin = (k: Pose, sk: Skeleton, i: 0 | 1) => {
    const back = norm([-sk.pelvisFrame.fwd[0], 0, -sk.pelvisFrame.fwd[2]]);
    const r = sub(k.feet[i], sk.knee[i]);
    return { r, back, down: -r[1], lean: dot(r, back) };
  };
  const solved = new Map([...shaped0.values()].map((k) => [k, solve(k, body)]));
  const way = ([0, 1] as const).map((i) => {
    let sum = 0;
    for (const [k, sk] of solved) if (k.feet[i][1] < clear[i]) sum += Math.atan2(shin(k, sk, i).lean, shin(k, sk, i).down) * (clear[i] - k.feet[i][1]);
    return sum < 0 ? -1 : 1;
  });
  const lifted = (p: Pose): Pose => {
    const k = shaped0.get(p)!;
    if (floored[0] && floored[1]) return k;
    const sk = solved.get(k)!;
    const feet = ([0, 1] as const).map((i): V3 => {
      if (floored[i] || k.feet[i][1] >= clear[i]) return k.feet[i];
      const { r, back, down, lean } = shin(k, sk, i);
      const reach = Math.hypot(down, lean);
      const turn = way[i] * Math.acos(Math.min(1, (sk.knee[i][1] - clear[i]) / reach));
      const aside = sub(r, comb([back, lean], [[0, 1, 0], -down]));
      return add(sk.knee[i], comb([aside, 1], [back, reach * Math.sin(turn)], [[0, 1, 0], -reach * Math.cos(turn)]));
    });
    return { ...k, feet: [feet[0]!, feet[1]!] };
  };
  return { ...m, keys: m.keys.map(lifted), ...(m.travel && { travel: m.travel * k }), ...(m.phases && { phases: m.phases.map((ph) => (ph.keys ? { ...ph, keys: ph.keys.map(lifted) } : ph)) }) };
}

const add1 = (v: V3, dy: number): V3 => [v[0], v[1] + dy, v[2]];
const plus = (...vs: V3[]): V3 => vs.reduce(add, [0, 0, 0]);
/** `v` turned by `deg` degrees about the unit axis `k`. */
const turn = (v: V3, k: V3, deg: number): V3 => {
  const [c, sn] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  return plus(mul(v, c), mul(cross(k, v), sn), mul(k, dot(k, v) * (1 - c)));
};
/** `v`, held in frame `from`, carried over to frame `to`. */
const rebase = (v: V3, from: Frame, to: Frame): V3 => plus(mul(to.left, dot(v, from.left)), mul(to.up, dot(v, from.up)), mul(to.fwd, dot(v, from.fwd)));
const smoothstep = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
