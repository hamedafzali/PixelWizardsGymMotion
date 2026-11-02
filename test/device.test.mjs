import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { auditMotion, AUDIT_NOTICE, bodyOf, DEVICES, deviceMotion, deviceParts, fitDevice, jointAngles, JOINTS, MOTIONS, poseIn, resolveMotion, siteOf, solve } from "../dist/index.js";
import { buildPart } from "../dist/three/index.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dist = (a, b) => Math.hypot(...sub(a, b));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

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
for (const name of ["chestPress", "shoulderPress", "inclinePress"]) {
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

/** Every surface but the riding ones within `tol` of its site, and the hands on their handles, at each key; then a clean audit. */
function heldThrough(m, body, label, tol = 0.002) {
  const sks = m.keys.map((pose) => {
    const sk = solve(pose, body);
    for (const s of m.fit.surfaces.filter((s) => !s.ride)) {
      const gap = dot(sub(siteOf(sk, s.site).at, s.at), s.normal);
      assert.ok(Math.abs(gap) < tol, `${label}: ${s.site} ${gap} m from its surface`);
    }
    for (const i of [0, 1]) assert.ok(dist(sk.hand[i], pose.hands[i]) < 0.008, `${label}: a hand is ${dist(sk.hand[i], pose.hands[i])} m off the handle`);
    return sk;
  });
  const audit = auditMotion(m, deviceParts(m.fit), { body });
  for (const k of ["reach", "joints", "balance", "slip", "floor", "collide", "jolt"]) assert.ok(audit[k] < AUDIT_NOTICE[k], `${label}: ${k} ${audit[k]}`);
  return sks;
}

// The rows: the handle drawn from straight arms to the stomach. On the cable
// row the torso comes up from leaning forward; on the machine the chest stays
// on its pad.
for (const name of ["cableRow", "machineRow"]) {
  const device = DEVICES[name];
  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`rows the handle from straight arms to a ${label} body's stomach`, () => {
        const m = deviceMotion(device, body);
        const elbows = heldThrough(m, body, label).map((sk) => jointAngles(sk).elbow[0]);
        assert.ok(elbows[0] < 25 && elbows.at(-1) > 110, `${label}: elbow ${elbows[0]} → ${elbows.at(-1)}`);
        if (name === "cableRow") assert.ok(m.keys[0].torso[0] - m.keys.at(-1).torso[0] > 15, `${label}: the torso comes up as it rows`);
      });
  });
}

describe("Leg press fitted to a body", () => {
  const device = DEVICES.legPress;
  for (const [label, body] of BODIES)
    it(`presses the footplate up its sled from bent knees for a ${label} body`, () => {
      const m = deviceMotion(device, body);
      const sks = heldThrough(m, body, label);
      const knees = sks.map((sk) => jointAngles(sk).knee[0]);
      assert.ok(knees[0] > 70 && knees.at(-1) < 55 && knees[0] - knees.at(-1) > 35, `${label}: knee ${knees[0]} → ${knees.at(-1)}`);
      // The feet ride the footplate: they move straight up the sled.
      for (const site of ["soleL", "soleR"]) {
        const moved = sub(siteOf(sks.at(-1), site).at, siteOf(sks[0], site).at);
        const along = dot(moved, device.lever.track);
        assert.ok(along > 0.1 && dist(moved, device.lever.track.map((v) => v * along)) < 0.005, `${label}: the ${site} leaves the plate`);
      }
    });

  it("draws the seat and the sled", () => {
    const kinds = deviceParts(fitDevice(device)).map((p) => p.kind);
    assert.deepEqual(kinds.sort(), ["seat", "sled"]);
  });
});

// The cable stations: standing at a tower, the feet planted on the floor, the
// body balanced over them and the knees soft.
const STATIONS = {
  pushdown: { from: [80, 180], to: [0, 25], hands: "end by the thighs", below: true },
  cableCurl: { from: [0, 30], to: [110, 180], hands: "come up to the shoulders", below: true },
  straightArmPulldown: { from: [0, 20], to: [0, 20], hands: "sweep from shoulder height to the thighs", below: true },
  facePull: { from: [0, 30], to: [130, 180], hands: "come in to the face", below: false },
};
for (const [name, want] of Object.entries(STATIONS)) {
  const device = DEVICES[name];
  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`stands a ${label} body at the tower, its hands ${want.hands}`, () => {
        const m = deviceMotion(device, body);
        const sks = heldThrough(m, body, label, 0.004);
        const elbows = sks.map((sk) => jointAngles(sk).elbow[0]);
        assert.ok(elbows[0] >= want.from[0] && elbows[0] <= want.from[1], `${label}: the elbow starts at ${elbows[0]}`);
        assert.ok(elbows.at(-1) >= want.to[0] && elbows.at(-1) <= want.to[1], `${label}: the elbow ends at ${elbows.at(-1)}`);
        for (const sk of sks) assert.ok(jointAngles(sk).knee[0] < 20, `${label}: knees bent ${jointAngles(sk).knee[0]}°`);
        const above = sks.at(-1).hand[0][1] - sks.at(-1).shoulder[0][1];
        assert.ok(want.below ? above < 0 : above > 0.1, `${label}: the hands end ${above} m above the shoulders`);
      });
  });
}

