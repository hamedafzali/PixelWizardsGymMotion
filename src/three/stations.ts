import * as THREE from "three";
import { anchorPoint, type Skeleton } from "../rig.js";
import type { Part, V3 } from "../types.js";
import { add, mix, mul, rad, sub } from "../vec.js";
import { AXIS, BOTH, touch, touchEach } from "./contact.js";
import { G, M, SUPPORT, beam, bolt, cushion, group, mesh, plateDisc, post, rbox, rod, roundedGeo, span, v, weightStack, xRod, type Built } from "./equipment.js";

// Machine stations: the frames around the body for the selectorised and
// plate-loaded machines that are more than a seat and a lever. Each is built
// around the poses its exercise reaches (anchor positions measured from the
// motion), so pads land where the body touches them. Parts that move with the
// body (a hack-squat carriage, a calf-raise yoke) follow an anchor each frame.

type Station = (Part & { kind: "station" })["type"];

/** Non-slip steel deck: a plate with a rubber top, raised `y` off the floor. */
function deck(at: V3, size: V3, tilt = 0) {
  const m = M();
  const g = group(rbox([0, 0, 0], size, m.frame, 0, 0.008), rbox([0, size[1] / 2 + 0.002, 0], [size[0] - 0.03, 0.006, size[2] - 0.03], m.grip, 0, 0.002));
  g.position.copy(v(at));
  g.rotation.x = rad(tilt);
  return g;
}
/** A deck stood on: the soles it carries, each one required. */
const standOn = (d: THREE.Object3D, size: V3, soles: readonly ("soleL" | "soleR")[] = BOTH.soles) =>
  touchEach(d, soles, { box: [size[0] / 2, size[1] / 2, size[2] / 2] });

/** Floor frame: two side rails joined at both ends. */
function base(w: number, z0: number, z1: number, t = 0.07) {
  const g = new THREE.Group();
  for (const s of [1, -1]) g.add(beam([s * w, t / 2, z0], [s * w, t / 2, z1], t));
  for (const z of [z0, z1]) g.add(beam([w, t / 2, z], [-w, t / 2, z], t));
  for (const [sx, z] of [[1, z0], [-1, z0], [1, z1], [-1, z1]] as const) g.add(rbox([sx * w, 0.005, z], [0.12, 0.01, 0.12], M().grip, 0, 0.003));
  return g;
}

/** A pair of loaded plate horns along X at height y, `x` out from the centre. */
function horns(x: number, at: V3, plates = 2) {
  const m = M();
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const h = xRod(0.26, 0.025, m.chrome);
    h.position.set(at[0] + s * (x + 0.08), at[1], at[2]);
    const collar = xRod(0.03, 0.04, m.frame, G().disc);
    collar.position.set(at[0] + s * (x - 0.05), at[1], at[2]);
    g.add(h, collar);
    for (let k = 0; k < plates; k++) {
      const p = plateDisc(0.2, 0.04, 20);
      p.position.set(at[0] + s * (x + k * 0.046), at[1], at[2]);
      g.add(p);
    }
  }
  return g;
}

/** Horizontal grip with a rubber sleeve along X. */
function grip(at: V3, w: number) {
  const m = M();
  const g = group(xRod(w + 0.04, 0.014, m.chrome), xRod(w, 0.018, m.grip));
  g.position.copy(v(at));
  return g;
}

/** A grip that stands in each hand, along `d`, on a strut from where `from` says. */
function handles(d: V3, from: (hand: V3, side: 1 | -1) => V3, half = 0.065) {
  const m = M();
  const g = new THREE.Group();
  const bars = ([1, -1] as const).map((s) => {
    const bar = touch(rod([0, 0, 0], [0, 1, 0], 0.017, m.grip), s === 1 ? "handL" : "handR", AXIS);
    const strut = rod([0, 0, 0], [0, 1, 0], 0.012, m.chrome);
    g.add(bar, strut);
    return { s, bar, strut };
  });
  const update = (sk: Skeleton) =>
    bars.forEach(({ s, bar, strut }, i) => {
      const h = sk.hand[i]!;
      const end = add(h, mul(d, -half));
      span(bar, end, add(h, mul(d, half)), 0.017);
      span(strut, end, from(h, s), 0.012);
    });
  return { object: g, update };
}

