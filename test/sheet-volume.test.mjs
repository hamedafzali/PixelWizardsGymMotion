// Phase 3 (experimental, eleventh pass, GATE.md §0.75): settling must not take a sheet's volume. In the tenth pass
// the sheet builder's warp floor thickened end-row nodes lying in bone (trapezius: one to 4 mm half thickness), the
// volume fit counted them, and settling's end flush then thinned them to 0.01 mm: the settled trapezius lost 2.7–3.3%
// of its volume on the four bodies. The builder now applies the same flush before its last volume fit.
// The 1% allowed for settling is authored (settling moves nodes out of bone by fractions of a millimetre); the target
// tolerance is the validators' own (VOLUME_TOLERANCE).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { fitSkeleton, layerOf, MUSCLE_LIST, Obstacles } from "../dist/anatomy/index.js";
import { cloneField, fieldsOf } from "../dist/anatomy/muscle/fascicles.js";
import { VOLUME_TOLERANCE } from "../dist/anatomy/validate/report.js";

const BODIES = {
  ref: () => bodyOf({}),
  male: () => fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
};
const rec = MUSCLE_LIST.find((r) => r.id === "trapezius");
const SETTLE_LOSS = 0.01;

describe("sheet builder: settling keeps the sheet's volume (eleventh pass)", () => {
  for (const [name, make] of Object.entries(BODIES)) {
    it(`trapezius on ${name}: settled within 1% of built and within tolerance of its target`, () => {
      const body = make(), sk = solve(bindPose(body), body), skel = layerOf("skeleton", sk), raws = [];
      const [f] = fieldsOf(rec, sk, 0, new Obstacles(skel.prims), { builder: "sheet", onRaw: (x) => raws.push(cloneField(x)) });
      const raw = raws[0];
      const lost = 1 - f.volume / raw.volume;
      assert.ok(lost <= SETTLE_LOSS, `settling took ${(lost * 100).toFixed(2)}% of the volume (built ${raw.volume.toExponential(4)}, settled ${f.volume.toExponential(4)})`);
      assert.ok(Math.abs(f.volume / f.target - 1) <= VOLUME_TOLERANCE, `settled volume ${(f.volume / f.target).toFixed(4)} of target`);
    });
  }
});
