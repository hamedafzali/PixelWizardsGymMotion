// Phase 3 (experimental, eleventh pass, GATE.md §0.76): the trapezius per-part candidate's ascending fibres converge
// on the tubercle at the medial end of the scapular spine (Gray's Anatomy, 1918, p. 432: the lower fibres "converge
// near the scapula and end in an aponeurosis, which glides over the smooth triangular surface on the medial end of
// the spine, to be inserted into a tubercle at the apex"). Every ascending path ends within the tendon strip of the
// insertion point (TENDON_STRIP, 10 mm, authored), none on the bare spine between the transverse part's last point
// and the tubercle; the one-chart baseline is unchanged (its ascending paths still spread: a named defect, §0.76).
// The candidate's override is scoped to the trapezius (`only`): the other sheets must come out bit-identical to the
// default build (the first matrix run laid gluteus maximus per part too, §0.78).
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { fitSkeleton, layerOf, MUSCLE_LIST, Obstacles } from "../dist/anatomy/index.js";
import { fieldsOf, U } from "../dist/anatomy/muscle/fascicles.js";
import { attachmentPoints } from "../dist/anatomy/muscle/attachments.js";
import { sheetOverride } from "../dist/anatomy/muscle/sheet.js";

const BODIES = {
  ref: () => bodyOf({}),
  male: () => fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
};
const rec = MUSCLE_LIST.find((r) => r.id === "trapezius");
const asc = rec.parts.find((p) => p.id === "ascending");
const STRIP = 0.01;

function ascendingEnds(make, override) {
  for (const k of Object.keys(sheetOverride)) delete sheetOverride[k];
  Object.assign(sheetOverride, override);
  const body = make(), sk = solve(bindPose(body), body), skel = layerOf("skeleton", sk);
  const [f] = fieldsOf(rec, sk, 0, new Obstacles(skel.prims), { builder: "sheet" });
  const n1 = f.ns + 1, k = f.spans.findIndex((s) => s.part === "ascending");
  const spanAt = (j) => f.spans.findIndex((s, q) => U[j] <= s.u1 || q === f.spans.length - 1);
  const last = Math.max(...Array.from({ length: f.nu }, (_, j) => j).filter((j) => spanAt(j) === k - 1));
  const tub = attachmentPoints(asc.insertion[0], sk, 0)[0];
  const out = [];
  for (let j = last + 1; j < f.nu; j++) { const o = (j * n1 + f.ns) * 3; out.push(Math.hypot(f.mid[o] - tub[0], f.mid[o + 1] - tub[1], f.mid[o + 2] - tub[2])); }
  return out;
}

describe("trapezius: ascending fibres converge on the tubercle (eleventh pass)", () => {
  after(() => { for (const k of Object.keys(sheetOverride)) delete sheetOverride[k]; });
  for (const [name, make] of Object.entries(BODIES)) {
    it(`per-part candidate on ${name}: every ascending path ends on the tendon strip`, () => {
      const d = ascendingEnds(make, { perPart: true, only: ["trapezius"] });
      assert.ok(d.length >= 3, `${d.length} ascending paths`);
      for (const x of d) assert.ok(x <= STRIP + 1e-6, `an ascending path ends ${(x * 1000).toFixed(1)} mm from the tubercle`);
    });
  }
  it("the scoped candidate leaves the other sheets bit-identical (gluteus maximus, ref)", () => {
    const glute = MUSCLE_LIST.find((r) => r.id === "gluteus-maximus");
    const build = (override) => {
      for (const k of Object.keys(sheetOverride)) delete sheetOverride[k];
      Object.assign(sheetOverride, override);
      const body = bodyOf({}), sk = solve(bindPose(body), body), skel = layerOf("skeleton", sk);
      return fieldsOf(glute, sk, 0, new Obstacles(skel.prims), { builder: "sheet" });
    };
    const a = build({}), b = build({ perPart: true, only: ["trapezius"] });
    assert.equal(a.length, b.length);
    a.forEach((f, i) => { for (const k of ["mid", "normal", "half"]) assert.deepEqual(b[i][k], f[k], `${f.belly} ${k}`); });
  });
  it("one-chart baseline on ref: unchanged, its ascending paths still spread over the spine (the named defect)", () => {
    const d = ascendingEnds(BODIES.ref, {});
    assert.ok(Math.max(...d) > 0.03, `widest ${(Math.max(...d) * 1000).toFixed(1)} mm`);
  });
});
