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

for (const name of ["legExtension", "seatedLegCurl"]) {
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
    });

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

describe("devices", () => {
  it("pose a body at any lever angle", () => {
    const fit = fitDevice(DEVICES.legExtension);
    const a = jointAngles(solve(poseIn(fit, 30))).knee[0];
    const b = jointAngles(solve(poseIn(fit, 60))).knee[0];
    assert.ok(a - b > 25 && a - b < 35, `30° more lever straightens the knee ${a - b}°`);
  });

  it("drive the catalog's leg extension and seated leg curl", () => {
    for (const id of ["e-legext", "e-legcurl"]) {
      const { motion, equipment } = resolveMotion(MOTIONS[id]);
      assert.equal(MOTIONS[id].pattern, "machine");
      const lever = equipment.find((p) => p.kind === "lever");
      assert.ok(lever.on?.length === 2 && lever.length > 0.3, `${id} has a rigid lever on its pads`);
      assert.ok(equipment.some((p) => p.kind === "padStand"), `${id} has its back pad`);
      assert.equal(motion.keys.length, 7);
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
