import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import {
  attachmentPoints, attachmentReach, attachmentsOf, boneDepth, boneDepthOutsideEntheses, continuity, ENTHESIS_CAP_LIMIT, foldsOf, TWIST_LIMIT, ENTHESIS_EXCEPTIONS, ENTHESIS_RADIUS, fieldsInOrder, fitSkeleton, landmarkPositions,
  BEND_LIMIT, BONE_LIMIT, boneCrossing, REVERSAL_LIMIT, LANDMARKS, layerOf, meshOf, MUSCLE_LIST, MUSCLE_RECORDS, Obstacles, overlap, ringsOf, signedVolume, Solid, TAPER_LIMIT, THICKNESS_REFERENCES, thicknessAt, thicknessLimit,
} from "../dist/anatomy/index.js";

// Phase 3 foundation (gate, §2–§4): the muscles are built on the Phase 2 skeleton and reach the Phase 2
// attachment points exactly, on the reference body and on fitted ones, through the one pipeline the viewer uses
// (fieldsInOrder). The Phase 2 landmarks and records are the source of truth: building muscles must not change them.

const BODIES = {
  "reference bodyOf({})": bodyOf({}),
  "fitted male 1.756 m": fitSkeleton({ sex: "male", stature: 1.756 }).body,
  "fitted female 1.63 m": fitSkeleton({ sex: "female", stature: 1.63 }).body,
  // Varied: a tall woman, short-trunked, broad-shouldered and long-armed for her stature.
  "fitted varied (female 1.72 m, sitting height −1.5 SD, biacromial +1.5 SD, span +1.5 SD)": fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
};
const mm = (x) => (x * 1000).toFixed(1);
const SIDE = 0;

// Phase 2 data as it stands before any muscle is built, to compare with afterwards.
const recordsBefore = JSON.stringify(MUSCLE_RECORDS), landmarksBefore = JSON.stringify(LANDMARKS);

const built = Object.entries(BODIES).map(([name, body]) => {
  const sk = solve(bindPose(body), body), bones = layerOf("skeleton", sk).prims;
  const lmBefore = JSON.stringify(landmarkPositions(sk, body));
  const ptsBefore = JSON.stringify(MUSCLE_LIST.flatMap((r) => attachmentsOf(r).map(({ a }) => attachmentPoints(a, sk, SIDE))));
  const fields = [...fieldsInOrder(sk, bones, SIDE)];
  const meshes = fields.map((f) => meshOf(f, false));
  return { name, body, sk, bones, fields, meshes, solids: meshes.map((m) => Solid.of(m)), lmBefore, ptsBefore };
});
const label = (f) => `${f.id}/${f.belly}`;

describe("foundation: Phase 2 data are not changed by building muscles (§3)", () => {
  it("the landmark table and the muscle records are the same after building", () => {
    assert.equal(JSON.stringify(LANDMARKS), landmarksBefore);
    assert.equal(JSON.stringify(MUSCLE_RECORDS), recordsBefore);
  });
  for (const b of built) {
    it(`${b.name}: landmark positions and attachment points are the same after building`, () => {
      assert.equal(JSON.stringify(landmarkPositions(b.sk, b.body)), b.lmBefore);
      assert.equal(JSON.stringify(MUSCLE_LIST.flatMap((r) => attachmentsOf(r).map(({ a }) => attachmentPoints(a, b.sk, SIDE)))), b.ptsBefore);
    });
    it(`${b.name}: every point a muscle is held to is a Phase 2 attachment point, unmoved`, () => {
      for (const f of b.fields) {
        const rec = MUSCLE_RECORDS[f.id];
        const own = attachmentsOf(rec).flatMap(({ a }) => attachmentPoints(a, b.sk, SIDE)).map((p) => p.join(","));
        for (const pin of f.pins) assert.ok(own.includes(pin.p.join(",")), `${label(f)}: held to ${pin.p.map((v) => v.toFixed(4))}, not one of its attachment points`);
      }
    });
  }
});

