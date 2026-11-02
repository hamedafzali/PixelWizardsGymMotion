import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUDIT_KEYS, AUDIT_NOTICE, auditMotion, bodyOf, centreOfMass, cycleLength, EXERCISE_IDS, jointAngles, MOTIONS, peakTime, resolveMotion, retarget, sample, solve, supportOf } from "../dist/index.js";

// The naturalness audit (src/audit.ts) against test/audit-baseline.json: no
// exercise may get noticeably less human than it was. When a change makes
// one better, record it with `npm run audit -- --write`.

const baseline = JSON.parse(readFileSync(new URL("./audit-baseline.json", import.meta.url), "utf8"));
const standing = solve(sample(resolveMotion(MOTIONS["e-curl"]).motion, 0).pose);

describe("body measures", () => {
  it("puts a standing body's centre of mass over its feet, near the hips", () => {
    const [x, y, z] = centreOfMass(standing);
    assert.ok(Math.abs(x) < 0.01 && Math.abs(z) < 0.06, `over the feet: ${x.toFixed(3)}, ${z.toFixed(3)}`);
    assert.ok(y > standing.pelvis[1] - 0.05 && y < standing.pelvis[1] + 0.12, `height ${y.toFixed(3)}`);
  });

  it("reads a standing body's joints as near neutral", () => {
    const a = jointAngles(standing);
    for (const i of [0, 1]) {
      assert.ok(a.elbow[i] < 20, `elbow ${a.elbow[i]}`);
      assert.ok(a.knee[i] < 35, `knee ${a.knee[i]}`);
      assert.ok(Math.abs(a.hipFlex[i]) < 25, `hip ${a.hipFlex[i]}`);
      assert.ok(Math.abs(a.shoulderFlex[i]) < 15, `shoulder ${a.shoulderFlex[i]}`);
    }
  });

  it("reads a squat's bottom as deep knee and hip flexion", () => {
    const { motion } = resolveMotion(MOTIONS["e-squat"]);
    const a = jointAngles(solve(sample(motion, peakTime(motion)).pose));
    assert.ok(a.knee[0] > 80 && a.hipFlex[0] > 70, `knee ${a.knee[0].toFixed(0)}, hip ${a.hipFlex[0].toFixed(0)}`);
  });
});

describe("naturalness audit", () => {
  it("has a baseline for every exercise", () => {
    const missing = EXERCISE_IDS.filter((id) => !baseline[id]);
    assert.deepEqual(missing, [], "run `npm run audit -- --write` to record them");
  });

  it("finds no exercise less human than its baseline", () => {
    const worse = [];
    for (const id of EXERCISE_IDS) {
      const b = baseline[id];
      if (!b) continue;
      const { motion, equipment } = resolveMotion(MOTIONS[id]);
      const r = auditMotion(motion, equipment);
      for (const k of AUDIT_KEYS) if (r[k] > b[k] + AUDIT_NOTICE[k] / 4) worse.push(`${id} ${k} ${b[k]} → ${+r[k].toFixed(4)}`);
    }
    assert.deepEqual(worse, []);
  });
});

describe("any body", () => {
  const bodies = [{ height: 1.55 }, { height: 1.95 }, { legs: 1.1 }, { legs: 0.9 }, { arms: 1.1 }, { arms: 0.95 }, { shoulders: 1.2, hips: 0.9 }];

  it("plays every exercise on short, tall and differently built bodies as well as on the reference one", () => {
    const worse = [];
    for (const id of EXERCISE_IDS) {
      const ref = resolveMotion(MOTIONS[id]);
      const r0 = auditMotion(ref.motion, ref.equipment, { rate: 60 });
      for (const spec of bodies) {
        const body = bodyOf(spec);
        const { motion, equipment } = resolveMotion(MOTIONS[id], body);
        const r = auditMotion(motion, equipment, { rate: 60, body });
        for (const k of ["reach", "joints", "floor", "collide"])
          if (r[k] > Math.max(r0[k], AUDIT_NOTICE[k]) + AUDIT_NOTICE[k] / 2) worse.push(`${id} ${JSON.stringify(spec)} ${k} ${+r0[k].toFixed(3)} → ${+r[k].toFixed(3)}`);
      }
    }
    assert.deepEqual(worse, []);
  });

  it("walks a carry over the floor, a planted foot staying where it was set down on any body", () => {
    for (const spec of [{}, { height: 1.55 }, { legs: 1.1 }]) {
      const body = bodyOf(spec);
      const { motion } = resolveMotion(MOTIONS["e-farmer"], body);
      const c = cycleLength(motion);
      assert.ok(motion.travel > 0.5 * body.scale, `${JSON.stringify(spec)} travels ${motion.travel}`);
      // The left foot is down for the first half of the cycle and more.
      const ground = [0.05, 0.2, 0.35, 0.5].map((u) => {
        const f = sample(motion, u * c);
        assert.ok(Math.abs(f.travelled - motion.travel * u) < 1e-9);
        return solve(f.pose, body).toe[0][2] + f.travelled;
      });
      assert.ok(Math.max(...ground) - Math.min(...ground) < AUDIT_NOTICE.slip / 2, `${JSON.stringify(spec)} ${ground.map((z) => z.toFixed(4))}`);
    }
  });

  it("keeps a foot on a box where it stands on any body", () => {
    for (const spec of [{ legs: 1.1 }, { legs: 0.9 }, { height: 1.9, legs: 1.06, arms: 0.95 }]) {
      const body = bodyOf(spec);
      const { motion } = resolveMotion(MOTIONS["e-stepup"], body);
      const feet = [0, 0.25, 0.5, 0.75].map((u) => sample(motion, u * cycleLength(motion)).pose.feet[0]);
      for (const f of feet) assert.ok(Math.hypot(...f.map((v, j) => v - feet[0][j])) < 1e-3, `${JSON.stringify(spec)} ${feet.map((f) => f.map((v) => v.toFixed(3)))}`);
    }
  });

  it("scales a motion about where the body bears its weight", () => {
    const short = bodyOf({ height: 1.55 });
    const hang = resolveMotion(MOTIONS["e-pullup"]);
    assert.deepEqual(supportOf(hang.motion, hang.equipment).map((v) => +v.toFixed(2)), [0, 2.25, 0.04], "the bar");
    const k = retarget(hang.motion, short, hang.equipment).keys[0];
    assert.ok(Math.abs(k.hands[0][1] - hang.motion.keys[0].hands[0][1]) < 1e-9, "hands stay on the bar");
    const curl = resolveMotion(MOTIONS["e-curl"]);
    assert.deepEqual(supportOf(curl.motion, curl.equipment), [0, 0, 0], "the floor");
    const f = retarget(curl.motion, short, curl.equipment).keys[0].feet[0];
    assert.ok(Math.abs(f[1] - short.ankle - (curl.motion.keys[0].feet[0][1] - bodyOf().ankle)) < 1e-9, "feet stay on the floor");
    assert.equal(retarget(curl.motion, bodyOf(), curl.equipment), curl.motion, "the reference body plays it as authored");
  });
});
