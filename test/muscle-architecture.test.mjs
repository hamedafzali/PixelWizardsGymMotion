import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { ACROSS, ALONG, boneDepth, buildOrder, fieldsInOrder, fieldsOf, layerOf, meshOf, MUSCLE_LIST, MUSCLE_RECORDS, Obstacles, obstacleOf, overlap, signedVolume, Solid } from "../dist/anatomy/index.js";

// Phase 3 (DESIGN.md §4.3–4.5, §12): a muscle generated from its record is a closed mesh of fixed topology
// that holds the volume asked of it, first built on the bones alone, then with all the others (last block).

const body = bodyOf({});
const sk = solve(bindPose(body), body);
const bones = layerOf("skeleton", sk).prims;
const build = (id, b = bones, s = sk) => fieldsOf(MUSCLE_RECORDS[id], s, 0, new Obstacles(b)).map((f) => ({ f, m: meshOf(f) }));
const FIRST = ["deltoid", "pectoralis-major", "latissimus-dorsi", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius"];
const built = Object.fromEntries(FIRST.map((id) => [id, build(id)]));

describe("muscle architecture: the first muscles", () => {
  for (const id of FIRST) {
    it(`${id}: a closed mesh of the fixed topology, every number finite`, () => {
      for (const { m } of built[id]) {
        assert.equal(m.around, 2 * (ACROSS - 1));
        assert.equal(m.along, ALONG + 1);
        assert.equal(m.position.length, (m.along * m.around + 2) * 3);
        for (const a of [m.position, m.normal, m.fibre, m.tissue]) assert.ok(a.every(Number.isFinite), `${id} has a number that is not finite`);
        // Closed and consistently wound: every edge is used once each way.
        const edges = new Map();
        for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) {
          const a = m.index[i + k], b = m.index[i + ((k + 1) % 3)];
          edges.set(`${a},${b}`, (edges.get(`${a},${b}`) ?? 0) + 1);
        }
        for (const [e, n] of edges) {
          const [a, b] = e.split(",");
          assert.equal(n, 1, `${id}: edge ${e} used ${n} times`);
          assert.equal(edges.get(`${b},${a}`), 1, `${id}: edge ${e} has no twin`);
        }
      }
    });

    it(`${id}: holds its volume to 5%, as the field and as the mesh`, () => {
      for (const { f, m } of built[id]) {
        assert.ok(f.target > 0);
        assert.ok(Math.abs(f.volume / f.target - 1) < 0.05, `${id} ${f.belly}: field ${(f.volume * 1e6).toFixed(0)} ml for ${(f.target * 1e6).toFixed(0)} ml`);
        assert.ok(Math.abs(m.volume / f.target - 1) < 0.05, `${id} ${f.belly}: mesh ${(m.volume * 1e6).toFixed(0)} ml for ${(f.target * 1e6).toFixed(0)} ml`);
      }
    });

    it(`${id}: fibre directions are unit vectors, tissue is 0–1, and it has fascicle lines`, () => {
      for (const { m } of built[id]) {
        for (let v = 0; v < m.tissue.length; v++) {
          assert.ok(Math.abs(Math.hypot(m.fibre[3 * v], m.fibre[3 * v + 1], m.fibre[3 * v + 2]) - 1) < 1e-3);
          assert.ok(m.tissue[v] >= 0 && m.tissue[v] <= 1);
          assert.ok(m.part[v] < m.spans.length);
        }
        assert.ok(m.lines.length >= 10);
        assert.ok(m.tissue.some((t) => t < 0.1), "no flesh");
      }
    });
  }

  it("is the same every time it is built", () => {
    const again = build("deltoid")[0].m;
    assert.deepEqual(again.position, built.deltoid[0].m.position);
  });

  it("the deltoid is one belly of three parts; the muscles with separate heads are a belly each", () => {
    assert.equal(built.deltoid.length, 1);
    assert.deepEqual(built.deltoid[0].m.spans.map((s) => s.part), MUSCLE_RECORDS.deltoid.parts.map((p) => p.id));
    assert.equal(new Set(built.deltoid[0].m.part).size, 3);
    assert.equal(build("triceps-brachii").length, 3);
  });

  it("volume follows the body's size: stature cubed", () => {
    const big = bodyOf({ height: body.height * 1.1 });
    const skBig = solve(bindPose(big), big);
    const f = build("rectus-femoris", layerOf("skeleton", skBig).prims, skBig)[0].f;
    assert.ok(Math.abs(f.target / built["rectus-femoris"][0].f.target - 1.1 ** 3) < 1e-6);
  });

  it("volumes without architecture numbers in the record are marked as estimates (F39)", () => {
    assert.equal(built.deltoid[0].m.estimated, true);
    assert.equal(built["rectus-femoris"][0].m.estimated, false);
  });
});

