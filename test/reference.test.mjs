import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANSUR2 } from "../dist/anatomy/reference/populations/ansur2.js";
import { MEASURES, MEASURE_IDS } from "../dist/anatomy/reference/populations/measures.js";
import { resolve } from "../dist/anatomy/reference/populations/population.js";
import { citeProblems, coverage, REGISTRY, registryProblems, releaseBlockers } from "../dist/anatomy/reference/sources.js";

// The reference-data foundation (DESIGN.md §8.2, §9): the source registry and
// its rules, and the population model the skeleton's proportions come from.

describe("source registry", () => {
  it("every source has a citation, url and licence; shipped assets are verified and pinned", () => {
    assert.deepEqual(registryProblems(), []);
  });

  it("every source shipped as data or an asset is credited in NOTICE.md", () => {
    const notice = readFileSync(new URL("../NOTICE.md", import.meta.url), "utf8");
    // ship-asset sources, and ship-numbers sources whose numbers are already shipped (the population data).
    const shipped = Object.entries(REGISTRY).filter(([, s]) => s.use === "ship-asset").map(([id]) => id).concat(ANSUR2.source.filter((id) => REGISTRY[id].status !== "to-verify"));
    for (const id of shipped) assert.match(notice, new RegExp(`\\*\\*${id}\\*\\*`), `${id} missing from NOTICE.md`);
  });

  it("the rules catch bad citations", () => {
    assert.deepEqual(citeProblems([{ src: "ansur2", basis: "measured" }], "ok"), []);
    assert.deepEqual(citeProblems([{ src: "authored", basis: "estimated", note: "between the two literature values" }], "ok"), []);
    const bad = (cites) => citeProblems(cites, "x").length;
    assert.equal(bad([]), 1, "no citation");
    assert.equal(bad(undefined), 1, "no citation");
    assert.equal(bad([{ src: "nowhere", basis: "derived" }]), 1, "unregistered source");
    assert.equal(bad([{ src: "complete-anatomy", basis: "estimated" }]), 1, "view-only");
    assert.equal(bad([{ src: "bodyparts3d", basis: "derived" }]), 1, "reference-only can't ship a value");
    assert.equal(REGISTRY.handsfield2014.status, "to-verify");
    assert.equal(bad([{ src: "handsfield2014", basis: "measured" }]), 1, "measured from an unverified source");
    assert.equal(bad([{ src: "authored", basis: "derived" }]), 1, "authored must be an estimate");
    assert.equal(bad([{ src: "authored", basis: "estimated" }]), 1, "authored estimate needs a note");
  });

  it("registers the Visible Human lower-limb dataset as reference-only, CC BY 4.0", () => {
    const s = REGISTRY["vh-lower-limb-du"];
    assert.equal(s.use, "reference-only");
    assert.equal(s.licence, "CC-BY-4.0");
    assert.equal(s.doi, "10.56902/COB.vh.2022.2");
    assert.equal(citeProblems([{ src: "vh-lower-limb-du", basis: "derived" }], "x").length, 1, "no shipped value may rest on it");
    assert.deepEqual(registryProblems().filter((p) => p.includes("vh-lower-limb-du")), []);
  });

  it("counts how much is still estimated", () => {
    assert.deepEqual(coverage([{ src: "ansur2", basis: "measured" }, { src: "authored", basis: "estimated" }, { src: "ward2009", basis: "estimated" }]), { measured: 1, derived: 0, estimated: 2 });
  });
});

describe("release blocks", () => {
  it("no source is release-blocked now (F15)", () => {
    // The Rajagopal model's licence was read on 2026-12-24 (MIT, in NOTICE.md) and the owner cleared its block.
    assert.deepEqual(Object.keys(REGISTRY).filter((id) => REGISTRY[id].blocked), []);
  });

  it("reports a cited source that is blocked, and only that one", () => {
    const source = REGISTRY.ward2009, cites = [{ src: "ansur2", basis: "measured" }, { src: "ward2009", basis: "derived" }];
    assert.deepEqual(releaseBlockers(cites), []);
    source.blocked = "for this test";
    try {
      assert.deepEqual(releaseBlockers(cites), ["ward2009"]);
    } finally {
      delete source.blocked;
    }
  });
});

describe("notice", () => {
  it("keeps the credits and the licence that numbers in the git history need", () => {
    const notice = readFileSync(new URL("../NOTICE.md", import.meta.url), "utf8");
    for (const id of ["miller2024", "ward2009", "opensim-arm26", "opensim-rajagopal2016"]) assert.match(notice, new RegExp(`\\*\\*${id}\\*\\*`));
    assert.match(notice, /Copyright \(c\) 2015, Stanford University/);
    assert.match(notice, /The above copyright notice and this permission notice shall be included/);
  });
});

