// Phase 3 (experimental, tenth pass, GATE.md §0.69): settling a sheet must not fold it. The ninth pass's packing
// folded serratus anterior at its scapular end where the raw sheet was clean: settle's repin recomputed every
// normal by finite differences, overriding the sheet builder's end-row rule (each end row takes the next station's
// normal) and turning the end rows' normals by 42–73°. A sheet field now carries that rule (endNormals "inner") and
// settling keeps it. Raw is the control: settled serratus may not have more crossings, crossed or inverted
// sections than raw, on each of the four bodies.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { fitSkeleton, layerOf, meshOf, MUSCLE_LIST, Obstacles } from "../dist/anatomy/index.js";
import { fieldsOf } from "../dist/anatomy/muscle/fascicles.js";
import { foldsOf } from "../dist/anatomy/validate/folds.js";

const BODIES = {
  ref: () => bodyOf({}),
  male: () => fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
};
const rec = MUSCLE_LIST.find((r) => r.id === "serratus-anterior");

describe("sheet builder: settling keeps the sheet's own end-row normals (tenth pass)", () => {
  for (const [name, make] of Object.entries(BODIES)) {
    it(`serratus anterior on ${name}: settled is no more folded than raw`, () => {
      const body = make(), sk = solve(bindPose(body), body), skel = layerOf("skeleton", sk), raws = [];
      const settled = fieldsOf(rec, sk, 0, new Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
      assert.equal(settled.length, 3);
      for (const f of settled) {
        const raw = raws.find((r) => r.belly === f.belly);
        assert.equal(f.endNormals, "inner", f.belly);
        const a = foldsOf(meshOf(raw, false)), b = foldsOf(meshOf(f, false));
        assert.ok(b.selfIntersections <= a.selfIntersections, `${f.belly}: ${a.selfIntersections} crossings raw, ${b.selfIntersections} settled`);
        assert.ok(b.crossedSections.length <= a.crossedSections.length, `${f.belly}: crossed sections ${a.crossedSections.length} → ${b.crossedSections.length}`);
        assert.ok(b.invertedSections.length <= a.invertedSections.length, `${f.belly}: inverted sections ${a.invertedSections.length} → ${b.invertedSections.length}`);
        // The rule holds after settling: each end row's normal is the next station's.
        const n1 = f.ns + 1;
        for (let j = 0; j < f.nu; j++)
          for (const [e, i] of [[0, 1], [f.ns, f.ns - 1]])
            for (let c = 0; c < 3; c++) assert.equal(f.normal[(j * n1 + e) * 3 + c], f.normal[(j * n1 + i) * 3 + c], `${f.belly} path ${j} end ${e}`);
      }
    });
  }
});
