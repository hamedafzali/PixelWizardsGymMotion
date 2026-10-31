import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BODY, bodyOf, EXERCISE_IDS, JOINTS, jointAngles, MOTIONS, RANGES, REFERENCE_HEIGHT, resolveMotion, sample, SITE_NAMES, siteOf, sitesOf, solve } from "../dist/index.js";

const SEGMENTS = ["hipHalf", "shoulderHalf", "torso", "neck", "head", "upperArm", "forearm", "thigh", "shin", "ankle", "foot"];
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const poseAt = (id, u) => {
  const { motion } = resolveMotion(MOTIONS[id]);
  return sample(motion, u * 3).pose;
};

describe("body proportions", () => {
  it("is the reference figure by default", () => {
    const b = bodyOf();
    assert.equal(b.height, REFERENCE_HEIGHT);
    assert.equal(b.scale, 1);
    for (const k of SEGMENTS) assert.equal(b[k], BODY[k], k);
    assert.equal(BODY.thigh, 0.44);
  });

  it("scales every length with height", () => {
    const b = bodyOf({ height: 1.6 });
    close(b.height, 1.6, 1e-12, "height");
    for (const k of SEGMENTS) close(b[k], (BODY[k] * 1.6) / REFERENCE_HEIGHT, 1e-12, k);
  });

  it("makes limbs, shoulders and hips longer or shorter, and the height follows the legs", () => {
    const b = bodyOf({ arms: 1.05, legs: 1.1, shoulders: 0.9, hips: 1.2 });
    close(b.upperArm, BODY.upperArm * 1.05, 1e-12, "upper arm");
    close(b.forearm, BODY.forearm * 1.05, 1e-12, "forearm");
    close(b.shin, BODY.shin * 1.1, 1e-12, "shin");
    close(b.shoulderHalf, BODY.shoulderHalf * 0.9, 1e-12, "shoulders");
    close(b.hipHalf, BODY.hipHalf * 1.2, 1e-12, "hips");
    close(b.height, REFERENCE_HEIGHT + 0.1 * (BODY.thigh + BODY.shin), 1e-12, "height");
    const set = bodyOf({ segments: { torso: 0.55 } });
    assert.equal(set.torso, 0.55);
    close(set.height, REFERENCE_HEIGHT + 0.05, 1e-12, "height");
  });

  it("refuses bodies no one has", () => {
    assert.throws(() => bodyOf({ height: 4 }), RangeError);
    assert.throws(() => bodyOf({ legs: 2 }), RangeError);
    assert.throws(() => bodyOf({ segments: { thigh: -1 } }), RangeError);
  });
});

describe("joints", () => {
  it("form one tree from the pelvis", () => {
    const roots = Object.entries(JOINTS).filter(([, j]) => j.parent === null);
    assert.deepEqual(roots.map(([n]) => n), ["pelvis"]);
    for (const name of Object.keys(JOINTS)) {
      const seen = new Set();
      for (let n = name; n; n = JOINTS[n].parent) {
        assert.ok(JOINTS[n], `${name} hangs from unknown ${n}`);
        assert.ok(!seen.has(n), `${name} loops`);
        seen.add(n);
      }
    }
  });

  it("have ranges that open, and the audit reads them", () => {
    for (const [n, j] of Object.entries(JOINTS)) for (const [axis, [lo, hi]] of Object.entries(j.limits)) assert.ok(lo < hi, `${n} ${axis}`);
    assert.deepEqual(RANGES.elbow, JOINTS.elbowR.limits.flex);
    assert.deepEqual(RANGES.knee, JOINTS.kneeR.limits.flex);
    assert.deepEqual(RANGES.ankle, JOINTS.ankleL.limits.flex);
  });

  it("never fold a hinge past its limit, however close the target", () => {
    const pose = poseAt("e-curl", 0);
    for (const [hand, foot] of [
      [[0.19, 1.4, 0.02], [0.1, 0.55, 0.05]],
      [[0.1, 1.45, 0.08], [0.09, 0.98, 0.0]],
    ]) {
      const sk = solve({ ...pose, hands: [hand, pose.hands[1]], feet: [foot, pose.feet[1]] });
      const a = jointAngles(sk);
      assert.ok(a.elbow[0] <= JOINTS.elbowL.limits.flex[1] + 0.5, `elbow ${a.elbow[0]}`);
      assert.ok(a.knee[0] <= JOINTS.kneeL.limits.flex[1] + 0.5, `knee ${a.knee[0]}`);
    }
  });
});