// ── Plate-loaded hack squat ────────────────────────────────────────────────

function hack(): Built {
  const m = M();
  const g = new THREE.Group();
  // The back rides the carriage along this line, 65° from the floor and
  // leaning back as the back does, so the hips come down towards the feet.
  const a = rad(65);
  const D: V3 = [0, Math.sin(a), -Math.cos(a)];
  const B: V3 = [0, -Math.cos(a), -Math.sin(a)]; // behind the back, off the rails
  const statics = new THREE.Group();
  g.add(statics, standOn(deck([0, 0.04, 0.26], [0.74, 0.03, 0.56], -14), [0.74, 0.03, 0.56]));
  // Platform supports.
  for (const s of [1, -1]) g.add(beam([s * 0.3, 0.02, 0.05], [s * 0.3, 0.1, 0.5], 0.05));
  let p0: V3 | null = null;
  const car = new THREE.Group();
  for (const s of [1, -1]) {
    car.add(rbox([s * 0.3, 0, 0], [0.1, 0.24, 0.1], m.shroud, 0, 0.014));
    car.add(rbox([s * 0.3, 0, 0.055], [0.06, 0.18, 0.01], m.accent, 0, 0.003));
  }
  car.add(rbox([0, -0.05, 0.035], [0.52, 0.68, 0.03], m.shroud, 0, 0.01));
  const cross = xRod(0.66, 0.03, m.frame);
  cross.position.set(0, 0.12, 0);
  car.add(cross, horns(0.4, [0, -0.18, -0.02]));
  g.add(car);
  // Handles beside the hips, on arms down from the carriage.
  const grips = handles(mul(B, -1), (h, k) => {
    const c = car.position;
    return add([c.x + k * 0.3, c.y, c.z], mul(D, -0.1));
  });
  g.add(grips.object);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), v(D), v(mul(B, -1)));
  car.quaternion.setFromRotationMatrix(basis);
  return {
    object: g,
    update(sk) {
      const at = add(anchorPoint(sk, "upperBack"), mul(B, 0.13));
      if (!p0) {
        p0 = at;
        // Rails from the floor to above the shoulders, on a tall rear leg.
        const lo = add(p0, mul(D, (0.14 - p0[1]) / D[1]));
        const hi = add(p0, mul(D, (1.85 - p0[1]) / D[1]));
        for (const s of [1, -1]) {
          statics.add(beam([s * 0.3, lo[1], lo[2]], [s * 0.3, hi[1], hi[2]], 0.075));
          statics.add(rod(add([s * 0.3, lo[1], lo[2]], mul(B, -0.045)), add([s * 0.3, hi[1], hi[2]], mul(B, -0.045)), 0.012, m.chrome));
          statics.add(post(s * 0.3, hi[2] - 0.06, hi[1], 0.075));
          statics.add(beam([s * 0.3, 0.035, lo[2] - 0.1], [s * 0.3, 0.035, 0.55], 0.07));
          // Rubber stops at the bottom of the travel.
          statics.add(rod(add([s * 0.3, lo[1], lo[2]], mul(D, 0.25)), add([s * 0.3, lo[1], lo[2]], mul(D, 0.33)), 0.03, m.grip));
        }
        statics.add(beam([0.34, hi[1] - 0.02, hi[2]], [-0.34, hi[1] - 0.02, hi[2]], 0.07));
        for (const z of [lo[2] - 0.1, 0.55]) statics.add(beam([0.34, 0.035, z], [-0.34, 0.035, z], 0.07));
      }
      const t = (at[1] - p0[1]) * D[1] + (at[2] - p0[2]) * D[2];
      car.position.copy(v(add(p0, mul(D, t))));
      grips.update(sk);
    },
  };
}

// ── Standing and seated calf ───────────────────────────────────────────────

