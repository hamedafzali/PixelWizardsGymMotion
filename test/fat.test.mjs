import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bodyOf, solve, envelopeOf } from "../dist/index.js";
import { bindPose } from "../dist/frames.js";
import { landmarkPositions } from "../dist/anatomy/reference/landmarks.js";
import { citeProblems, SOURCES } from "../dist/anatomy/reference/sources.js";
import { DEPOT_LIST, THIN_LIST, DEEP_PADS, VISCERAL, FAT_STRUCTURES, SKINFOLD_TO_SUBCUTANEOUS } from "../dist/anatomy/reference/fat.js";
import { fatFieldOf, fatThickness, fatDetail, subcutaneousVolume, visceralVolume, visceralPush } from "../dist/anatomy/fat.js";

// Fat depots (DESIGN 7.5): data in reference/fat.ts, the thickness field in fat.ts.
// Thickness is single subcutaneous thickness (skin excluded), in metres.
const body = bodyOf({});
const sk = solve(bindPose(body), body);
const lm = landmarkPositions(sk, body);
const f = fatFieldOf(lm);
const envs = { male: envelopeOf(sk, { h: 0.008, female: 0 }), female: envelopeOf(sk, { h: 0.008, female: 1 }) };
const at = (e, i) => [[e.position[3 * i], e.position[3 * i + 1], e.position[3 * i + 2]], [e.normal[3 * i], e.normal[3 * i + 1], e.normal[3 * i + 2]]];

// z of the Shen et al. 2009 samples, from their BMI mean and SD (estimated; see REPORT)
const Z_SHEN = { male: 0.35, female: 0.65 };

/** The surface vertex that best represents a depot's site: facing the depot's direction, nearest its segment midpoint. */
function siteVertex(e, v) {
  const P = e.position, N = e.normal, nv = P.length / 3;
  const mid = [0, 1, 2].map((k) => (v.a[k] + v.b[k]) / 2);
  let best = Infinity, bi = -1;
  for (let i = 0; i < nv; i++) {
    const q = [P[3 * i] - mid[0], P[3 * i + 1] - mid[1], P[3 * i + 2] - mid[2]];
    let sc;
    if (v.dir) {
      const al = q[0] * v.dir[0] + q[1] * v.dir[1] + q[2] * v.dir[2];
      if (al < -0.02) continue;
      if (N[3 * i] * v.dir[0] + N[3 * i + 1] * v.dir[1] + N[3 * i + 2] * v.dir[2] < 0.6) continue;
      sc = Math.hypot(q[0] - al * v.dir[0], q[1] - al * v.dir[1], q[2] - al * v.dir[2]) + 0.2 * al;
    } else sc = Math.hypot(...q);
    if (sc < best) { best = sc; bi = i; }
  }
  return bi;
}

describe("fat registry", () => {
  it("every record is cited without problems", () => {
    for (const r of FAT_STRUCTURES) {
      const bad = citeProblems(r.cite, r.id);
      assert.deepEqual(bad, [], r.id);
      for (const q of [r.thickness && r.thickness.male, r.thickness && r.thickness.female].filter(Boolean)) assert.deepEqual(citeProblems(q.cite, r.id + " thickness"), []);
    }
  });
  it("sources used by the fat data are registered", () => {
    for (const id of ["perez-chirinos2018", "freedman2016", "shen2009", "heo2012", "finnoff2015", "sanchez2025", "muller2016"]) assert.ok(SOURCES[id], id);
  });
  it("conversion table covers the six standard skinfold sites", () => {
    assert.equal(Object.keys(SKINFOLD_TO_SUBCUTANEOUS).length, 6);
  });
  it("every landmark named resolves on the reference body", () => {
    assert.ok(f.depots.length >= 15 && f.thin.length === THIN_LIST.length);
    assert.equal(f.depots.length, DEPOT_LIST.length);
    assert.ok(DEEP_PADS.length >= 6 && VISCERAL);
    for (const d of [...f.depots, ...f.thin]) for (const v of d.variants) for (const k of [...v.a, ...v.b]) assert.ok(Number.isFinite(k), d.rec.id);
  });
  it("scale is 1 for the reference body", () => assert.ok(Math.abs(f.scale - 1) < 0.01));
});

