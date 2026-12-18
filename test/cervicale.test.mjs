import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fitSkeleton } from "../dist/anatomy/index.js";

// F7: cervicale (the C7 spinous tip) sat about 3.5 cm low on fitted bodies
// (z -3.09 male, -2.18 female, -2.96 varied). ANSUR II gives cervicale minus
// suprasternale height 78.7 mm (men) and 66.0 mm (women); the fitted z-score
// of cervicaleheight must stay within one SD.
describe("cervicale height on fitted bodies", () => {
  const bodies = {
    male: { sex: "male", stature: 1.756 },
    female: { sex: "female", stature: 1.63 },
    varied: { sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } },
  };
  for (const [name, spec] of Object.entries(bodies)) {
    it(`${name}: cervicaleheight z within +-1`, () => {
      const z = fitSkeleton(spec).z.cervicaleheight;
      assert.ok(Math.abs(z) <= 1, `z = ${z.toFixed(2)}`);
    });
  }
});