// The arm-pad machines: seated, the upper arms on a sloping pad, the elbows on
// the lever's axis.
const ARM_PADS = { preacherCurl: [[0, 25], [115, 140]], machineCurl: [[15, 35], [110, 130]], tricepsMachine: [[105, 130], [10, 35]] };
for (const [name, [from, to]] of Object.entries(ARM_PADS)) {
  const device = DEVICES[name];
  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`works a ${label} body's elbows with the upper arms on the pad`, () => {
        const m = deviceMotion(device, body);
        const sks = heldThrough(m, body, label);
        const elbows = sks.map((sk) => jointAngles(sk).elbow[0]);
        assert.ok(elbows[0] >= from[0] && elbows[0] <= from[1], `${label}: the elbow starts at ${elbows[0]}`);
        assert.ok(elbows.at(-1) >= to[0] && elbows.at(-1) <= to[1], `${label}: the elbow ends at ${elbows.at(-1)}`);
        // The elbows stay on the sideways axis (at the top of a curl the shoulder
        // blade's glide lifts them a little), and the trunk barely moves.
        for (const sk of sks) assert.ok(Math.hypot(...offAxis(sk.elbow[0], sks[0].elbow[0])) < 0.025, `${label}: the elbow leaves the axis`);
        assert.ok(Math.abs(m.keys.at(-1).torso[0] - m.keys[0].torso[0]) < 6, `${label}: the trunk rocks`);
      });
  });
}

// The flies: the hands swept about upright axes over the shoulders, the back
// (pec deck) or the chest (reverse fly) on its pad, the elbows softly bent.
const FLIES = { pecDeck: [55, 80], reverseFly: [65, 90] };
for (const [name, [lo, hi]] of Object.entries(FLIES)) {
  const device = DEVICES[name];
  describe(`${device.name} fitted to a body`, () => {
    for (const [label, body] of BODIES)
      it(`sweeps a ${label} body's hands about its shoulders`, () => {
        const m = deviceMotion(device, body);
        const sks = heldThrough(m, body, label);
        for (const sk of sks) {
          const e = jointAngles(sk).elbow[0];
          assert.ok(e > 10 && e < 50, `${label}: the elbow bends ${e}°`);
        }
        // Seen from above, the hand's turn about the shoulder.
        const flat = (sk) => { const v = sub(sk.hand[0], sk.shoulder[0]); return Math.atan2(v[0], v[2]); };
        const swept = (Math.abs(flat(sks.at(-1)) - flat(sks[0])) * 180) / Math.PI;
        assert.ok(swept > lo && swept < hi, `${label}: the hands sweep ${swept}°`);
      });
  });
}

describe(`${DEVICES.dipMachine.name} fitted to a body`, () => {
  for (const [label, body] of BODIES)
    it(`straightens a ${label} body's arms by its hips`, () => {
      const m = deviceMotion(DEVICES.dipMachine, body);
      const sks = heldThrough(m, body, label);
      const start = jointAngles(sks[0]).elbow[0];
      const end = jointAngles(sks.at(-1)).elbow[0];
      assert.ok(start > 105 && start < 135, `${label}: starts with the elbow at ${start}°`);
      assert.ok(end < 45, `${label}: ends with the elbow at ${end}°`);
      // The hands end below the shoulders and beside the hips, not in front of them.
      const hand = sks.at(-1).hand[0];
      assert.ok(hand[1] < sks.at(-1).pelvis[1] + 0.15, `${label}: the hand ends ${hand[1]} high`);
      assert.ok(Math.abs(hand[2] - sks.at(-1).pelvis[2]) < 0.2, `${label}: the hand ends ${hand[2]} forwards`);
    });
});

