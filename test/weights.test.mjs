import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, meshField, solve } from "../dist/index.js";
import { envelopeOf, layerOf } from "../dist/anatomy/index.js";
import { weightFieldOf } from "../dist/anatomy/skin/weights.js";

// DESIGN.md §6.3: one weight field for every layer, solved once per body.
describe("shared weight field", () => {
  const body = bodyOf({});
  const sk = solve(bindPose(body), body);
  const h = 0.02;
  const F = weightFieldOf(sk, { h });
  const env = envelopeOf(sk, { h: 0.01 });
  const bones = layerOf("skeleton", sk);
  const layer = layerOf("muscles", sk);
  const muscles = ["biceps brachii", "deltoid", "rectus femoris"].map((name) => {
    const part = layer.parts.findIndex((p) => p.name === name && p.side === 0);
    assert.ok(part >= 0, `no left ${name}`);
    return meshField(layer.prims.filter((_, i) => layer.part[i] === part), 0.006);
  });
  const pts = [];
  for (let i = 0; i < env.position.length / 3; i += 23) pts.push([env.position[3 * i], env.position[3 * i + 1], env.position[3 * i + 2]]);
  for (const m of muscles) for (let i = 0; i < m.position.length / 3; i += 5) pts.push([m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]]);

  it("is non-negative and sums to 1 at every sample, with distinct frame indices", () => {
    assert.ok(pts.length > 1000);
    for (const p of pts) {
      const s = F.sample(p);
      assert.ok(s.weight.every((w) => w >= 0));
      assert.ok(Math.abs(s.weight.reduce((a, b) => a + b, 0) - 1) < 1e-6);
      const used = s.index.filter((_, k) => s.weight[k] > 0);
      assert.equal(new Set(used).size, used.length);
      assert.ok(used.every((i) => i >= 0 && i < F.frames));
    }
    assert.equal(F.frames, 19);
  });

  it("uses the frame indices of boneFrames: the upper arm's flesh is frame 3, the left thigh's frame 9", () => {
    const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2);
    const u = F.sample(mid(sk.shoulder[0], sk.elbow[0]));
    const t = F.sample(mid(sk.hip[0], sk.knee[0]));
    assert.equal(u.index[0], 3);
    assert.equal(t.index[0], 9);
    assert.equal(F.sample(mid(sk.shoulder[1], sk.elbow[1])).index[0], 4);
  });

  it("holds a bone's own mid-shaft at 0.95 or more, and is solved identically twice", () => {
    const best = {};
    bones.prims.forEach((p, i) => {
      if (p.kind !== 1) return;
      const len = Math.hypot(...p.a.map((x, k) => p.b[k] - x));
      const f = bones.follows[i];
      if (!best[f] || len > best[f].len) best[f] = { len, m: p.a.map((x, k) => (x + p.b[k]) / 2) };
    });
    for (const f of [3, 4, 5, 6, 9, 10, 11, 12]) {
      const s = F.sample(best[f].m);
      assert.equal(s.index[0], f);
      assert.ok(s.weight[0] >= 0.95, `frame ${f}: ${s.weight[0]}`);
    }
    const G = weightFieldOf(sk, { h });
    for (const p of pts.slice(0, 300)) assert.deepEqual(G.sample(p), F.sample(p));
  });

  it("is continuous: across grid faces and over 5 mm steps, with a bounded gradient", () => {
    const into = [new Uint16Array(8), new Float32Array(8)];
    const l1 = () => {
      let s = 0;
      const a = new Map(), b = new Map();
      for (let k = 0; k < 4; k++) (a.set(into[0][k], into[1][k]), b.set(into[0][4 + k], into[1][4 + k]));
      for (const [k, v] of a) s += Math.abs(v - (b.get(k) ?? 0));
      for (const [k, v] of b) if (!a.has(k)) s += v;
      return s;
    };
    let face = 0, grad = 0;
    for (const p of pts.slice(0, 600)) {
      for (let a = 0; a < 3; a++) {
        const f = F.lo[a] + Math.round((p[a] - F.lo[a]) / h) * h;
        const [u, v] = [[...p], [...p]];
        u[a] = f - 1e-7;
        v[a] = f + 1e-7;
        F.sampleInto(...u, into[0], into[1], 0);
        F.sampleInto(...v, into[0], into[1], 1);
        face = Math.max(face, l1());
        [u[a], v[a]] = [p[a] - 0.005, p[a] + 0.005];
        F.sampleInto(...u, into[0], into[1], 0);
        F.sampleInto(...v, into[0], into[1], 1);
        grad = Math.max(grad, l1() / 0.01);
      }
    }
    assert.ok(face < 1e-3, `cell-face jump ${face}`);
    // Two bones a voxel apart switch within it: at most 2 / h, and no more.
    assert.ok(grad <= (2 / h) * 1.05, `gradient ${grad} per metre`);
  });

  it("agrees between muscle and skin at near points to within the field's own slope", () => {
    const mv = [];
    for (const m of muscles) for (let i = 0; i < m.position.length / 3; i++) mv.push([m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]]);
    let pairs = 0, sum = 0, taut = 0;
    for (let i = 0; i < env.position.length / 3; i += 1) {
      const p = [env.position[3 * i], env.position[3 * i + 1], env.position[3 * i + 2]];
      let best = Infinity, q = null;
      for (let j = 0; j < mv.length; j += 2) {
        const d = Math.hypot(p[0] - mv[j][0], p[1] - mv[j][1], p[2] - mv[j][2]);
        if (d < best) [best, q] = [d, mv[j]];
      }
      if (best > 0.012) continue;
      const a = F.full(p), b = F.full(q);
      pairs++;
      sum += a.reduce((s, x, k) => s + Math.abs(x - b[k]), 0);
      taut = Math.max(taut, F.full(p).reduce((s, x, k) => s + Math.abs(x - a[k]), 0));
    }
    assert.ok(pairs > 20, `pairs ${pairs}`);
    assert.equal(taut, 0, "the same point is the same weights, whichever layer asks");
    // Within 12 mm the field moves by at most its slope (about 100 per metre) times that: a few percent on average.
    assert.ok(sum / pairs < 0.1, `mean L1 ${sum / pairs}`);
  });
});