describe("foundation: the enthesis exceptions are explicit, bounded and each one needed (Decision A)", () => {
  const points = new Map();
  for (const rec of MUSCLE_LIST) for (const { label: lab, a } of attachmentsOf(rec)) a.at.forEach((_, i) => points.set(`${lab}.${i}`, { rec, a, i }));
  it("each names a real attachment point on its own bone, once, with a justification and a cause", () => {
    const seen = new Set();
    for (const e of ENTHESIS_EXCEPTIONS) {
      const q = points.get(e.point);
      assert.ok(q, `${e.id}: no attachment point ${e.point}`);
      assert.equal(q.a.bone, e.bone, `${e.id}: ${e.point} is on ${q.a.bone}, not ${e.bone}`);
      assert.ok(!seen.has(e.point), `${e.id}: ${e.point} listed twice`);
      seen.add(e.point);
      assert.ok(e.justification.length > 40 && ["landmark-within-tolerance", "landmark-beyond-tolerance", "placement-shallow", "placement-deep"].includes(e.cause), e.id);
    }
  });
  it(`each is bounded: ${ENTHESIS_RADIUS * 1000} mm about its point, a cap no deeper than ${ENTHESIS_CAP_LIMIT * 1000} mm`, () => {
    assert.equal(ENTHESIS_RADIUS, 0.01);
    for (const e of ENTHESIS_EXCEPTIONS) assert.ok(e.cap > 0.0005 && e.cap <= ENTHESIS_CAP_LIMIT, `${e.id}: cap ${mm(e.cap)} mm`);
  });
  it("each point lies inside its drawn bone by more than 0.5 mm on some gate body and by no more than cap − 0.5 mm on every one; no such point is missing", () => {
    const listed = new Map(ENTHESIS_EXCEPTIONS.map((e) => [e.point, e]));
    const deepest = new Map();
    for (const b of built) {
      const ob = new Obstacles(b.bones);
      for (const [key, { a, i }] of points) {
        const d = -ob.exact(...attachmentPoints(a, b.sk, SIDE)[i]);
        deepest.set(key, Math.max(deepest.get(key) ?? -1, d));
        const e = listed.get(key);
        if (e) assert.ok(d <= e.cap - 0.0005 + 1e-6, `${e.id} ${key}: ${mm(d)} mm inside on the ${b.name}, cap ${mm(e.cap)} mm`);
      }
    }
    for (const [key, d] of deepest) {
      if (d > 0.0005) assert.ok(listed.has(key), `${key} is ${mm(d)} mm inside its drawn bone and has no exception or discrepancy record`);
      else assert.ok(!listed.has(key), `${listed.get(key)?.id} ${key}: never more than 0.5 mm inside, so not needed`);
    }
  });
});

describe("foundation: every attachment point is on its muscle, ≤ 1 mm, on every body (§2, §4)", () => {
  for (const rec of MUSCLE_LIST) for (const { label: lab, a } of attachmentsOf(rec)) {
    const partId = lab.split(".")[1];
    it(`${lab} (${a.kind}, ${a.at.length} point${a.at.length > 1 ? "s" : ""}${a.slip ? ", slip" : ""})`, () => {
      const misses = [];
      for (const b of built) {
        const own = b.fields.map((f, k) => [f, b.solids[k]]).filter(([f]) => f.id === rec.id && (f.belly === partId || f.belly === rec.id));
        assert.ok(own.length, `${b.name}: no belly built for ${lab}`);
        attachmentPoints(a, b.sk, SIDE).forEach((p, i) => {
          const d = Math.min(...own.map(([, s]) => attachmentReach(s, [p])[0]));
          if (d > 0.001) misses.push(`${b.name} point ${i}: ${mm(d)} mm`);
        });
      }
      assert.deepEqual(misses, []);
    });
  }
});

