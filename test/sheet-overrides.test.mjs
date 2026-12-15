// Phase 3 (experimental, twelfth pass, GATE.md §0.83–§0.84): the trapezius and latissimus layout experiments are
// opt-in overrides, scoped by `only`; no other sheet's field may change when one is on, and with them off the fields
// are the baseline's.
// endNearest's candidate check: the latissimus insertion's end row stays on its line (in the baseline six end nodes
// come out ~21 mm away, behind the humerus, §0.84). The 5 mm bound is authored (the line is 33 mm; its points lie
// 0.3–2.7 mm in the humerus and leave by the nearest surface).
import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { layerOf, MUSCLE_LIST, Obstacles } from "../dist/anatomy/index.js";
import { fieldsOf } from "../dist/anatomy/muscle/fascicles.js";
import { sheetOverride } from "../dist/anatomy/muscle/sheet.js";

const body = bodyOf({}), sk = solve(bindPose(body), body), skel = layerOf("skeleton", sk), bones = new Obstacles(skel.prims);
const build = (id) => fieldsOf(MUSCLE_LIST.find((r) => r.id === id), sk, 0, bones, { builder: "sheet" })[0];
const same = (a, b) => ["mid", "normal", "half"].every((k) => a[k].length === b[k].length && a[k].every((v, i) => v === b[k][i]));
const reset = () => { for (const k of Object.keys(sheetOverride)) delete sheetOverride[k]; };

describe("sheet builder overrides stay scoped (twelfth pass)", () => {
  afterEach(reset);
  for (const id of ["trapezius", "pectoralis-major", "gluteus-maximus"]) {
    it(`${id}: unchanged by endNearest scoped to the latissimus`, () => {
      reset();
      const base = build(id);
      Object.assign(sheetOverride, { endNearest: true, only: ["latissimus-dorsi"] });
      assert.ok(same(base, build(id)));
    });
  }
  for (const id of ["latissimus-dorsi", "pectoralis-major"]) {
    it(`${id}: unchanged by the trapezius per-part candidate with blendTaper`, () => {
      reset();
      const base = build(id);
      Object.assign(sheetOverride, { perPart: true, blend: 3, blendTaper: true, only: ["trapezius"] });
      assert.ok(same(base, build(id)));
    });
  }
  it("trapezius: blendTaper without a blend changes nothing", () => {
    reset();
    Object.assign(sheetOverride, { perPart: true, blend: 0, only: ["trapezius"] }); // the trapezius topology carries blend 1
    const base = build("trapezius");
    Object.assign(sheetOverride, { blendTaper: true });
    assert.ok(same(base, build("trapezius")));
  });
  it("latissimus with endNearest: the insertion's end row stays within 5 mm of its line", () => {
    reset();
    Object.assign(sheetOverride, { endNearest: true, only: ["latissimus-dorsi"] });
    const f = build("latissimus-dorsi"), n1 = f.ns + 1, P = (j) => Array.from(f.mid.slice(3 * (j * n1 + f.ns), 3 * (j * n1 + f.ns) + 3));
    const a = P(0), b = P(f.nu - 1), ab = b.map((v, c) => v - a[c]), L2 = ab.reduce((x, v) => x + v * v, 0);
    let worst = 0;
    for (let j = 0; j < f.nu; j++) {
      const p = P(j), t = Math.max(0, Math.min(1, p.reduce((x, v, c) => x + (v - a[c]) * ab[c], 0) / L2));
      worst = Math.max(worst, Math.hypot(...p.map((v, c) => v - a[c] - t * ab[c])));
    }
    assert.ok(worst <= 0.005, `an insertion end node lies ${(worst * 1000).toFixed(1)} mm from the line`);
  });
});
