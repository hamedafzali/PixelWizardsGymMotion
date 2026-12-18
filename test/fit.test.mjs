import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { anthropometricPose, FITTED, fitSkeleton, measuresOf, MEASURED_AS } from "../dist/anatomy/index.js";
import { AUDIT_NOTICE, auditMotion, bodyOf, cycleLength, EXERCISE_IDS, landmarkPositions, MOTIONS, resolveMotion, sample, solve } from "../dist/index.js";
import { ANSUR2 } from "../dist/anatomy/reference/populations/ansur2.js";

// The skeleton fitted to landmark targets (DESIGN.md §5.3, §8.2): a body asked
// for by sex and stature gets the segment lengths whose landmarks meet the
// population's measures for it, and plays every exercise like any other body.

const SPECS = [
  { sex: "male", stature: 1.78 },
  { sex: "female", stature: 1.63 },
  { sex: "male", stature: 1.62 },
  { sex: "female", stature: 1.8 },
];
const FITS = SPECS.map((spec) => [`${spec.sex} ${spec.stature} m`, spec, fitSkeleton(spec)]);

describe("skeleton fitted to a population", () => {
  it("meets every fitted measure within half a standard deviation, a few millimetres overall", () => {
    for (const [label, , f] of FITS) {
      for (const m of FITTED) assert.ok(Math.abs(f.z[m]) < 0.5, `${label} ${m} ${f.z[m].toFixed(2)} SD`);
      assert.ok(f.rms < 0.003, `${label} rms ${(f.rms * 1000).toFixed(2)} mm`);
      assert.ok(Math.abs(f.measured.stature - f.target.stature) < 0.002, `${label} stature ${f.measured.stature}`);
    }
  });

  it("puts the wrist where the population has it without being asked: the arms are no longer short", () => {
    // Wrist height isn't fitted; it follows from the fitted arm lengths and shoulder height.
    for (const [label, , f] of FITS) assert.ok(Math.abs(f.z.wristheight) < 0.5, `${label} wrist height ${f.z.wristheight.toFixed(2)} SD`);
    const ref = bodyOf({}), fit = FITS[0][2].body;
    assert.ok(fit.upperArm + fit.forearm > ref.upperArm + ref.forearm + 0.04, `arm ${(fit.upperArm + fit.forearm).toFixed(3)} vs ${(ref.upperArm + ref.forearm).toFixed(3)}`);
  });

  it("measures the arms where the anthropometrist does, in the standing pose", () => {
    const [, spec, f] = FITS[0];
    const l = landmarkPositions(solve(anthropometricPose(f.body), f.body), f.body, { sex: spec.sex });
    // Radiale hangs an upper-arm length below the acromion; the styloid a forearm length below that.
    const drop = l.acromionL[1] - l.radialeL[1];
    assert.ok(drop > 0.95 * f.target.acromionradialelength && drop <= f.target.acromionradialelength + 0.002, `acromion→radiale drop ${drop.toFixed(3)}`);
    assert.ok(l.radialStyloidL[1] < l.radialeL[1] - 0.9 * f.target.radialestylionlength);
  });

  it("reports the measures it doesn't fit, and none is far off", () => {
    // These residuals are the skeleton's shape, not its sizing (findings F6–F8: patella high, C7 low, head size).
    for (const [label, , f] of FITS)
      for (const m of Object.keys(MEASURED_AS)) assert.ok(Number.isFinite(f.z[m]) && Math.abs(f.z[m]) < 4.5, `${label} ${m} ${f.z[m]}`);
  });

  it("follows the population's proportions, not a global scale", () => {
    const short = fitSkeleton({ sex: "male", stature: 1.65 }).body, tall = fitSkeleton({ sex: "male", stature: 1.9 }).body;
    for (const k of ["upperArm", "forearm", "thigh", "shin", "torso"]) assert.ok(tall[k] > short[k], k);
    // Shoulders broaden less than the legs lengthen.
    assert.ok(tall.shoulderHalf / short.shoulderHalf < tall.thigh / short.thigh);
    const m = fitSkeleton({ sex: "male", stature: 1.7 }).body, w = fitSkeleton({ sex: "female", stature: 1.7 }).body;
    assert.ok(w.shoulderHalf < m.shoulderHalf - 0.005, `shoulders ${w.shoulderHalf} vs ${m.shoulderHalf}`);
  });

  it("honours a departure from the typical, and the measures that go with it follow", () => {
    const base = fitSkeleton({ sex: "male", stature: 1.78 });
    const broad = fitSkeleton({ sex: "male", stature: 1.78, z: { biacromialbreadth: 2 } });
    const sd = ANSUR2.conditional("male", { stature: 1.78 }).sd.biacromialbreadth;
    const gained = broad.measured.biacromialbreadth - base.measured.biacromialbreadth;
    assert.ok(Math.abs(gained - 2 * sd) < 0.3 * sd, `broadened by ${(gained / sd).toFixed(2)} SD`);
    assert.ok(Math.abs(broad.measured.stature - 1.78) < 0.002);
  });

  it("is deterministic and leaves the reference figure as authored", () => {
    assert.deepEqual(fitSkeleton(SPECS[1]).body, FITS[1][2].body);
    const ref = bodyOf({});
    // The approved F1/F2 lengths (elbow on the ISB centre); the arm's total is unchanged.
    assert.equal(ref.upperArm, 0.274);
    assert.equal(ref.forearm, 0.316);
    assert.ok(Math.abs(ref.upperArm + ref.forearm - 0.59) < 1e-12);
    assert.deepEqual(measuresOf(ref), measuresOf(bodyOf({})));
  });
});

