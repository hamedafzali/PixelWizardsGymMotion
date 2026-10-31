import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { auditMotion, AUDIT_NOTICE, bodyOf, DEVICES, deviceMotion, deviceParts, fitDevice, jointAngles, JOINTS, MOTIONS, poseIn, resolveMotion, siteOf, solve } from "../dist/index.js";
import { buildPart } from "../dist/three/index.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dist = (a, b) => Math.hypot(...sub(a, b));

// A short, a reference and a tall body, and one with long legs for its height.
const BODIES = [
  ["1.55 m", bodyOf({ height: 1.55 })],
  ["1.78 m", bodyOf()],
  ["1.95 m", bodyOf({ height: 1.95 })],
  ["long legs", bodyOf({ legs: 1.08 })],
];

/** The pad's centre off the lever's sideways axis, in the plane it turns in. */
const offAxis = (p, pivot) => [0, p[1] - pivot[1], p[2] - pivot[2]];

for (const name of ["legExtension", "seatedLegCurl", "lyingLegCurl"]) {
  const device = DEVICES[name];
  const lever = device.lever;

  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`holds a ${label} body on the machine through the rep`, () => {
        const m = deviceMotion(device, body);
        const { fit } = m;
        for (const pose of m.keys) {
          const sk = solve(pose, body);
          // The knees turn on the lever's axis.
          for (const k of sk.knee) assert.ok(Math.hypot(...offAxis(k, lever.pivot)) < 0.002, `${label}: knee ${Math.hypot(...offAxis(k, lever.pivot))} m off the axis`);
          // Every surface, adjusted ones included, stays against its site.
          for (const s of fit.surfaces) {
            const gap = dot(sub(siteOf(sk, s.site).at, s.at), s.normal);
            assert.ok(Math.abs(gap) < 0.002, `${label}: ${s.site} ${gap} m from its surface`);
          }
          // The pad keeps its place on the arm: the lever is rigid.
          lever.pads.forEach((site, k) => {
            const s = siteOf(sk, site);
            const c = [s.at[0] + s.normal[0] * 0.05, s.at[1] + s.normal[1] * 0.05, s.at[2] + s.normal[2] * 0.05];
            assert.ok(Math.abs(Math.hypot(...offAxis(c, lever.pivot)) - fit.reach[k]) < 0.002, `${label}: ${site} pad slid along the arm`);
          });
          const a = jointAngles(sk);
          for (const i of [0, 1]) assert.ok(a.knee[i] <= JOINTS.kneeL.limits.flex[1], `${label}: knee ${a.knee[i]}`);
          for (const i of [0, 1]) assert.ok(dist(sk.ankle[i], pose.feet[i]) < 0.005 && dist(sk.hand[i], pose.hands[i]) < 0.005, `${label}: a hand or foot falls short`);
        }
        const audit = auditMotion(m, deviceParts(fit), { body });
        for (const k of ["reach", "joints", "balance", "slip", "floor", "collide", "jolt"]) assert.ok(audit[k] < AUDIT_NOTICE[k], `${label}: ${k} ${audit[k]}`);
      });

    it("works the knee through a full range", () => {
      const m = deviceMotion(device);
      const knee = (p) => jointAngles(solve(p)).knee[0];
      const [start, end] = [knee(m.keys[0]), knee(m.keys.at(-1))];
      if (name === "legExtension") assert.ok(start > 80 && end < 20, `${start} → ${end}`);
      else assert.ok(start < 25 && end > 105, `${start} → ${end}`);
      assert.ok(Math.max(start, end) < JOINTS.kneeL.limits.flex[1]);
    });

    // The lying curl has nothing to adjust.
    if (name !== "lyingLegCurl")
      it("is set up for each body, as a gym user adjusts it", () => {
        const [small, ref, tall] = BODIES.slice(0, 3).map(([, b]) => fitDevice(device, b));
        const back = (f) => f.surfaces.find((s) => s.site === "lowerBack").at[2];
        // A longer thigh sits further back from the knee's pivot, so the back pad moves back,
        assert.ok(back(small) > back(ref) && back(ref) > back(tall), "back pad");
        // and a longer shin puts the pad further down the arm.
        assert.ok(small.reach[0] < ref.reach[0] && ref.reach[0] < tall.reach[0], "pad along the arm");
        // The fixed seat does not move.
        assert.deepEqual(small.surfaces[0], device.surfaces[0]);
      });
  });
}