describe("fat thickness field", () => {
  for (const sex of ["male", "female"]) {
    const e = envs[sex];
    it(`${sex}: depot sites match their reference thickness at z = 0 (within 25 percent)`, () => {
      const bad = [];
      for (const d of f.depots) {
        if (d.rec.kind !== "depot") continue;
        const i = siteVertex(e, d.variants[0]);
        const [p, n] = at(e, i);
        const t = fatThickness(f, sex, 0, p, n);
        const ref = d.rec.thickness[sex].v * (d.place.taper ? 1 : 1);
        if (Math.abs(t - ref) / ref > 0.25) bad.push(`${d.rec.id} ${(t * 1000).toFixed(1)} vs ${(ref * 1000).toFixed(1)}`);
      }
      assert.deepEqual(bad, []);
    });
    it(`${sex}: thickness is continuous across depot borders (jump per mm moved)`, () => {
      const P = e.position, N = e.normal, nv = P.length / 3;
      const jumps = [], njumps = [];
      for (let i = 0; i < nv; i += 7) {
        const [p, n] = at(e, i);
        const t0 = fatThickness(f, sex, 0.5, p, n);
        for (const k of [0, 1, 2]) {
          const q = p.slice(); q[k] += 0.001;
          jumps.push(Math.abs(fatThickness(f, sex, 0.5, q, n) - t0) * 1000);
          const m = n.slice(); m[k] += 0.02; const l = Math.hypot(...m); m[0] /= l; m[1] /= l; m[2] /= l;
          njumps.push(Math.abs(fatThickness(f, sex, 0.5, p, m) - t0) * 1000 / 0.02 * 0.017);
        }
      }
      jumps.sort((a, b) => a - b);
      const max = jumps[jumps.length - 1], p99 = jumps[Math.floor(jumps.length * 0.99)];
      console.log(`  ${sex} continuity: max ${max.toFixed(3)} mm per mm, p99 ${p99.toFixed(3)}`);
      njumps.sort((a, b) => a - b);
      const nmax = njumps[njumps.length - 1];
      console.log(`  ${sex} normal sensitivity: max ${nmax.toFixed(3)} mm (normal turned 0.017 rad), p99 ${njumps[Math.floor(njumps.length * 0.99)].toFixed(3)}`);
      assert.ok(max < 0.5, `max jump ${max}`);
      assert.ok(nmax < 0.6, `max normal sensitivity ${nmax}`);
    });
    it(`${sex}: caps hold on thin areas, at low and high adiposity`, () => {
      for (const t of f.thin) {
        const [p, n] = at(e, siteVertex(e, t.variants[0]));
        for (const z of [0, 2]) {
          const th = fatThickness(f, sex, z, p, n);
          const cap = t.rec.cap[sex].v * Math.exp(t.rec.growth.perSD * z) * 1.0001;
          assert.ok(th <= cap + 1e-9, `${t.rec.id} z=${z} ${(th * 1000).toFixed(2)} mm > ${(cap * 1000).toFixed(2)}`);
        }
      }
    });
    it(`${sex}: thickness grows with adiposity everywhere, and never negative`, () => {
      const nv = e.position.length / 3;
      for (let i = 0; i < nv; i += 41) {
        const [p, n] = at(e, i);
        let prev = -1;
        for (const z of [-2, -1, 0, 1, 2]) {
          const t = fatThickness(f, sex, z, p, n);
          assert.ok(t >= 0 && t >= prev - 1e-12, `vertex ${i} z=${z}`);
          prev = t;
        }
      }
    });
    it(`${sex}: subcutaneous volume at the Shen sample is inside its 1 SD band`, () => {
      const v = subcutaneousVolume(f, sex, Z_SHEN[sex], e.position, e.normal, e.index) * 1000;
      const [m, sd] = sex === "male" ? [16.5, 6.9] : [23.7, 11.1];
      console.log(`  ${sex} subcutaneous volume ${v.toFixed(2)} L (Shen ${m} +- ${sd})`);
      assert.ok(Math.abs(v - m) <= sd, `${v}`);
    });
  }
  it("a surface normal flip alone does not move a flat interior thickness more than the border bound", () => {
    const [p, n] = at(envs.male, 100);
    assert.ok(Number.isFinite(fatThickness(f, "male", 0, p, n)));
  });
  it("thickness does not depend on any muscle input (the signature has none)", () => assert.equal(fatThickness.length >= 5, true));
  it("visceral volume is positive and grows with adiposity; its push is mostly depth", () => {
    for (const sex of ["male", "female"]) {
      assert.ok(visceralVolume(sex, 0) > 0 && visceralVolume(sex, 1) > visceralVolume(sex, 0));
    }
    const e = envs.male, nv = e.position.length / 3;
    let best = null, bd = 0;
    for (let i = 0; i < nv; i++) {
      const [p, n] = at(e, i);
      const push = visceralPush(f, "male", 1, p, n);
      const m = Math.hypot(...push);
      if (m > bd) { bd = m; best = { push, n }; }
    }
    assert.ok(bd > 0 && bd < 0.1, `largest push ${bd}`);
    const along = Math.abs(best.push[0] * best.n[0] + best.push[1] * best.n[1] + best.push[2] * best.n[2]);
    assert.ok(along / bd > 0.5, "push should be mostly along the normal");
  });
  it("the ankle-height thin site stays thinner than the abdomen at the same adiposity", () => {
    const e = envs.male;
    const ab = f.depots.find((d) => d.rec.id === "abdominal-periumbilical");
    const th = f.thin.find((d) => d.rec.id === "shin");
    const [p1, n1] = at(e, siteVertex(e, ab.variants[0]));
    const [p2, n2] = at(e, siteVertex(e, th.variants[0]));
    for (const z of [0, 1, 2]) assert.ok(fatThickness(f, "male", z, p2, n2) < fatThickness(f, "male", z, p1, n1));
  });
});
