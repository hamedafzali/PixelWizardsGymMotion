import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { boneDepth, fieldsInOrder, fitSkeleton, foldsOf, layerOf, meshOf, Obstacles } from "../dist/anatomy/index.js";
import { clearBones } from "../dist/anatomy/muscle/clear.js";

// The last step of the muscle build (clear.ts), on a made-up flat sheet and a made-up bone: a face in the bone is
// drawn back along its own column, a column wholly inside is drawn in to a clear one beside it, and attachments and clear columns stay put.
const NU = 13, NS = 6, N1 = NS + 1, HALF = 0.004;
const sheet = (pins = []) => {
  const mid = new Float64Array(NU * N1 * 3), normal = new Float64Array(NU * N1 * 3), half = new Float64Array(NU * N1).fill(HALF);
  for (let j = 0; j < NU; j++) for (let s = 0; s < N1; s++) { mid.set([j * 0.005, s * 0.02, 0], (j * N1 + s) * 3); normal.set([0, 0, 1], (j * N1 + s) * 3); }
  return { id: "made-up", belly: "made-up", side: 0, nu: NU, ns: NS, mid, normal, outer: 1, half, flesh: new Float64Array(NU * 2).map((_, i) => i % 2), spans: [{ u0: 0, u1: 1, pennation: 0, arch: { type: "parallel" } }], target: 1, estimated: false, volume: 1, pins, hold: new Float64Array(NU * N1) };
};
const NODE = 6 * N1 + 3, O = NODE * 3;
/** A ball of bone under or in the sheet at the middle node. */
const ball = (z, r) => ({ exact: (x, y, w) => Math.hypot(x - 0.03, y - 0.06, w - z) - r });
const faces = (f, i = NODE) => [1, -1].map((k) => f.mid[i * 3 + 2] + k * f.half[i]);
const others = (f, was) => { for (let i = 0; i < f.half.length; i++) if (i !== NODE) { assert.equal(f.half[i], was.half[i]); for (let c = 0; c < 3; c++) assert.equal(f.mid[i * 3 + c], was.mid[i * 3 + c]); } };

describe("clearing the last vertices out of the bones (clear.ts)", () => {
  it("draws a face in the bone back out of it, leaves the other face, and touches no other column", () => {
    const f = sheet(), was = sheet();
    assert.equal(clearBones(f, ball(-0.005, 0.003)), 1);
    const [top, bottom] = faces(f);
    assert.ok(Math.abs(top - HALF) < 1e-9, "the clear face stays");
    assert.ok(bottom >= -0.002 && bottom < -0.0018, `the other stops at the bone: ${bottom}`);
    others(f, was);
  });
  it("draws a column wholly in the bone in towards a clear one beside it, only until it is out", () => {
    const f = sheet(), was = sheet(), bone = ball(0, 0.0045);
    assert.equal(clearBones(f, bone), 1);
    for (const z of faces(f)) assert.ok(bone.exact(f.mid[O], f.mid[O + 1], z) >= 0);
    assert.ok(Math.abs(f.mid[O] - was.mid[O]) <= 0.005 && f.mid[O + 1] === was.mid[O + 1], "no farther than the column beside it");
    others(f, was);
  });
  it("keeps the face that lies on an attachment where it is", () => {
    const f = sheet([{ node: NODE, p: [0.03, 0.06, -HALF], deep: true }]);
    assert.equal(clearBones(f, ball(0.004, 0.003)), 1);
    const [top, bottom] = faces(f);
    assert.ok(Math.abs(bottom + HALF) < 1e-9);
    assert.ok(top <= 0.001);
  });
  it("leaves a node held on its attachment, and a sheet clear of the bone, exactly as they are", () => {
    for (const [f, bone] of [[sheet([{ node: NODE, p: [0.03, 0.06, 0], deep: false }]), ball(0, 0.0045)], [sheet(), ball(-0.02, 0.003)]]) {
      const was = sheet();
      assert.equal(clearBones(f, bone), 0);
      assert.deepEqual([f.mid, f.half], [was.mid, was.half]);
    }
  });
});

// The foundation tests build the left side only. The right side is not its mirror image (collision settles differently),
// and had its own vertices in the bone: the edge of the psoas ran through the pelvis on every body.
describe("the right side is clear of the bones too, on every body (§4.5)", () => {
  const BODIES = {
    "reference bodyOf({})": bodyOf({}),
    "fitted male 1.756 m": fitSkeleton({ sex: "male", stature: 1.756 }).body,
    "fitted female 1.63 m": fitSkeleton({ sex: "female", stature: 1.63 }).body,
    "fitted varied": fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
  };
  for (const [name, body] of Object.entries(BODIES)) {
    it(`${name}: no muscle deeper than 0.5 mm in a bone, off its volume by over 3%, or with an inverted section`, () => {
      const sk = solve(bindPose(body), body), bones = layerOf("skeleton", sk).prims, ob = new Obstacles(bones), off = [];
      for (const f of fieldsInOrder(sk, bones, 1)) {
        const m = meshOf(f, false), d = boneDepth(m, ob).worst, inv = foldsOf(m).invertedSections;
        if (d > 0.0005) off.push(`${f.id}/${f.belly} ${(d * 1000).toFixed(1)} mm in a bone`);
        if (Math.abs(m.volume / f.target - 1) > 0.03) off.push(`${f.id}/${f.belly} volume ${(m.volume / f.target).toFixed(3)}`);
        if (inv.length) off.push(`${f.id}/${f.belly} inverted ${inv}`);
      }
      assert.deepEqual(off, []);
    });
  }
});