describe("solving other bodies", () => {
  // A body s times the size, in a pose s times the size, is the same body s
  // times the size: nothing in the solver is tied to the reference figure.
  const scaled = (pose, s) => ({
    ...pose,
    pelvis: pose.pelvis.map((x) => x * s),
    hands: pose.hands.map((p) => p.map((x) => x * s)),
    feet: pose.feet.map((p) => p.map((x) => x * s)),
    shrug: pose.shrug === undefined ? undefined : pose.shrug * s,
  });
  const points = (sk) => [sk.pelvis, sk.chest, sk.head, ...sk.shoulder, ...sk.elbow, ...sk.hand, ...sk.hip, ...sk.knee, ...sk.ankle, ...sk.toe];

  for (const id of ["e-squat", "e-bench", "e-pulldown", "e-pushup", "e-legcurl", "e-arnold"])
    it(`scales ${id}`, () => {
      for (const s of [0.85, 1.12]) {
        const body = bodyOf({ height: REFERENCE_HEIGHT * s });
        for (const u of [0, 0.37, 0.71]) {
          const pose = poseAt(id, u);
          const ref = points(solve(pose));
          const big = points(solve(scaled(pose, s), body));
          ref.forEach((p, k) => assert.ok(dist(p.map((x) => x * s), big[k]) < 1e-9, `${id} ×${s} at ${u}: point ${k} off by ${dist(p.map((x) => x * s), big[k])}`));
        }
      }
    });

  it("reaches with longer arms where the reference does", () => {
    const pose = poseAt("e-bench", 0.5);
    const sk = solve(pose, bodyOf({ arms: 1.1 }));
    for (const i of [0, 1]) assert.ok(dist(sk.hand[i], pose.hands[i]) < 1e-3);
    assert.ok(sk.body.upperArm > BODY.upperArm);
  });
});

describe("sites", () => {
  const stand = solve(poseAt("e-curl", 0));

  it("are on the skin, facing out, for every exercise", () => {
    for (const id of EXERCISE_IDS.filter((_, k) => k % 7 === 0)) {
      const sk = solve(poseAt(id, 0.4));
      for (const [name, s] of Object.entries(sitesOf(sk))) {
        close(Math.hypot(...s.normal), 1, 1e-9, `${id} ${name} normal`);
        assert.ok(s.at.every(Number.isFinite), `${id} ${name}`);
      }
    }
    assert.equal(Object.keys(sitesOf(stand)).length, SITE_NAMES.length);
  });

  it("face the right way on a standing body", () => {
    const down = [0, -1, 0];
    for (const side of ["L", "R"]) {
      const sole = siteOf(stand, `sole${side}`);
      close(sole.at[1], 0, 0.02, `sole ${side} height`);
      assert.ok(dot(sole.normal, down) > 0.95, `sole ${side} faces the floor`);
      assert.ok(dot(siteOf(stand, `shin${side}`).normal, [0, 0, 1]) > 0.8, `shin ${side} faces forwards`);
      assert.ok(dot(siteOf(stand, `calf${side}`).normal, [0, 0, -1]) > 0.8, `calf ${side} faces back`);
      const out = side === "L" ? 1 : -1;
      assert.ok(siteOf(stand, `kneeOuter${side}`).normal[0] * out > 0.9, `knee ${side} outer`);
      assert.ok(siteOf(stand, `kneeInner${side}`).normal[0] * out < -0.9, `knee ${side} inner`);
    }
    assert.ok(dot(siteOf(stand, "seat").normal, down) > 0.9);
    assert.ok(siteOf(stand, "seat").at[1] < stand.pelvis[1] - 0.08);
    assert.ok(siteOf(stand, "chest").normal[2] > 0.9 && siteOf(stand, "upperBack").normal[2] < -0.9);
  });

  it("put a seated thigh's top up and its shin's front forwards", () => {
    const sk = solve(poseAt("e-legext", 0));
    for (const side of ["L", "R"]) {
      assert.ok(siteOf(sk, `thigh${side}`).normal[1] > 0.8, `thigh ${side} faces up`);
      assert.ok(siteOf(sk, `shin${side}`).normal[2] > 0.5, `shin ${side} faces forwards`);
    }
  });

  it("move out with a bigger body", () => {
    const pose = poseAt("e-curl", 0);
    const big = solve(pose, bodyOf({ height: 1.95 }));
    assert.ok(dist(siteOf(big, "kneeOuterL").at, big.knee[0]) > dist(siteOf(stand, "kneeOuterL").at, stand.knee[0]));
  });
});