function calf(): Built {
  const m = M();
  const g = new THREE.Group();
  const z = -0.3;
  for (const s of [1, -1]) g.add(post(s * 0.42, z, 2.1, 0.075), rod([s * 0.42, 0.1, z + 0.045], [s * 0.42, 2.0, z + 0.045], 0.011, m.chrome));
  g.add(beam([0.46, 2.08, z], [-0.46, 2.08, z], 0.075), base(0.42, -0.55, 0.42));
  // Toe block with a rounded front lip.
  g.add(standOn(rbox([0, 0.05, 0.145], [0.6, 0.1, 0.27], m.frame, 0, 0.014), [0.6, 0.1, 0.27]), rbox([0, 0.102, 0.145], [0.56, 0.006, 0.23], m.grip, 0, 0.002));
  const lip = xRod(0.6, 0.03, m.frame);
  lip.position.set(0, 0.07, 0.28);
  g.add(lip);
  const s = weightStack([0, 0, -0.62], 1.75, 0);
  g.add(s.object);
  // The yoke rides the uprights with the shoulders; its handles hang from the arms into the hands.
  const yoke = new THREE.Group();
  for (const k of [1, -1]) {
    yoke.add(rbox([k * 0.42, 0, z], [0.12, 0.18, 0.12], m.shroud, 0, 0.016));
    yoke.add(beam([k * 0.33, 0.02, z], [k * 0.3, 0.02, 0.0], 0.06));
  }
  yoke.add(beam([0.42, 0.02, z], [-0.42, 0.02, z], 0.06));
  const handles = [1, -1].map(() => {
    const h = new THREE.Group();
    h.add(rod([0, 0, -0.07], [0, 0, 0.07], 0.016, m.grip), rod([0, 0, -0.07], [0, 0.12, -0.12], 0.012, m.chrome));
    return h;
  });
  g.add(yoke, ...handles);
  return {
    object: g,
    update(sk, ctx) {
      yoke.position.y = anchorPoint(sk, "shoulders")[1] + 0.05;
      handles.forEach((h, i) => h.position.copy(v(sk.hand[i])));
      s.lift(ctx.load);
    },
  };
}

function seatedCalf(): Built {
  const m = M();
  const g = group(base(0.28, -0.3, 0.8));
  g.add(standOn(rbox([0, 0.06, 0.665], [0.5, 0.08, 0.25], m.frame, 0, 0.014), [0.5, 0.08, 0.25]), rbox([0, 0.102, 0.665], [0.46, 0.006, 0.21], m.grip, 0, 0.002));
  // Plate horn and its arm on the front of the knee lever.
  const front = new THREE.Group();
  front.add(beam([0.32, 0, -0.02], [0.32, 0, 0.2], 0.05), beam([-0.32, 0, -0.02], [-0.32, 0, 0.2], 0.05), horns(0.36, [0, 0, 0.2], 1));
  g.add(front);
  // A bar over the knee pad to hold.
  const hold = grip([0, 0, 0], 0.44);
  const legs = [1, -1].map(() => rod([0, 0, 0], [0, 1, 0], 0.012, m.chrome));
  g.add(hold, ...legs);
  // Release lever by the right knee.
  g.add(rod([-0.36, 0.6, -0.1], [-0.42, 0.85, 0.0], 0.012, m.chrome), rbox([-0.42, 0.87, 0.0], [0.03, 0.06, 0.03], m.accent, 0, 0.008));
  return {
    object: g,
    update(sk) {
      front.position.copy(v(add(anchorPoint(sk, "knees"), [0, 0.1, 0])));
      const at = mix(sk.hand[0], sk.hand[1], 0.5);
      hold.position.copy(v(at));
      legs.forEach((l, i) => span(l, add(at, [i ? -0.23 : 0.23, 0, 0]), add(anchorPoint(sk, "knees"), [i ? -0.23 : 0.23, 0.1, 0]), 0.012));
    },
  };
}

// ── Glute kickback ─────────────────────────────────────────────────────────