describe(`${DEVICES.hackSquat.name} fitted to a body`, () => {
  for (const [label, body] of BODIES)
    it(`carries a ${label} body's back down to bent knees, the feet planted`, () => {
      const m = deviceMotion(DEVICES.hackSquat, body);
      const sks = heldThrough(m, body, label);
      const knee = (sk) => jointAngles(sk).knee[0];
      assert.ok(knee(sks[0]) > 15 && knee(sks[0]) < 40, `${label}: starts with the knee at ${knee(sks[0])}°`);
      assert.ok(knee(sks.at(-1)) > 90 && knee(sks.at(-1)) < 125, `${label}: ends with the knee at ${knee(sks.at(-1))}°`);
      // The back lies flat on the carriage: the trunk keeps its lean.
      for (const p of m.keys) assert.ok(Math.abs(p.torso[0] + 25) < 3, `${label}: the trunk leans ${p.torso[0]}°`);
      // The hips come down towards the feet, as the rails lean back.
      assert.ok(sks.at(-1).pelvis[2] > sks[0].pelvis[2] + 0.1, `${label}: the hips move ${sks.at(-1).pelvis[2] - sks[0].pelvis[2]} forwards`);
    });
});

describe(`${DEVICES.tbarRow.name} fitted to a body`, () => {
  for (const [label, body] of BODIES)
    it(`rows with a ${label} body's arms, its hips still`, () => {
      const m = deviceMotion(DEVICES.tbarRow, body);
      const sks = heldThrough(m, body, label);
      const elbow = (sk) => jointAngles(sk).elbow[0];
      assert.ok(elbow(sks[0]) < 30, `${label}: starts with the elbow at ${elbow(sks[0])}°`);
      assert.ok(elbow(sks.at(-1)) > 80 && elbow(sks.at(-1)) < 120, `${label}: ends with the elbow at ${elbow(sks.at(-1))}°`);
      assert.ok(dist(sks.at(-1).pelvis, sks[0].pelvis) < 0.02, `${label}: the hips move ${dist(sks.at(-1).pelvis, sks[0].pelvis)} m`);
      // Bent forward, coming up a little as it pulls.
      const lean = m.keys.map((p) => p.torso[0]);
      assert.ok(lean[0] > 40 && lean.at(-1) < lean[0] - 3, `${label}: the trunk leans ${lean[0]}° → ${lean.at(-1)}°`);
    });
});

describe(`${DEVICES.absMachine.name} fitted to a body`, () => {
  for (const [label, body] of BODIES)
    it(`folds a ${label} body's trunk onto the pad, its hips still`, () => {
      const m = deviceMotion(DEVICES.absMachine, body);
      const sks = heldThrough(m, body, label);
      const lean = m.keys.map((p) => p.torso[0]);
      assert.ok(lean[0] < 0 && lean.at(-1) > 20, `${label}: the trunk leans ${lean[0]}° → ${lean.at(-1)}°`);
      assert.ok(m.keys.at(-1).spine > 25, `${label}: the back curls ${m.keys.at(-1).spine}°`);
      assert.ok(dist(sks.at(-1).pelvis, sks[0].pelvis) < 0.02, `${label}: the hips move ${dist(sks.at(-1).pelvis, sks[0].pelvis)} m`);
      const drop = siteOf(sks[0], "chest").at[1] - siteOf(sks.at(-1), "chest").at[1];
      assert.ok(drop > 0.07 * body.scale, `${label}: the chest comes down ${drop} m`);
    });
});

describe(`${DEVICES.assistDip.name} fitted to a body`, () => {
  for (const [label, body] of BODIES)
    it(`lowers a ${label} body on the knee pad from straight arms`, () => {
      const m = deviceMotion(DEVICES.assistDip, body);
      const sks = heldThrough(m, body, label);
      const elbow = (sk) => jointAngles(sk).elbow[0];
      assert.ok(elbow(sks[0]) < 35, `${label}: starts with the elbow at ${elbow(sks[0])}°`);
      assert.ok(elbow(sks.at(-1)) > 90 && elbow(sks.at(-1)) < 125, `${label}: ends with the elbow at ${elbow(sks.at(-1))}°`);
      // The pad carries the body down whole: the knees keep their bend.
      const knees = sks.map((sk) => jointAngles(sk).knee[0]);
      assert.ok(Math.max(...knees) - Math.min(...knees) < 5, `${label}: the knees bend ${Math.min(...knees)}°–${Math.max(...knees)}°`);
      const drop = sks[0].shoulder[0][1] - sks.at(-1).shoulder[0][1];
      assert.ok(drop > 0.15, `${label}: the shoulders come down ${drop} m`);
    });
});

