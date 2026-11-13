import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cycleLength, jointAngles, MOTIONS, resolveMotion, sample, solve } from "../dist/index.js";
import {
  ANSUR2,
  checklistTable,
  CHECKLIST,
  COMPARTMENT_LIST,
  dependents,
  girth,
  meshCheck,
  mirrorError,
  momentArm,
  MUSCLE_LIST,
  outside,
  pathLength,
  perimeter,
  recordProblems,
  ringArea,
  sameTopology,
  section,
  sectionArea,
  SHEET_FRAMES,
  SHEET_REGIONS,
  signedVolume,
  strain,
  volumeChange,
  worst,
  zScores,
} from "../dist/anatomy/index.js";

// The validation library (DESIGN.md §11): checked on shapes whose answers are
// known exactly, so that when it reports on a body, the report is about the body.

// A unit cube, its quads wound counter-clockwise seen from outside. Vertex x + 2y + 4z.
const CUBE_P = [0, 1].flatMap((z) => [0, 1].flatMap((y) => [0, 1].flatMap((x) => [x, y, z])));
const CUBE_F = [0, 2, 3, 1, 4, 5, 7, 6, 0, 1, 5, 4, 2, 6, 7, 3, 0, 4, 6, 2, 1, 3, 7, 5];

// An open tube along Y: radius r, s segments round, centred on (cx, cz).
function tube(r, s = 64, cx = 0, cz = 0, rings = 5) {
  const P = [], F = [];
  for (let j = 0; j < rings; j++) for (let i = 0; i < s; i++) P.push(cx + r * Math.cos((2 * Math.PI * i) / s), j / (rings - 1), cz + r * Math.sin((2 * Math.PI * i) / s));
  for (let j = 0; j + 1 < rings; j++) for (let i = 0; i < s; i++) F.push(j * s + i, (j + 1) * s + i, (j + 1) * s + ((i + 1) % s), j * s + ((i + 1) % s));
  return { P, F };
}
// Several meshes as one.
function join(...ms) {
  const P = [], F = [];
  for (const m of ms) {
    const o = P.length / 3;
    P.push(...m.P);
    F.push(...m.F.map((i) => i + o));
  }
  return { P, F };
}
const UP = [0, 1, 0];

describe("geometric validation", () => {
  it("passes a closed, consistently wound cube and measures its volume", () => {
    assert.deepEqual(meshCheck(CUBE_P, CUBE_F, 4), { faces: 6, edges: 12, outOfRange: 0, degenerate: 0, border: 0, nonManifold: 0, flipped: 0 });
    assert.ok(Math.abs(signedVolume(CUBE_P, CUBE_F, 4) - 1) < 1e-12);
    assert.ok(Math.abs(signedVolume(CUBE_P, [...CUBE_F].reverse(), 4) + 1) < 1e-12, "wound inward: negative");
  });

  it("finds a hole, a flipped face, a fin, a bad index and a collapsed face", () => {
    assert.equal(meshCheck(CUBE_P, CUBE_F.slice(4), 4).border, 4);
    const flipped = [...CUBE_F];
    flipped.splice(0, 4, 1, 3, 2, 0);
    assert.equal(meshCheck(CUBE_P, flipped, 4).flipped, 4);
    // A fin through the cube, on two of its edges (0–1 and 7–6): each now has three faces.
    assert.equal(meshCheck(CUBE_P, [...CUBE_F, 0, 1, 7, 6], 4).nonManifold, 2);
    assert.equal(meshCheck(CUBE_P, [...CUBE_F, 0, 1, 99, 2], 4).outOfRange, 1);
    assert.equal(meshCheck(CUBE_P, [...CUBE_F, 0, 1, 1, 2], 4).degenerate, 1);
    assert.equal(meshCheck([0, 0, 0, 1, 0, 0, 2, 0, 0], [0, 1, 2], 3).degenerate, 1, "three points on a line");
  });

  it("measures mirror symmetry, topology and drift", () => {
    const P = [0.1, 1, 0, -0.1, 1, 0, 0.2, 0.5, 0.01, -0.2, 0.5, 0];
    const m = mirrorError(P, [1, 0, 3, 2]);
    assert.ok(Math.abs(m.worst - 0.01) < 1e-12 && (m.at === 2 || m.at === 3));
    assert.ok(sameTopology(CUBE_F, [...CUBE_F]) && !sameTopology(CUBE_F, CUBE_F.slice(4)));
  });
});