for (const b of built) {
  describe(`foundation: the muscles built together on the ${b.name} (§4)`, () => {
    it("every muscle is a closed, consistently wound mesh of the fixed layout", () => {
      assert.equal(b.meshes.length, 57);
      for (const m of b.meshes) {
        assert.equal(m.position.length, (m.along * m.around + 2) * 3);
        assert.ok(m.position.every(Number.isFinite), m.id);
        assert.ok(signedVolume(m.position, m.index, 3) > 0, `${m.id}/${m.belly} is wound inward`);
        const edges = new Map();
        for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) {
          const e = `${m.index[i + k]},${m.index[i + ((k + 1) % 3)]}`;
          edges.set(e, (edges.get(e) ?? 0) + 1);
        }
        for (const [e, n] of edges) {
          const [x, y] = e.split(",");
          assert.ok(n === 1 && edges.get(`${y},${x}`) === 1, `${m.id}/${m.belly}: edge ${e} is not closed`);
        }
        assert.deepEqual(m.index, built[0].meshes[b.meshes.indexOf(m)].index, `${m.id}/${m.belly}: triangles differ from the reference body's`);
      }
    });

    it("every muscle holds its volume to 3% of its target (§11.5)", () => {
      const off = b.fields.map((f, k) => [f, b.meshes[k]]).filter(([f, m]) => Math.abs(m.volume / f.target - 1) > 0.03).map(([f, m]) => `${label(f)} ${(m.volume / f.target).toFixed(3)}`);
      assert.deepEqual(off, []);
    });

    it("no muscle goes into a bone deeper than 0.5 mm (§4.5, strict)", () => {
      const ob = new Obstacles(b.bones);
      const off = b.meshes.map((m, k) => [b.fields[k], boneDepth(m, ob)]).filter(([, d]) => d.worst > 0.0005).map(([f, d]) => `${label(f)} ${mm(d.worst)} mm`);
      assert.deepEqual(off, []);
    });

    it("outside the listed enthesis exceptions, and no deeper than each one's cap within it, no muscle goes into a bone deeper than 0.5 mm (Decision A)", () => {
      const ob = new Obstacles(b.bones);
      const off = b.meshes.map((m, k) => {
        const f = b.fields[k], rec = MUSCLE_RECORDS[f.id];
        const own = attachmentsOf(rec).flatMap(({ label: lab, a }) => attachmentPoints(a, b.sk, SIDE).map((p, i) => [`${lab}.${i}`, p]));
        const ex = ENTHESIS_EXCEPTIONS.flatMap((e) => own.filter(([key]) => key === e.point).map(([, p]) => ({ p, cap: e.cap, radius: ENTHESIS_RADIUS })));
        return [f, boneDepthOutsideEntheses(m, ex, ob)];
      }).filter(([, d]) => d.worst > 0.0005).map(([f, d]) => `${label(f)} ${mm(d.worst)} mm`);
      assert.deepEqual(off, []);
    });

    // Tendon ends (gate review, item 6): an end's node stays on its attachment's own point, and the end lies flush
    // on the bone, so no face of an end ring goes deeper into the bone than the end's own mid-point does, give or
    // take 0.05 mm. Before the fix a face went in by the tendon's half thickness (0.5–1.3 mm, 33 vertices on the
    // reference body). This does not excuse anything in the two bone tests above: they still count every vertex.
    it("tendon ends lie flush: no end-ring face is deeper in the bone than its own end node, within 0.05 mm", () => {
      const ob = new Obstacles(b.bones), off = [];
      b.fields.forEach((f, k) => {
        const m = b.meshes[k], n1 = f.ns + 1, around = 2 * (f.nu - 1);
        for (const s of [0, f.ns]) for (let c = 0; c < around; c++) {
          const j = c <= f.nu - 1 ? c : around - c, o = (j * n1 + s) * 3, v = (s * around + c) * 3;
          const own = Math.max(0, -ob.exact(f.mid[o], f.mid[o + 1], f.mid[o + 2]));
          const d = -ob.exact(m.position[v], m.position[v + 1], m.position[v + 2]);
          if (d > own + 0.00005) off.push(`${label(f)} s ${s} path ${j}: ${mm(d)} mm against its node's ${mm(own)} mm`);
        }
      });
      assert.deepEqual(off, []);
    });

    it("the end pins are exactly on their attachment points (tendon ends do not move them)", () => {
      const off = [];
      for (const f of b.fields) for (const p of f.pins) {
        if (p.deep) continue;
        const o = p.node * 3, d = Math.hypot(f.mid[o] - p.p[0], f.mid[o + 1] - p.p[1], f.mid[o + 2] - p.p[2]);
        if (d > 1e-9) off.push(`${label(f)} node ${p.node} ${mm(d)} mm off`);
      }
      assert.deepEqual(off, []);
    });

    it("no two muscles overlap deeper than 1 mm (§4.5)", () => {
      const off = [];
      for (let x = 0; x < b.solids.length; x++) for (let y = x + 1; y < b.solids.length; y++) {
        const o = overlap(b.solids[x], b.solids[y], 0);
        if (o.depth > 0.001) off.push(`${label(b.fields[x])} × ${label(b.fields[y])} ${mm(o.depth)} mm`);
      }
      assert.deepEqual(off, []);
    });

    it("every muscle's sections change smoothly: no pinch, no section change faster than TAPER_LIMIT per length, no crease at a bend (BEND_LIMIT) or line doubling back (validate/muscles.ts continuity)", () => {
      const off = [];
      b.meshes.forEach((m, k) => {
        const c = continuity(ringsOf(m));
        if (c.pinches.length || c.taper > TAPER_LIMIT || c.crease > BEND_LIMIT || c.bend > REVERSAL_LIMIT) off.push(`${label(b.fields[k])}: pinches ${c.pinches.join(" ") || "none"}, taper ${c.taper.toFixed(2)} at ${c.taperAt}, crease ${c.crease.toFixed(2)} at ${c.creaseAt}, bend ${c.bend.toFixed(0)}° at ${c.bendAt}`);
      });
      assert.deepEqual(off, []);
    });
  });
}