describe(`${DEVICES.rotary.name} fitted to a body`, () => {
  for (const [label, body] of BODIES)
    it(`turns a ${label} body's chest over still hips`, () => {
      const m = deviceMotion(DEVICES.rotary, body);
      const sks = heldThrough(m, body, label);
      const yaw = (f) => (Math.atan2(f.fwd[0], f.fwd[2]) * 180) / Math.PI;
      assert.ok(yaw(sks.at(-1).frame) > 35, `${label}: the chest turns ${yaw(sks.at(-1).frame)}°`);
      // The spine turns, not the hips: they face ahead and the knees keep still.
      for (const sk of sks) assert.ok(Math.abs(yaw(sk.pelvisFrame)) < 3, `${label}: the hips turn ${yaw(sk.pelvisFrame)}°`);
      const knees = sks.map((sk) => sk.knee[0]);
      const moved = Math.max(...knees.map((k) => Math.hypot(k[0] - knees[0][0], k[1] - knees[0][1], k[2] - knees[0][2])));
      assert.ok(moved < 0.01, `${label}: the knee moves ${moved} m`);
    });
});

describe("calf machines fitted to a body", () => {
  for (const [label, body] of BODIES)
    for (const name of ["calfRaise", "seatedCalf"])
      it(`raise a ${label} body's heels on the edge (${DEVICES[name].name})`, () => {
        const m = deviceMotion(DEVICES[name], body);
        const sks = heldThrough(m, body, label);
        const ankle = sks.map((sk) => jointAngles(sk).ankle[0]);
        assert.ok(ankle[0] > 5 && ankle.at(-1) < -25, `${label}: the ankle turns ${ankle[0]}° → ${ankle.at(-1)}°`);
        const heel = sks.map((sk) => siteOf(sk, "soleL").at[1]);
        assert.ok(heel.at(-1) - heel[0] > 0.06, `${label}: the heel rises ${heel.at(-1) - heel[0]} m`);
        // The ankles do the work: the knees keep their bend.
        const knee = sks.map((sk) => jointAngles(sk).knee[0]);
        assert.ok(Math.max(...knee) - Math.min(...knee) < 4, `${label}: the knee goes ${Math.min(...knee)}–${Math.max(...knee)}°`);
        if (name === "calfRaise") assert.ok(knee.every((k) => k > 4 && k < 20), `${label}: standing knees ${knee}`);
        else assert.ok(knee.every((k) => k > 75 && k < 100), `${label}: seated knees ${knee}`);
      });
});

// The bench presses: the bar or dumbbells lowered from where the arms
// straighten over the shoulders to the chest, the back and feet still.
describe("bench presses fitted to a body", () => {
  for (const [label, body] of BODIES)
    for (const name of ["benchPress", "closeBench", "dumbbellBench", "inclineBench", "dumbbellIncline", "smithBench", "smithClose"])
      it(`lower to a ${label} body's chest from straight arms (${DEVICES[name].name})`, () => {
        const m = deviceMotion(DEVICES[name], body);
        assert.equal(m.rest, 1, "the rep starts at lockout and the press is the effort");
        const sks = heldThrough(m, body, label);
        const elbow = sks.map((sk) => jointAngles(sk).elbow[0]);
        assert.ok(elbow[0] < 25 && elbow.at(-1) > 115 && elbow.at(-1) < 142, `${label}: the elbow bends ${elbow[0]}° → ${elbow.at(-1)}°`);
        const chest = siteOf(sks.at(-1), "chest");
        const above = dot(sub(mix(sks.at(-1).hand[0], sks.at(-1).hand[1], 0.5), chest.at), chest.normal);
        assert.ok(Math.abs(above) < 0.05, `${label}: the hands end ${above} m off the chest`);
        const torso = m.keys.map((p) => p.torso[0]);
        assert.ok(Math.max(...torso) - Math.min(...torso) < 1.5, `${label}: the trunk moves ${torso}`);
      });
});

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
    const machines = ["e-chestpress", "e-shpressm", "e-inclinepressm", "e-pulldown", "e-closepulldown", "e-row", "e-cablerow", "e-legpress", "e-preacher", "e-curlm", "e-trim", "e-pecdeck", "e-reversefly", "e-dipm", "e-hacksquat", "e-tbarrow", "e-abs", "e-assistdip", "e-rotary", "e-calfraise", "e-seatcalf", "e-bench", "e-closebench", "e-dbbench", "e-inclinebench", "e-dbincline", "e-smithbench", "m-smithclose"];
    const cables = ["e-pulldown", "e-closepulldown", "e-cablerow", "e-pushdown", "e-cablecurl", "e-straightpd", "e-facepull"];
    for (const id of [...machines, ...cables]) assert.equal(MOTIONS[id].pattern, "machine");
    assert.deepEqual(MOTIONS["e-facepull"].camera, { yaw: 55, pitch: 18 });
    assert.deepEqual(MOTIONS["e-pecdeck"].camera, { yaw: 30, pitch: 40 });
    for (const id of cables) {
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