describe("fitted bodies in motion", () => {
  it("resolves and solves every exercise on every fitted body", () => {
    for (const [label, , { body }] of FITS)
      for (const id of EXERCISE_IDS) {
        const { motion } = resolveMotion(MOTIONS[id], body);
        for (const u of [0, 0.3, 0.6]) {
          const sk = solve(sample(motion, u * cycleLength(motion)).pose, body);
          for (const p of [sk.pelvis, ...sk.elbow, ...sk.hand, ...sk.knee, ...sk.ankle]) assert.ok(p.every(Number.isFinite), `${label} ${id} ${u}`);
        }
      }
  });

  // Known and recorded (Phase 2 findings), each capped so it can't grow unseen:
  // F10: a hand resting on the hip follows the shoulder's breadth, not the hip's, so narrow-shouldered bodies press it in;
  // F11: the bench dip already overextends the shoulder 28° on the reference body; a fitted forearm adds under 2°.
  const KNOWN = { "e-sideplank collide": 0.015, "e-benchdip joints": 31 };

  it("plays every exercise on fitted bodies as well as on the reference one", () => {
    const worse = [];
    for (const id of EXERCISE_IDS) {
      const ref = resolveMotion(MOTIONS[id]);
      const r0 = auditMotion(ref.motion, ref.equipment, { rate: 60 });
      for (const [label, , { body }] of FITS) {
        const { motion, equipment } = resolveMotion(MOTIONS[id], body);
        const r = auditMotion(motion, equipment, { rate: 60, body });
        for (const k of ["reach", "joints", "floor", "collide"])
          if (r[k] > (KNOWN[`${id} ${k}`] ?? Math.max(r0[k], AUDIT_NOTICE[k]) + AUDIT_NOTICE[k] / 2)) worse.push(`${id} ${label} ${k} ${+r0[k].toFixed(3)} → ${+r[k].toFixed(3)}`);
      }
    }
    assert.deepEqual(worse, []);
  });
});

describe("knee landmarks against the population (F6)", () => {
  // ANSUR II means in the repo data (ansur2.data.ts, mm): mid-patella height minus tibiale height is
  // 488.4 - 468.2 = 20.2 mm for men (n=4082) and 449.0 - 437.8 = 11.2 mm for women (n=1986).
  // The fitted skeleton's patella-to-joint-line distance must lie within 10 mm of that (the
  // measure SDs are 26-28 mm); before the fix it was 60-66 mm.
  for (const [sex, stature, implied] of [["male", 1.78, 20.2], ["female", 1.63, 11.2]]) {
    it(`${sex}: mid-patella sits above tibiale by what ANSUR implies`, () => {
      const m = fitSkeleton({ sex, stature }).measured;
      const gap = (m.kneeheightmidpatella - m.tibialheight) * 1000;
      assert.ok(Math.abs(gap - implied) < 10, `${sex} gap ${gap.toFixed(1)} mm, implied ${implied} mm`);
    });
  }
});