function kickback(): Built {
  const m = M();
  const g = group(base(0.3, -0.35, 0.72));
  // Standing deck under the support foot.
  g.add(standOn(deck([0.05, -0.003, 0.04], [0.42, 0.006, 0.5]), [0.42, 0.006, 0.5], ["soleL"]));
  // Front column with the chest support, forearm pads and handles.
  g.add(post(0, 0.64, 1.18, 0.09));
  g.add(beam([0, 0.955, 0.64], [0, 0.955, 0.42], 0.07));
  for (const s of [1, -1]) {
    g.add(beam([0, 0.915, 0.6], [s * 0.2, 0.915, 0.5], 0.05));
    g.add(touch(cushion([s * 0.2, 0.955, 0.42], [0.11, 0.06, 0.34]), s === 1 ? "forearmL" : "forearmR", { box: [0.055, 0.03, 0.17] }));
  }
  const grips = handles([0, 1, 0], (_h, k) => [k * 0.2, 0.915, 0.5]);
  g.add(grips.object);
  // Gauge plate on the column.
  g.add(rbox([0, 0.7, 0.69], [0.07, 0.3, 0.006], m.accent, 0, 0.003));
  const s = weightStack([0, 0, 1.05], 1.6);
  g.add(s.object);
  return {
    object: g,
    update(sk, ctx) {
      grips.update(sk);
      s.lift(ctx.load);
    },
  };
}

// ── Lying leg curl ─────────────────────────────────────────────────────────

function legCurl(): Built {
  const m = M();
  const g = group(base(0.22, -0.4, 0.82));
  // Hip pad with the hump under the pelvis, then the chest pad lower ahead.
  g.add(touch(cushion([0, 0.69, -0.12], [0.36, 0.08, 0.58], -4), ["seat", "thighL", "thighR", "front"], { box: [0.18, 0.04, 0.29] }));
  g.add(touch(cushion([0, 0.67, 0.5], [0.36, 0.08, 0.5], 6), "front", { box: [0.18, 0.04, 0.25] }));
  // Spine under the pads on two legs.
  g.add(beam([0, 0.6, -0.42], [0, 0.6, 0.78], 0.08));
  for (const z of [-0.36, 0.72]) g.add(beam([0, 0.6, z], [0, 0.04, z], 0.08));
  // Handles under the front of the chest pad.
  for (const s of [1, -1]) g.add(beam([0, 0.6, 0.74], [s * 0.22, 0.74, 0.74], 0.04), touch(rod([s * 0.22, 0.74, 0.66], [s * 0.22, 0.74, 0.82], 0.018, m.grip), s === 1 ? "handL" : "handR", AXIS));
  const s = weightStack([0.66, 0, -0.42], 1.55);
  g.add(s.object);
  return { object: g, update: (_sk, ctx) => s.lift(ctx.load) };
}

// ── 45° hyperextension ─────────────────────────────────────────────────────

function hyper(): Built {
  const m = M();
  const g = group(base(0.24, -0.8, 0.32));
  const a = rad(45);
  const D: V3 = [0, Math.sin(a), Math.cos(a)]; // up the body line
  const F: V3 = [0, -Math.cos(a), Math.sin(a)]; // out of the front of the body
  // Main spine from the foot plate up under the hip pad.
  const lo: V3 = [0, 0.16, -0.8];
  // The hip pad sits under the hip crease so the trunk folds over its top edge.
  const padAt = add(add([0, 0.8, 0.02], mul(D, -0.2)), mul(F, 0.04));
  const hi: V3 = add(padAt, mul(F, -0.08));
  g.add(beam(lo, hi, 0.08));
  g.add(beam(hi, [0, 0.04, hi[2] + 0.22], 0.07));
  // Foot plate and ankle rollers behind the heels.
  g.add(standOn(deck([0, 0.24, -0.63], [0.4, 0.03, 0.3], -45), [0.4, 0.03, 0.3]));
  g.add(beam([0, 0.24, -0.63], add([0, 0.24, -0.63], mul(F, -0.1)), 0.05));
  const rollerAt = add(add([0, 0.32, -0.62], mul(D, 0.16)), mul(F, -0.08));
  for (const s of [1, -1]) {
    const r = touch(group(xRod(0.15, 0.045, m.pad), xRod(0.17, 0.01, m.chrome)), s === 1 ? ["shinL", "soleL"] : ["shinR", "soleR"], { a: [-0.075, 0, 0], b: [0.075, 0, 0], r: 0.045 });
    r.position.copy(v(add(rollerAt, [s * 0.09, 0, 0])));
    g.add(r);
  }
  g.add(beam(add(rollerAt, mul(F, 0.0)), add(rollerAt, mul(F, 0.15)), 0.04));
  // Hip pad on its post, with handles at the sides.
  g.add(touch(cushion(padAt, [0.45, 0.08, 0.36], -45), ["thighL", "thighR", "seat", "front"], { box: [0.225, 0.04, 0.18] }));
  for (const s of [1, -1]) {
    g.add(beam(hi, [s * 0.3, 0.74, -0.02], 0.04));
    g.add(rod([s * 0.3, 0.74, -0.02], [s * 0.33, 0.86, 0.06], 0.018, m.grip));
  }
  return { object: g };
}