describe("plane sections", () => {
  const r = 0.05, s = 64;
  const T = tube(r, s);

  it("cut a tube into one ring with the polygon's perimeter and area", () => {
    const rings = section(T.P, T.F, 4, [0, 0.5, 0], UP);
    assert.equal(rings.length, 1);
    assert.equal(rings[0].length, s);
    for (const c of rings[0]) assert.ok(c.a < c.b && c.t >= 0 && c.t <= 1 && Math.abs(c.p[1] - 0.5) < 1e-12);
    assert.ok(Math.abs(perimeter(rings[0]) - 2 * s * r * Math.sin(Math.PI / s)) < 1e-12);
    assert.ok(Math.abs(ringArea(rings[0], UP) - (s / 2) * r * r * Math.sin((2 * Math.PI) / s)) < 1e-12);
    // The tilted cut is an ellipse: longer than the circle.
    const tilted = section(T.P, T.F, 4, [0, 0.5, 0], [0.3, 1, 0].map((v) => v / Math.hypot(0.3, 1)));
    assert.ok(perimeter(tilted[0]) > perimeter(rings[0]));
  });

  it("leave out open chains, and miss a mesh the plane doesn't reach", () => {
    assert.deepEqual(section(T.P, T.F, 4, [0, 2, 0], UP), []);
    // Half the tube's faces: the cut is an arc, not a ring.
    const half = T.F.filter((_, k) => (Math.floor(k / 4) % s) < s / 2);
    assert.deepEqual(section(T.P, half, 4, [0, 0.5, 0], UP), []);
  });

  it("take a girth round the limb that holds the point, the shortest that does", () => {
    const legs = join(tube(0.07, 48, -0.1), tube(0.06, 48, 0.1));
    const left = girth(legs.P, legs.F, 4, [0, 0.5, 0], UP, [0.1, 0.5, 0]);
    assert.ok(Math.abs(left.length - 2 * Math.PI * 0.06) < 0.001);
    assert.equal(girth(legs.P, legs.F, 4, [0, 0.5, 0], UP, [0, 0.5, 0]), null, "between the legs: neither");
    // A limb in a sleeve: the inner, shorter ring.
    const sleeved = join(tube(0.08), tube(0.05));
    assert.ok(Math.abs(girth(sleeved.P, sleeved.F, 4, [0, 0.5, 0], UP).length - 2 * Math.PI * 0.05) < 0.001);
  });

  it("give a section's area with holes taken out", () => {
    const area = (m) => sectionArea(m.P, m.F, 4, [0, 0.5, 0], UP);
    const disc = (r) => (128 / 2) * r * r * Math.sin((2 * Math.PI) / 128);
    const annulus = join(tube(0.08, 128), tube(0.05, 128));
    assert.ok(Math.abs(area(annulus) - (disc(0.08) - disc(0.05))) < 1e-12);
    const nested = join(tube(0.08, 128), tube(0.05, 128), tube(0.02, 128));
    assert.ok(Math.abs(area(nested) - (disc(0.08) - disc(0.05) + disc(0.02))) < 1e-12, "an island in the hole counts again");
  });
});

describe("anthropometric validation", () => {
  const known = { stature: 1.7 };
  const c = ANSUR2.conditional("female", known);

  it("scores the conditional mean 0 and a known measure 0, one conditional SD as 1", () => {
    const z = zScores(ANSUR2, "female", known, { stature: 1.9, chestcircumference: c.mean.chestcircumference, waistcircumference: c.mean.waistcircumference + c.sd.waistcircumference });
    assert.equal(z.stature, 0);
    assert.ok(Math.abs(z.chestcircumference) < 1e-9);
    assert.ok(Math.abs(z.waistcircumference - 1) < 1e-9);
    assert.deepEqual(outside(z), []);
    assert.deepEqual(outside({ ...z, waistcircumference: -1.5 }), ["waistcircumference"]);
  });

  it("conditions: a long-legged score for a tall body isn't a short one's", () => {
    const leg = ANSUR2.marginal("female", "trochanterionheight").mean;
    const tall = zScores(ANSUR2, "female", { stature: 1.8 }, { trochanterionheight: leg }).trochanterionheight;
    const short = zScores(ANSUR2, "female", { stature: 1.55 }, { trochanterionheight: leg }).trochanterionheight;
    assert.ok(tall < 0 && short > 0);
  });

  it("names the measures an axis moved that it doesn't own", () => {
    const before = { stature: 1.7, waistcircumference: 0.8, chestcircumference: 0.9 };
    assert.deepEqual(dependents(before, { stature: 1.75, waistcircumference: 0.801, chestcircumference: 0.91 }, ["stature"]), ["chestcircumference"]);
  });
});