describe("muscle architecture: what the muscles lie on", () => {
  it("the sampled distance to the bones is within 1 mm of the measured one", () => {
    const ob = new Obstacles(bones);
    let worst = 0;
    for (const { m } of built["vastus-intermedius"]) for (let i = 0; i < m.position.length; i += 3) {
      const [x, y, z] = m.position.subarray(i, i + 3);
      worst = Math.max(worst, Math.abs(ob.dist(x, y, z) - ob.exact(x, y, z)));
    }
    assert.ok(worst < 0.001, `${(worst * 1000).toFixed(2)} mm`);
  });

  it("a built muscle becomes something to lie on: points inside it read as inside", () => {
    const { f } = built["vastus-intermedius"][0], ob = new Obstacles([]);
    ob.add(obstacleOf(f));
    const n1 = f.ns + 1, o = (6 * n1 + 16) * 3;
    assert.ok(ob.exact(f.mid[o], f.mid[o + 1], f.mid[o + 2]) < 0);
  });

  it("builds deep muscles before the ones named as lying over them", () => {
    const order = buildOrder().map((r) => r.id);
    assert.equal(order.length, MUSCLE_LIST.length);
    for (const r of MUSCLE_LIST) for (const rel of r.relations) if (rel.kind === "deep-to" && order.includes(rel.of)) assert.ok(order.indexOf(r.id) < order.indexOf(rel.of), `${r.id} is deep to ${rel.of}`);
  });

  it("every record builds, on both sides", () => {
    for (const side of [0, 1]) {
      const ob = new Obstacles(bones);
      for (const rec of buildOrder()) for (const f of fieldsOf(rec, sk, side, ob)) {
        assert.ok(meshOf(f).position.every(Number.isFinite), `${rec.id} ${f.belly}`);
        ob.add(obstacleOf(f));
      }
    }
  });

});

// The muscles as built together (DESIGN §4.4–4.5): packed segment by segment, then pushed apart in 3D. Measured
// on the meshes as drawn, at the design's limits. These replace the two Phase 3 todos; where they fail, the
// muscles do not yet meet the design, and the failure says by how much and where.
describe("muscle architecture: the muscles built together (DESIGN §4.5)", () => {
  const packed = [...fieldsInOrder(sk, bones, 0)].map((f) => ({ f, m: meshOf(f) }));
  const name = ({ f }) => `${f.id}/${f.belly}`;
  const mm = (x) => (x * 1000).toFixed(1);

  it("every muscle builds, closed and of the fixed layout", () => {
    assert.equal(packed.length, 57);
    for (const { m } of packed) {
      assert.equal(m.position.length, (m.along * m.around + 2) * 3);
      assert.ok(m.position.every(Number.isFinite), m.id);
      // Wound outward, without being turned over (which would change the triangle list from body to body).
      assert.ok(signedVolume(m.position, m.index, 3) > 0, `${m.id}/${m.belly} is wound inward`);
    }
  });

  it("every muscle holds its volume to 3% of its target (§11.5)", () => {
    const off = packed.filter(({ f, m }) => Math.abs(m.volume / f.target - 1) > 0.03).map((p) => `${name(p)} ${(p.m.volume / p.f.target).toFixed(3)}`);
    assert.deepEqual(off, []);
  });

  it("no muscle goes into a bone deeper than 0.5 mm (§4.5)", () => {
    const ob = new Obstacles(bones);
    const off = packed.map((p) => ({ p, d: boneDepth(p.m, ob) })).filter(({ d }) => d.worst > 0.0005).map(({ p, d }) => `${name(p)} ${mm(d.worst)} mm`);
    assert.deepEqual(off, []);
  });

  it("no two muscles overlap deeper than 1 mm (§4.5)", () => {
    const solids = packed.map(({ m }) => Solid.of(m)), off = [];
    for (let a = 0; a < packed.length; a++) for (let b = a + 1; b < packed.length; b++) {
      const o = overlap(solids[a], solids[b], 0);
      if (o.depth > 0.001) off.push(`${name(packed[a])} × ${name(packed[b])} ${mm(o.depth)} mm`);
    }
    assert.deepEqual(off, []);
  });

  it("keeps the same vertex layout on another body (§4.3)", () => {
    const other = bodyOf({ height: body.height * 0.92, arms: 1.06, legs: 0.95 });
    const sko = solve(bindPose(other), other);
    const again = [...fieldsInOrder(sko, layerOf("skeleton", sko).prims, 0)].map((f) => meshOf(f));
    assert.equal(again.length, packed.length);
    again.forEach((m, i) => {
      assert.equal(`${m.id}/${m.belly}`, `${packed[i].m.id}/${packed[i].m.belly}`);
      assert.equal(m.position.length, packed[i].m.position.length);
      assert.ok(m.position.every(Number.isFinite), m.id);
      assert.deepEqual(m.index, packed[i].m.index, `${m.id}/${m.belly}: triangles differ`);
    });
  });
});