// ── Hip thrust ─────────────────────────────────────────────────────────────

function hipThrust(): Built {
  const m = M();
  const g = group(base(0.42, -0.78, 0.6));
  g.add(benchBox({ kind: "benchBox", at: [0, 0.22, -0.72], size: [0.9, 0.44, 0.36] }).object);
  g.add(standOn(deck([0, -0.003, 0.42], [0.7, 0.006, 0.42]), [0.7, 0.006, 0.42]));
  // Pivot towers for the hip lever, with plate horns behind them.
  for (const s of [1, -1]) g.add(post(s * 0.42, 0.35, 0.36, 0.07), beam([s * 0.36, 0.32, 0.35], [s * 0.42, 0.32, 0.35], 0.05));
  // Handles out of the sides of the hip pad.
  const grips = handles([1, 0, 0], (h, k) => [k * 0.2, h[1], h[2]], 0.06);
  g.add(grips.object);
  return { object: g, update: (sk) => grips.update(sk) };
}

// ── Rotary torso ───────────────────────────────────────────────────────────

function rotary(): Built {
  const m = M();
  const g = new THREE.Group();
  // Turntable under the seat.
  const table = mesh(G().disc, m.frame);
  table.scale.set(0.34, 0.05, 0.34);
  table.position.y = 0.03;
  const ring = mesh(G().disc, m.grip);
  ring.scale.set(0.36, 0.012, 0.36);
  ring.position.y = 0.006;
  g.add(ring, table);
  // Front column with the arm that carries the chest pads.
  g.add(post(0, 0.6, 1.25, 0.09), base(0.26, 0.45, 0.95));
  const arm = mesh(roundedGeo([0.06, 1, 0.06], 0.015), m.frame);
  // The yoke's handles stand in the hands, its bar across between them.
  const yoke = new THREE.Group();
  const handles = [1, -1].map(() => rod([0, -0.1, 0], [0, 0.1, 0], 0.018, m.grip));
  const bar = xRod(1, 0.02, m.frame);
  bar.position.y = -0.1;
  yoke.add(...handles, bar);
  g.add(arm, yoke);
  const s = weightStack([0.62, 0, -0.55], 1.55);
  g.add(s.object);
  const hub: V3 = [0, 1.15, 0.6];
  return {
    object: g,
    update(sk, ctx) {
      const at = mix(sk.hand[0], sk.hand[1], 0.5);
      const across = sub(sk.hand[0], sk.hand[1]);
      const half = Math.hypot(...across) / 2;
      handles.forEach((h, i) => (h.position.x = i ? -half : half));
      bar.scale.y = 2 * half + 0.04;
      const d = sub(add(at, [0, -0.1, 0]), hub);
      const l = Math.hypot(...d);
      arm.position.copy(v(add(hub, mul(d, 0.5))));
      arm.scale.set(1, l, 1);
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(d).normalize());
      yoke.position.copy(v(at));
      yoke.rotation.y = Math.atan2(-across[2], across[0]);
      s.lift(ctx.load);
    },
  };
}

// ── Captain's chair ────────────────────────────────────────────────────────