describe("anatomical validation", () => {
  it("finds nothing wrong with the shipped records", () => {
    assert.deepEqual(recordProblems(), []);
  });

  it("catches a broken record", () => {
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const records = clone(MUSCLE_LIST);
    const comps = clone(COMPARTMENT_LIST);
    const m = records[0];
    m.parts[0].insertion = [];
    m.parts[0].origin[0].at[0] = { lm: "noSuchLandmark" };
    m.relations.push({ kind: "deep-to", of: "noSuchMuscle" });
    m.layer += 5;
    const p = recordProblems(records, comps).join("\n");
    assert.match(p, new RegExp(`${m.id}\\.${m.parts[0].id}: needs an origin and an insertion`));
    assert.match(p, /noSuchLandmark/);
    assert.match(p, /noSuchMuscle: no such record/);
    assert.match(p, new RegExp(`${m.id}: record says .* compartment says`));
    // One muscle in two compartments, and one in none.
    const c2 = clone(COMPARTMENT_LIST);
    c2[1].members[0].push(c2[0].members[0][0]);
    assert.match(recordProblems(MUSCLE_LIST, c2).join("\n"), /in two compartments/);
    const c3 = clone(COMPARTMENT_LIST);
    const gone = c3[0].members[0].shift();
    assert.match(recordProblems(MUSCLE_LIST, c3).join("\n"), new RegExp(`${gone}: in no compartment`));
  });
});

describe("biomechanical validation", () => {
  it("measures a path through its via points", () => {
    assert.equal(pathLength([[0, 0, 0], [3, 4, 0], [3, 4, 12]]), 17);
  });

  it("gives a pulley's radius as its moment arm", () => {
    assert.ok(Math.abs(momentArm((th) => 0.3 - 0.02 * th, 1) - 0.02) < 1e-9);
  });

  it("gives the perpendicular distance across a hinge, negative when the angle lengthens the muscle", () => {
    // From a on one segment to b on the other, the angle θ between them: L² = a² + b² − 2ab cos θ.
    const a = 0.25, b = 0.04;
    for (const th of [0.3, 1, Math.PI / 2, 2.5]) {
      const L = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(th));
      assert.ok(Math.abs(momentArm((t) => Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(t)), th) + (a * b * Math.sin(th)) / L) < 1e-7);
    }
  });

  it("measures volume change, strain and the worst sample", () => {
    assert.ok(Math.abs(volumeChange(100, 103) - 0.03) < 1e-12);
    assert.ok(Math.abs(strain(0.2, 0.19) + 0.05) < 1e-12);
    assert.deepEqual(worst([["a", 0.01], ["b", -0.04], ["c", 0.03]]), { at: "b", value: -0.04 });
    assert.deepEqual(worst([]), { at: null, value: 0 });
  });
});

describe("visual validation sheet", () => {
  // Each exercise frame sits at its rep's extreme (within 10°), for the default body.
  const extremes = { "curl, top": ["elbow", Math.max], "squat, bottom": ["knee", Math.max], "press, start": ["elbow", Math.max], "press, lockout": ["elbow", Math.min], "pull-down, bottom": ["elbow", Math.max] };

  for (const f of SHEET_FRAMES.filter((f) => f.id !== "bind")) {
    it(`frames ${f.name} at its extreme`, () => {
      const m = resolveMotion(MOTIONS[f.id]).motion, cycle = cycleLength(m);
      const [joint, pick] = extremes[f.name];
      const at = (t) => jointAngles(solve(sample(m, t * cycle).pose))[joint][0];
      const all = Array.from({ length: 101 }, (_, i) => at(i / 100));
      assert.ok(Math.abs(at(f.t) - pick(...all)) < 10, `${f.name}: ${joint} ${at(f.t).toFixed(1)}° against ${pick(...all).toFixed(1)}°`);
    });
  }

  it("has the twelve regions and a checklist row for each", () => {
    assert.equal(SHEET_REGIONS.length, 12);
    const rows = checklistTable().split("\n");
    assert.equal(rows.length, 2 + 12);
    for (const row of rows) assert.equal(row.split("|").length, CHECKLIST.length + 4);
    assert.ok(rows[0].includes("contour") && rows[2].startsWith("| head |"));
  });
});