// One mesh topology on every body (DESIGN.md §4.3): the same paths, stations and triangles whatever the body. Any
// redesigned section (Decision B, GATE.md §0.9) must keep this.
describe("every muscle keeps one mesh topology on every body", () => {
  it("every muscle has the same paths, stations and triangle list on all four bodies", () => {
    const [ref, ...rest] = built;
    for (const b of rest) {
      assert.equal(b.fields.length, ref.fields.length);
      b.fields.forEach((f, k) => {
        const g = ref.fields[k];
        assert.equal(label(f), label(g));
        assert.equal(f.nu, g.nu, `${label(f)}: ${f.nu} paths on ${b.name}, ${g.nu} on the reference`);
        assert.equal(f.ns, g.ns, `${label(f)}: stations`);
        assert.deepEqual(b.meshes[k].index, ref.meshes[k].index, `${label(f)}: triangle list differs on ${b.name}`);
      });
    }
  });
});

// Decision C (GATE.md §0.10): vastus lateralis and gluteus medius against published ultrasound thickness, scaled to
// each body's stature (validate/thickness.ts). The reference body is taken as male (its proportions are hm08's).
describe("Decision C: muscle thickness at the published ultrasound sites", () => {
  const SEX = { "reference bodyOf({})": "male", "fitted male 1.756 m": "male" };
  for (const b of built) {
    it(`${b.name}: vastus lateralis and gluteus medius no thicker than the scaled mean + 2 SD`, () => {
      const sex = SEX[b.name] ?? "female", lm = landmarkPositions(b.sk, b.body), bone = new Obstacles(b.bones);
      const bad = [];
      for (const ref of THICKNESS_REFERENCES) {
        if (ref.sex !== "mixed" && ref.sex !== sex) continue;
        const k = b.fields.findIndex((f) => f.id === ref.muscle), f = b.fields[k];
        const sx = Math.sign(f.mid[0]), sfx = sx > 0 ? "L" : "R";
        const a = lm[ref.site.from + sfx], c = lm[ref.site.to + sfx], site = a.map((v, i) => v + (c[i] - v) * ref.site.at);
        const t = thicknessAt(f, b.solids[k], site, [sx, 0, 0], bone), limit = thicknessLimit(ref, b.body.height);
        if (!(t.normal <= limit)) bad.push(`${ref.muscle} ${mm(t.normal)} mm (probe ${mm(t.probe)}) > ${mm(limit)} mm`);
      }
      assert.deepEqual(bad, []);
    });
  }
});

// Decision 1 of review 0.17 (GATE.md §0.18): mesh folds, on every muscle of every body. Each failure names the muscle,
// the body and the stations (sections, 0 at the origin) where it occurs. Known folds fail here; none is skipped.
describe("Decision 1: no muscle mesh folds, on any body", () => {
  const span = (a) => (a.length > 12 ? `${a.slice(0, 12).join(",")},… (${a.length})` : a.join(","));
  for (const b of built) {
    const folds = b.meshes.map((m) => [`${m.id}/${m.belly}`, foldsOf(m)]);
    const check = (what, pick) => it(`${b.name}: ${what}`, () => {
      const bad = folds.flatMap(([name, f]) => { const r = pick(f); return r ? [`${name} on ${b.name}: ${r}`] : []; });
      assert.deepEqual(bad, []);
    });
    check("no muscle mesh intersects itself", (f) => f.selfIntersections && `${f.selfIntersections} crossing triangle pairs at sections ${span(f.intersectStations)}`);
    check("no cross-section is folded (crosses itself)", (f) => f.crossedSections.length && `folded sections ${span(f.crossedSections)}`);
    check("no cross-section is inverted", (f) => f.invertedSections.length && `inverted sections ${span(f.invertedSections)}`);
    check(`no section twists more than ${TWIST_LIMIT}° from its neighbour`, (f) => f.twist > TWIST_LIMIT && `twists ${f.twist.toFixed(0)}° into section ${f.twistAt}`);
    check("no surface steps backwards between consecutive sections", (f) => f.backward.length && `steps back ${mm(f.backwardWorst)} mm at sections ${span(f.backward)}`);
  }
});

