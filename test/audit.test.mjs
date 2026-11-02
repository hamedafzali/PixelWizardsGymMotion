import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUDIT_KEYS, AUDIT_NOTICE, auditMotion, bodyOf, centreOfMass, EXERCISE_IDS, jointAngles, MOTIONS, peakTime, resolveMotion, retarget, sample, solve, supportOf } from "../dist/index.js";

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
  // Hands on a fixed bar or box and feet on the floor: a short body can't reach both until these are devices.
  const known = new Set(["e-invrow", "e-benchdip"]);

  it("plays every exercise on a short and a tall body as well as on the reference one", () => {
    const worse = [];
    for (const id of EXERCISE_IDS) {
      if (known.has(id)) continue;
      const ref = resolveMotion(MOTIONS[id]);
      const r0 = auditMotion(ref.motion, ref.equipment, { rate: 60 });
      for (const height of [1.55, 1.95]) {
        const body = bodyOf({ height });
        const { motion, equipment } = resolveMotion(MOTIONS[id], body);
        const r = auditMotion(motion, equipment, { rate: 60, body });
        for (const k of ["reach", "joints", "floor"]) if (r[k] > Math.max(r0[k], AUDIT_NOTICE[k]) + AUDIT_NOTICE[k] / 2) worse.push(`${id} ${height} ${k} ${+r0[k].toFixed(3)} → ${+r[k].toFixed(3)}`);
      }
    }
    assert.deepEqual(worse, []);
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