describe("ANSUR II population", () => {
  const SEXES = ["male", "female"];

  it("is the published sample, with its caveats stated", () => {
    assert.deepEqual(ANSUR2.n, { male: 4082, female: 1986 });
    assert.deepEqual(ANSUR2.ageRange, [17, 58]);
    assert.ok(ANSUR2.caveats.some((c) => /NHANES/.test(c)), "says heavy bodies need another population");
    assert.deepEqual([...ANSUR2.measures], MEASURE_IDS);
  });

  it("has the published means in SI units", () => {
    // ANSUR II summary statistics: stature 1756 mm (men), 1629 mm (women); body mass 85.5 kg and 67.8 kg.
    const near = (sex, m, v, tol) => assert.ok(Math.abs(ANSUR2.marginal(sex, m).mean - v) < tol, `${sex} ${m} ${ANSUR2.marginal(sex, m).mean} vs ${v}`);
    near("male", "stature", 1.756, 0.002);
    near("female", "stature", 1.629, 0.002);
    near("male", "weightkg", 85.5, 0.5);
    near("female", "weightkg", 67.8, 0.5);
    for (const sex of SEXES) for (const m of MEASURE_IDS) {
      const { mean, sd } = ANSUR2.marginal(sex, m);
      if (MEASURES[m].unit === "m") assert.ok(mean > 0.02 && mean < 2.2 && sd > 0 && sd < 0.15, `${sex} ${m} ${mean} ± ${sd}`);
    }
  });

  it("has a valid correlation matrix", () => {
    for (const sex of SEXES) for (const a of MEASURE_IDS) {
      assert.equal(ANSUR2.correlation(sex, a, a), 1);
      for (const b of MEASURE_IDS) {
        const r = ANSUR2.correlation(sex, a, b);
        assert.ok(r >= -1 && r <= 1 && r === ANSUR2.correlation(sex, b, a));
      }
    }
    // Stature and its landmark heights move together; stature and wrist girth much less.
    assert.ok(ANSUR2.correlation("male", "stature", "acromialheight") > 0.95);
    assert.ok(ANSUR2.correlation("male", "stature", "wristcircumference") < 0.5);
  });

  it("conditions exactly: one known measure gives the regression line", () => {
    for (const sex of SEXES) {
      const s = ANSUR2.marginal(sex, "stature"), x = s.mean + 1.5 * s.sd;
      const c = ANSUR2.conditional(sex, { stature: x });
      assert.equal(c.mean.stature, x);
      assert.equal(c.sd.stature, 0);
      assert.equal(c.free.length, MEASURE_IDS.length - 1);
      for (const m of ["acromialheight", "biacromialbreadth", "acromionradialelength", "footlength"]) {
        const u = ANSUR2.marginal(sex, m), r = ANSUR2.correlation(sex, "stature", m);
        assert.ok(Math.abs(c.mean[m] - (u.mean + (r * u.sd * (x - s.mean)) / s.sd)) < 1e-9, m);
        assert.ok(Math.abs(c.sd[m] - u.sd * Math.sqrt(1 - r * r)) < 1e-9, m);
      }
    }
  });

  it("conditioning at the means changes nothing, and knowing more never widens the spread", () => {
    for (const sex of SEXES) {
      const at = Object.fromEntries(["stature", "biacromialbreadth", "bicristalbreadth"].map((m) => [m, ANSUR2.marginal(sex, m).mean]));
      const c = ANSUR2.conditional(sex, at), one = ANSUR2.conditional(sex, { stature: at.stature });
      for (const m of MEASURE_IDS) {
        assert.ok(Math.abs(c.mean[m] - ANSUR2.marginal(sex, m).mean) < 1e-9 * Math.max(1, c.mean[m]), m);
        assert.ok(c.sd[m] <= one.sd[m] + 1e-12 && one.sd[m] <= ANSUR2.marginal(sex, m).sd + 1e-12, m);
      }
    }
  });

  it("the conditional covariance is symmetric and positive semi-definite", () => {
    const c = ANSUR2.conditional("female", { stature: 1.7, weightkg: 70 });
    const n = c.free.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) assert.equal(c.cov[i][j], c.cov[j][i]);
    // xᵀ C x ≥ 0 for a spread of probe vectors.
    for (let t = 1; t <= 20; t++) {
      const x = Array.from({ length: n }, (_, i) => Math.sin(t * (i + 1) * 0.7));
      let s = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += x[i] * c.cov[i][j] * x[j];
      assert.ok(s > -1e-9, `quadratic form ${s}`);
    }
  });

  it("taller bodies get longer bones by the population's correlations, not by a global scale", () => {
    const short = ANSUR2.conditional("male", { stature: 1.65 }).mean, tall = ANSUR2.conditional("male", { stature: 1.9 }).mean;
    const ratio = (m) => tall[m] / short[m];
    // Lengths follow stature closely; breadths and the head much less (a global scale would give 1.9/1.65 for all).
    assert.ok(ratio("acromialheight") > 1.13 && ratio("trochanterionheight") > 1.13);
    assert.ok(ratio("biacromialbreadth") < 1.1 && ratio("headcircumference") < 1.04, "global scale would be 1.15");
  });

  it("resolves z-scores in order into one coherent set", () => {
    const base = resolve(ANSUR2, "male", { stature: 1.78 });
    assert.deepEqual(base, ANSUR2.conditional("male", { stature: 1.78 }).mean);
    const broad = resolve(ANSUR2, "male", { stature: 1.78 }, { biacromialbreadth: 2 });
    const c = ANSUR2.conditional("male", { stature: 1.78 });
    assert.ok(Math.abs(broad.biacromialbreadth - (c.mean.biacromialbreadth + 2 * c.sd.biacromialbreadth)) < 1e-12);
    assert.equal(broad.stature, 1.78);
    assert.ok(broad.bideltoidbreadth > base.bideltoidbreadth, "correlated breadths follow");
  });

  it("men and women differ in proportion, not just in size", () => {
    // At equal stature women have narrower shoulders and relatively broader hips (DESIGN.md §8.4).
    const m = ANSUR2.conditional("male", { stature: 1.7 }).mean, f = ANSUR2.conditional("female", { stature: 1.7 }).mean;
    assert.ok(f.biacromialbreadth < m.biacromialbreadth - 0.01);
    assert.ok(f.hipbreadth / f.biacromialbreadth > m.hipbreadth / m.biacromialbreadth + 0.05);
  });
});