// Fifth-pass decision §3 (GATE.md §0.38): the stricter bone check, on every muscle of every body. `boneDepth` above
// tests vertices only; this one also tests triangle middles, the inside through the thickness, and every edge
// along its length, so a mesh that runs through a bone with all its vertices outside is caught. Each failure
// names the muscle, the body, the bone, the station and how deep. Nothing is excused: no enthesis footprint and no
// tolerance beyond 0.5 mm. The baseline fails here (GATE.md §0.38); none is skipped.
describe("§3: no muscle crosses a bone — surface, interior or right through (strict)", () => {
  for (const b of built) {
    it(`${b.name}: no muscle's surface, interior or edges go into a bone deeper than 0.5 mm`, () => {
      const layer = layerOf("skeleton", b.sk), ob = new Obstacles(b.bones);
      const bad = b.meshes.flatMap((m, k) => {
        const c = boneCrossing(m, ob, layer), out = [];
        for (const key of ["surface", "interior", "through"]) { const h = c[key]; if (h) out.push(`${label(b.fields[k])} ${key} ${mm(h.depth)} mm in ${h.bone} at section ${h.station}`); }
        return out;
      });
      assert.deepEqual(bad, []);
    });
  }
});

// The checker itself, on made-up meshes: a thin slab of bone that a muscle passes right through with every vertex
// outside it. The vertex test reads nothing; the stricter check must find it.
describe("§3: the strict bone check finds what the vertex test misses", () => {
  // A flat strip mesh in the layout meshOf draws: `along` rings of `around` vertices, top face then bottom face.
  const strip = (nu, along, at) => {
    const around = 2 * (nu - 1), position = [], index = [];
    for (let s = 0; s < along; s++) for (let c = 0; c < around; c++) {
      const top = c <= nu - 1, j = top ? c : around - c, h = j === 0 || j === nu - 1 ? 0 : 0.004;
      position.push(...at(s, j, top ? h : -h));
    }
    for (let s = 0; s + 1 < along; s++) for (let c = 0; c < around; c++) {
      const a = s * around + c, b = s * around + ((c + 1) % around), d = a + around, e = b + around;
      index.push(a, d, b, b, d, e);
    }
    return { position: new Float32Array(position), index: new Uint32Array(index), along, around };
  };
  // A bone slab 2 mm thick, square to x, at x = 0.
  const slab = { exact: (x) => Math.abs(x) - 0.001 };
  // The muscle runs along x, 20 mm between stations, so the slab falls between two rings and no vertex is in it.
  const m = strip(5, 4, (s, j, h) => [-0.03 + 0.02 * s, (j - 2) * 0.01, h]);

  it("the vertex test reads nothing (every vertex is outside the slab)", () => {
    for (let v = 0; v < m.position.length / 3; v++) assert.ok(slab.exact(m.position[3 * v]) > 0);
  });
  it("the edge test finds the pass-through at the full slab depth, between the right stations", () => {
    const c = boneCrossing(m, slab);
    assert.ok(c.through && c.through.depth >= 0.001 - 1e-6, `through ${c.through?.depth}`);
    assert.ok(c.through.station > 1 && c.through.station < 2, `station ${c.through.station}`);
    assert.ok(c.throughEdges > 0);
  });
  it("the interior test finds the bone inside the muscle between the stations", () => {
    const c = boneCrossing(m, slab);
    assert.ok(c.interior && c.interior.depth > BONE_LIMIT, `interior ${c.interior?.depth}`);
  });
  it("a muscle clear of the bone passes every part of the check", () => {
    const clear = strip(5, 4, (s, j, h) => [0.01 + 0.02 * s, (j - 2) * 0.01, h]);
    const c = boneCrossing(clear, slab);
    assert.deepEqual([c.surface, c.interior, c.through, c.surfaceOver, c.interiorOver, c.throughEdges], [null, null, null, 0, 0, 0]);
  });
});