function captain(): Built {
  const m = M();
  const g = group(base(0.34, -0.42, 0.52));
  for (const s of [1, -1]) {
    g.add(post(s * 0.32, -0.3, 2.2, 0.07));
    // Arm rests on a strut, braced down to the front foot.
    g.add(beam([s * 0.32, 1.14, -0.3], [s * 0.24, 1.14, 0.3], 0.05));
    g.add(beam([s * 0.24, 1.12, 0.22], [s * 0.34, 0.04, 0.52], 0.06));
    g.add(touch(cushion([s * 0.24, 1.2, 0.06], [0.11, 0.06, 0.4]), s === 1 ? "forearmL" : "forearmR", { box: [0.055, 0.03, 0.2] }));
    // Foot step on the back frame.
    g.add(beam([s * 0.32, 0.42, -0.3], [s * 0.18, 0.42, -0.12], 0.04));
  }
  g.add(touch(cushion([0, 1.18, -0.225], [0.42, 0.62, 0.07]), "back", { box: [0.21, 0.31, 0.035] }));
  g.add(cushion([0, 0.86, -0.235], [0.3, 0.08, 0.06]));
  for (const y of [0.9, 1.5, 2.17]) g.add(beam([0.32, y, -0.3], [-0.32, y, -0.3], 0.06));
  g.add(rbox([0, 0.43, -0.12], [0.36, 0.03, 0.12], m.grip, 0, 0.006));
  // Pull-up handles over the top.
  for (const s of [1, -1]) g.add(beam([s * 0.32, 2.17, -0.3], [s * 0.38, 2.17, 0.1], 0.05), rod([s * 0.38, 2.17, 0.1], [s * 0.38, 2.17, 0.32], 0.02, m.grip));
  const grips = handles([0, 1, 0], (_h, k) => [k * 0.24, 1.15, 0.29]);
  g.add(grips.object);
  return { object: g, update: (sk) => grips.update(sk) };
}

// ── Seated cable row bench ─────────────────────────────────────────────────

function rowBench(): Built {
  const m = M();
  const g = new THREE.Group();
  g.add(touch(cushion([0, 0.295, 0.08], [0.32, 0.07, 1.0]), "seat", { box: [0.16, 0.035, 0.5] }));
  g.add(beam([0, 0.235, -0.42], [0, 0.235, 0.98], 0.08));
  for (const z of [-0.36, 0.4]) g.add(beam([0, 0.235, z], [0, 0.04, z], 0.08), beam([0.22, 0.035, z], [-0.22, 0.035, z], 0.07));
  g.add(beam([0, 0.035, -0.36], [0, 0.035, 1.12], 0.07));
  // Two angled foot plates with heel lips on an upright.
  g.add(beam([0, 0.035, 0.8], [0, 0.25, 0.8], 0.07));
  for (const s of [1, -1]) {
    g.add(standOn(deck([s * 0.14, 0.264, 0.7545], [0.2, 0.025, 0.3], -36.9), [0.2, 0.025, 0.3], [s === 1 ? "soleL" : "soleR"]));
    g.add(beam([0, 0.235, 0.8], [s * 0.14, 0.235, 0.8], 0.04));
  }
  return { object: g };
}

/** Upholstered pad on a steel stand: chest pads, preacher and arm pads. */
export function padStand(p: Part & { kind: "padStand" }): Built {
  const g = new THREE.Group();
  const c = touch(cushion([0, 0, 0], p.size), SUPPORT, { box: mul(p.size, 0.5) });
  const ax = p.size.indexOf(Math.min(...p.size));
  // A pad facing the user (thin along Z) keeps its board away from them.
  if (ax === 2) c.rotation.y = Math.PI;
  const holder = group(c);
  holder.position.copy(v(p.at));
  holder.rotation.x = rad(p.tilt ?? 0);
  g.add(holder);
  holder.updateMatrixWorld(true);
  const back = new THREE.Vector3();
  back.setComponent(ax, -(p.size[ax] / 2 + 0.03));
  if (ax === 2) back.z = -back.z;
  holder.localToWorld(back);
  const b: V3 = [back.x, back.y, back.z];
  // A pair of pads, one per arm, shares a post between the knees: a post under each would stand in the shins.
  const paired = Math.abs(p.at[0]) > 0.05;
  const foot: V3 = [paired ? 0 : p.at[0], 0, p.at[2] + 0.24];
  const knee: V3 = [foot[0], Math.max(0.3, b[1] - (paired ? 0.03 : 0.2)), foot[2]];
  if (paired && p.at[0] < 0) {
    g.add(beam(knee, b, 0.05));
    return { object: g };
  }
  g.add(post(foot[0], foot[2], knee[1], 0.07), beam(knee, b, 0.06));
  // Height-adjust sleeve with a lime pop-pin.
  g.add(rbox([knee[0], knee[1] - 0.12, knee[2]], [0.1, 0.12, 0.1], M().shroud, 0, 0.014));
  g.add(rbox([knee[0], knee[1] - 0.12, knee[2] + 0.06], [0.025, 0.025, 0.03], M().accent, 0, 0.008));
  g.add(rbox([0, 0.005, p.at[2] + 0.24], [0.5, 0.01, 0.14], M().grip, 0, 0.003));
  return { object: g };
}