// The hip machines: two arms mirrored across the body, turning about upright
// axes, their long pads on the insides or outsides of the knees.
for (const [name, side, from, to] of [
  ["adductor", "Inner", 30, 6],
  ["abductor", "Outer", 6, 30],
]) {
  const device = DEVICES[name];
  const lever = device.lever;
  /** How far the left thigh is turned out from straight ahead, degrees. */
  const out = (sk) => (Math.atan2(sk.knee[0][0] - sk.hip[0][0], sk.knee[0][2] - sk.hip[0][2]) * 180) / Math.PI;

  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`holds a ${label} body between its arms through the rep`, () => {
        const m = deviceMotion(device, body);
        const angles = [];
        for (const pose of m.keys) {
          const sk = solve(pose, body);
          for (const s of m.fit.surfaces) {
            const gap = dot(sub(siteOf(sk, s.site).at, s.at), s.normal);
            assert.ok(Math.abs(gap) < 0.002, `${label}: ${s.site} ${gap} m from its surface`);
          }
          // The arms are mirror images, and the body stays between them.
          const l = siteOf(sk, `knee${side}L`).at;
          const r = siteOf(sk, `knee${side}R`).at;
          assert.ok(Math.abs(l[0] + r[0]) < 0.002 && Math.abs(l[2] - r[2]) < 0.002, `${label}: the knees move as mirror images`);
          assert.ok(Math.abs(sk.pelvis[0]) < 0.002, `${label}: the pelvis stays centred`);
          angles.push(out(sk));
        }
        // Each leg swings about 25° about the hip.
        assert.ok(Math.abs(angles[0] - from) < 8 && Math.abs(angles.at(-1) - to) < 8, `${label}: ${angles[0]} → ${angles.at(-1)}`);
        const audit = auditMotion(m, deviceParts(m.fit), { body });
        for (const k of ["reach", "joints", "balance", "slip", "floor", "collide", "jolt"]) assert.ok(audit[k] < AUDIT_NOTICE[k], `${label}: ${k} ${audit[k]}`);
      });

    it("turns the toes out with the arms", () => {
      const m = deviceMotion(device);
      const toesOut = (p) => p.toes[0][0];
      assert.ok(Math.sign(toesOut(m.keys.at(-1)) - toesOut(m.keys[0])) === Math.sign(to - from));
      assert.ok(Math.abs(m.keys[3].toes[0][0] + m.keys[3].toes[1][0]) < 1e-9);
      assert.equal(lever.mirror, true);
    });
  });
}

// The presses: the hands on handles that turn with the lever, the seat set
// for the body, and the rep ending where the arms straighten.
for (const name of ["chestPress", "shoulderPress"]) {
  const device = DEVICES[name];
  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`takes a ${label} body from bent arms to straight`, () => {
        const m = deviceMotion(device, body);
        const elbows = m.keys.map((pose) => {
          const sk = solve(pose, body);
          for (const s of m.fit.surfaces) {
            const gap = dot(sub(siteOf(sk, s.site).at, s.at), s.normal);
            assert.ok(Math.abs(gap) < 0.002, `${label}: ${s.site} ${gap} m from its surface`);
          }
          for (const i of [0, 1]) assert.ok(dist(sk.hand[i], pose.hands[i]) < 0.003, `${label}: a hand is off its handle`);
          assert.ok(Math.abs(pose.hands[0][0] + pose.hands[1][0]) < 1e-9, `${label}: the handles are mirror images`);
          return jointAngles(sk).elbow[0];
        });
        assert.ok(elbows[0] > 120 && elbows.at(-1) < 40, `${label}: elbow ${elbows[0]} → ${elbows.at(-1)}`);
        const audit = auditMotion(m, deviceParts(m.fit), { body });
        for (const k of ["reach", "joints", "balance", "slip", "floor", "collide", "jolt"]) assert.ok(audit[k] < AUDIT_NOTICE[k], `${label}: ${k} ${audit[k]}`);
      });

    it("raises the seat for a shorter body", () => {
      const seat = (b) => fitDevice(device, b).surfaces.find((s) => s.site === "seat").at[1];
      assert.ok(seat(BODIES[0][1]) > seat(BODIES[1][1]) && seat(BODIES[1][1]) > seat(BODIES[2][1]));
      const parts = deviceParts(fitDevice(device, BODIES[0][1]));
      assert.equal(parts.find((p) => p.kind === "seat").at[1], seat(BODIES[0][1]), "the seat is drawn where it is set");
      assert.equal(parts.filter((p) => p.kind === "lever" && p.end === "handle").length, 2);
    });
  });
}

