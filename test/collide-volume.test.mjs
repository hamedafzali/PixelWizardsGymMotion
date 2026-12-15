import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { fitSkeleton, layerOf } from "../dist/anatomy/index.js";
import { buildOrder, meshOf, obstacleOf } from "../dist/anatomy/muscle/mesh.js";
import { fieldsOf, GAP, refit, remeasure, settle } from "../dist/anatomy/muscle/fascicles.js";
import { inSegment, packSegment, segmentsOf } from "../dist/anatomy/muscle/pack.js";
import { collide } from "../dist/anatomy/muscle/collide.js";
import { Obstacles } from "../dist/anatomy/muscle/obstacles.js";

// GATE.md §0.47 (seventh pass): collide can keep a round that breaks a muscle's volume. Two perturbed runs of
// the sixth pass's harness (GATE.md §0.42) end with adductor magnus, ischiocondylar part, at 0.930 (reference
// body, seed 8) and 0.890 (varied body, seed 7) of its target. Root cause, from the per-round trace: the muscle
// enters collide already at the tolerance's edge, each round's pushes take 8–17% of its volume while the
// per-round refill is capped at ×1.1, so no round holds every volume; collide then falls back to the round with
// the least overlap whatever its volume, and afterwards corrects only muscles that are too large.
// The perturbation below is the harness's own, number for number (same generator, same order of draws).
// This test fails on the current solver; it is the regression test for that defect and must not be loosened.

const VOLUME_TOLERANCE = 0.03; // the volume test's own (test/muscle-architecture.test.mjs)
const SIGMA = 0.0002;

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function perturbedRun(which, seed) {
  const body = which === "ref" ? bodyOf({}) : fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body;
  const sk = solve(bindPose(body), body), bones = layerOf("skeleton", sk).prims;
  const rnd = mulberry32(0x9e3779b9 ^ seed), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const gap = GAP * (1 + (rnd() * 0.2 - 0.1)), rounds = 16 + Math.floor(rnd() * 5) - 2;
  const jitter = (fs) => {
    for (const f of fs) {
      for (let v = 0; v < f.nu * (f.ns + 1); v++) { const k = 1 - f.hold[v]; for (let c = 0; c < 3; c++) f.mid[3 * v + c] += gauss() * SIGMA * k; }
      refit(f); remeasure(f);
    }
    return fs;
  };
  const ob = new Obstacles(bones), bare = new Obstacles(bones), order = buildOrder(), packed = new Map(), all = [];
  for (const seg of segmentsOf(sk, 0)) {
    const members = order.filter((r) => inSegment(r, seg)), fields = members.map((r) => jitter(fieldsOf(r, sk, 0, bare)));
    packSegment(fields.flat(), seg, bare);
    for (const f of fields.flat()) settle(f, bare);
    members.forEach((r, i) => packed.set(r.id, fields[i]));
  }
  for (const fs of packed.values()) for (const f of fs) ob.add(obstacleOf(f));
  for (const rec of order) { const was = packed.get(rec.id); for (const f of was ?? jitter(fieldsOf(rec, sk, 0, ob))) { if (!was) ob.add(obstacleOf(f)); all.push(f); } }
  collide(all, bones, { gap, rounds });
  return all;
}

describe("collide holds every muscle's volume under the perturbation harness (GATE.md §0.47)", () => {
  for (const [which, seed, seen] of [["ref", 8, 0.93], ["varied", 7, 0.89]]) {
    it(`${which} body, seed ${seed}: every muscle within ${VOLUME_TOLERANCE * 100}% of its target (adductor magnus was ${seen})`, () => {
      const off = perturbedRun(which, seed)
        .map((f) => [`${f.id}/${f.belly}`, meshOf(f, false).volume / f.target])
        .filter(([, r]) => Math.abs(r - 1) > VOLUME_TOLERANCE);
      assert.deepEqual(off.map(([n, r]) => `${n} ${r.toFixed(3)}`), []);
    });
  }
});