/** Padded box bench (hip thrust, bench dips, split squats, step-ups). */
export function benchBox(p: Part & { kind: "benchBox" }): Built {
  const g = new THREE.Group();
  const [x, y, z] = p.at;
  const [w, h, d] = p.size;
  const top = y + h / 2;
  g.add(touch(cushion([x, top - 0.04, z], [w, 0.08, d]), SUPPORT, { box: [w / 2, 0.04, d / 2] }));
  const ly = top - 0.09;
  const ix = w / 2 - 0.05;
  const iz = d / 2 - 0.05;
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(beam([x + sx * ix, 0, z + sz * iz], [x + sx * ix, ly, z + sz * iz], 0.05));
  for (const sz of [1, -1]) g.add(beam([x + ix, ly, z + sz * iz], [x - ix, ly, z + sz * iz], 0.05), beam([x + ix, 0.03, z + sz * iz], [x - ix, 0.03, z + sz * iz], 0.04));
  for (const sx of [1, -1]) g.add(beam([x + sx * ix, ly, z + iz], [x + sx * ix, ly, z - iz], 0.05));
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(bolt([x + sx * ix, 0.0, z + sz * iz], 0.012));
  return { object: g };
}

/** T-bar row: a grip platform with angled foot plates, a landmine base at the
 *  bar's pivot and a 20 kg plate that rides the lever towards the handle. */
function tbar(): Built {
  const m = M();
  const g = new THREE.Group();
  g.add(deck([0, 0.03, 0], [0.74, 0.06, 0.56]));
  for (const s of [1, -1]) {
    g.add(standOn(deck([s * 0.2, 0.09, 0.04], [0.2, 0.025, 0.3], -12), [0.2, 0.025, 0.3], [s === 1 ? "soleL" : "soleR"]));
    g.add(rbox([s * 0.375, 0.05, 0], [0.008, 0.02, 0.5], m.accent, 0, 0.003));
  }
  // Landmine base: a floor plate with gussets around the pivot post.
  const pivot: V3 = [0, 0.04, -1.05];
  g.add(rbox([0, 0.008, pivot[2]], [0.34, 0.016, 0.34], m.frame, 0, 0.006));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(bolt([x! * 0.13, 0.016, pivot[2] + z! * 0.13], 0.012));
  // Loading sleeve and plate, placed along pivot → handle every frame.
  const load = group(plateDisc(0.225, 0.05, 20), xRod(0.2, 0.026, m.chrome));
  const collar = xRod(0.03, 0.036, m.accent, G().disc);
  load.add(collar);
  collar.position.x = 0.04;
  g.add(load);
  const X = new THREE.Vector3(1, 0, 0);
  return {
    object: g,
    update(sk) {
      const at = anchorPoint(sk, "hands");
      const d = sub(at, pivot);
      const len = Math.hypot(...d);
      const u = mul(d, 1 / len);
      load.position.copy(v(add(pivot, mul(u, len - 0.3))));
      load.quaternion.setFromUnitVectors(X, v(u).multiplyScalar(-1));
    },
  };
}

const STATIONS: Record<Station, () => Built> = { tbar, hack, calf, seatedCalf, kickback, legCurl, hyper, hipThrust, rotary, captain, rowBench };

export function station(p: Part & { kind: "station" }): Built {
  return STATIONS[p.type]();
}