// The pulldowns: the cable's handle drawn down a track from overhead, which
// each body takes where its arms straighten, to the upper chest.
for (const name of ["pulldown", "closePulldown"]) {
  const device = DEVICES[name];
  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`pulls the handle from straight arms to a ${label} body's chest`, () => {
        const m = deviceMotion(device, body);
        const at = m.keys.map((pose) => {
          const sk = solve(pose, body);
          for (const s of m.fit.surfaces) {
            const gap = dot(sub(siteOf(sk, s.site).at, s.at), s.normal);
            assert.ok(Math.abs(gap) < 0.002, `${label}: ${s.site} ${gap} m from its surface`);
          }
          for (const i of [0, 1]) assert.ok(dist(sk.hand[i], pose.hands[i]) < 0.003, `${label}: a hand is off the handle`);
          return { elbow: jointAngles(sk).elbow[0], above: sk.hand[0][1] - sk.shoulder[0][1] };
        });
        assert.ok(at[0].elbow < 20 && at.at(-1).elbow > 110, `${label}: elbow ${at[0].elbow} → ${at.at(-1).elbow}`);
        // The handle ends at the top of the chest, just above the shoulder joints.
        assert.ok(at.at(-1).above > 0.03 && at.at(-1).above < 0.13, `${label}: the handle ends ${at.at(-1).above} m above the shoulders`);
        const audit = auditMotion(m, deviceParts(m.fit), { body });
        for (const k of ["reach", "joints", "balance", "slip", "floor", "collide", "jolt"]) assert.ok(audit[k] < AUDIT_NOTICE[k], `${label}: ${k} ${audit[k]}`);
      });
  });
}

describe("devices", () => {
  it("pose a body at any lever angle", () => {
    const fit = fitDevice(DEVICES.legExtension);
    const a = jointAngles(solve(poseIn(fit, 30))).knee[0];
    const b = jointAngles(solve(poseIn(fit, 60))).knee[0];
    assert.ok(a - b > 25 && a - b < 35, `30° more lever straightens the knee ${a - b}°`);
  });

  it("drive the catalog's leg extension and seated leg curl", () => {
    for (const id of ["e-legext", "e-legcurl", "e-lycurl"]) {
      const { motion, equipment } = resolveMotion(MOTIONS[id]);
      assert.equal(MOTIONS[id].pattern, "machine");
      const lever = equipment.find((p) => p.kind === "lever");
      assert.ok(lever.on?.length === 2 && lever.length > 0.3, `${id} has a rigid lever on its pads`);
      if (id !== "e-lycurl") assert.ok(equipment.some((p) => p.kind === "padStand"), `${id} has its back pad`);
      assert.equal(motion.keys.length, 7);
    }
    for (const id of ["e-chestpress", "e-shpressm", "e-pulldown", "e-closepulldown"]) assert.equal(MOTIONS[id].pattern, "machine");
    for (const id of ["e-pulldown", "e-closepulldown"]) {
      const { equipment } = resolveMotion(MOTIONS[id]);
      assert.ok(equipment.some((p) => p.kind === "cable" && p.to === "hands"), `${id} has its cable`);
      assert.ok(!equipment.some((p) => p.kind === "lever"), `${id} has no lever arms`);
    }
    for (const id of ["e-adduct", "e-abduct"]) {
      const { equipment } = resolveMotion(MOTIONS[id]);
      assert.equal(MOTIONS[id].pattern, "machine");
      assert.ok(!equipment.some((p) => p.kind === "lever"), `${id} draws its arms as knee pads`);
      assert.equal(equipment.filter((p) => p.kind === "pad").length, 4, `${id} has knee pads and footrests`);
    }
  });

  it("draw a rigid lever whose roller rests on the pads", () => {
    const fit = fitDevice(DEVICES.legExtension);
    const part = deviceParts(fit).find((p) => p.kind === "lever");
    const built = buildPart(part);
    const roller = new THREE.Vector3();
    for (const angle of [14, 50, 94]) {
      const sk = solve(poseIn(fit, angle));
      built.update(sk, { load: 0 });
      built.object.updateMatrixWorld(true);
      const tip = built.object.children.at(-1);
      tip.getWorldPosition(roller);
      const at = [roller.x, roller.y, roller.z];
      assert.ok(Math.abs(Math.hypot(...offAxis(at, part.pivot)) - part.length) < 1e-6, "the arm keeps its length");
      for (const site of part.on) {
        const s = siteOf(sk, site);
        const c = [s.at[0] + s.normal[0] * 0.05, s.at[1] + s.normal[1] * 0.05, s.at[2] + s.normal[2] * 0.05];
        assert.ok(Math.hypot(c[1] - at[1], c[2] - at[2]) < 0.003, `at ${angle}° the roller is ${Math.hypot(c[1] - at[1], c[2] - at[2])} m off the ${site} pad`);
      }
    }
  });
});
