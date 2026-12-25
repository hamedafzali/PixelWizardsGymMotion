import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BEND_LIMIT, continuity, foldsOf, REVERSAL_LIMIT, ringsOf } from "../dist/anatomy/index.js";

// The continuity limits themselves, on clean made-up muscles: smooth tubes of 19 elliptical rings square to a line.
// A shape a real muscle has must pass, whatever the number of stations; a creased or pinched one must not.
const AROUND = 24;
/** A tube along `line(t)` in the xy plane; `inward(t)` its half width in the bend's plane, `deep(t)` across it. */
const tube = (line, inward, deep, stations = 19) => {
  const position = [];
  for (let s = 0; s < stations; s++) {
    const t = s / (stations - 1), c = line(t), a = line(Math.max(0, t - 1e-4)), b = line(Math.min(1, t + 1e-4));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    for (let i = 0; i < AROUND; i++) {
      const p = (2 * Math.PI * i) / AROUND, w = inward(t) * Math.cos(p);
      position.push(c[0] + n[0] * w, c[1] + n[1] * w, deep(t) * Math.sin(p));
    }
  }
  const index = [];
  for (let s = 0; s + 1 < stations; s++) for (let i = 0; i < AROUND; i++) {
    const a = s * AROUND + i, b = s * AROUND + ((i + 1) % AROUND);
    index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
  }
  return { position: new Float32Array(position), index: new Uint32Array(index), along: stations, around: AROUND };
};
/** Straight, then round an arc of radius R through `turn`, then straight. */
const round = (before, R, turn, after) => (t) => {
  const d = t * (before + R * turn + after);
  if (d < before) return [0, d];
  const p = Math.min(turn, (d - before) / R), e = Math.max(0, d - before - R * turn);
  return [R * (1 - Math.cos(p)) + e * Math.sin(p), before + R * Math.sin(p) + e * Math.cos(p)];
};
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const of = (m) => continuity(ringsOf(m));
const passes = (c) => !c.pinches.length && c.crease <= BEND_LIMIT && c.bend <= REVERSAL_LIMIT;

describe("the continuity limits, on made-up muscles", () => {
  it("a tendon turning a right angle round a bone passes (obturator internus round the ischium), though it turns over 30° a station", () => {
    const m = tube(round(0.06, 0.012, Math.PI / 2, 0.045), (t) => 0.0025 + 0.008 * ramp(0, 0.2, t) * (1 - ramp(0.3, 0.45, t)), () => 0.004), c = of(m);
    assert.equal(foldsOf(m).selfIntersections, 0);
    assert.ok(c.bend > 30, `turns ${c.bend}°`);
    assert.ok(passes(c), JSON.stringify(c));
  });
  it("the same bend passes or fails alike with more stations", () => {
    for (const [half, ok] of [[0.004, true], [0.018, false]]) for (const n of [19, 37, 73]) {
      const c = of(tube(round(0.06, 0.012, Math.PI / 2, 0.045), () => half, () => half, n));
      assert.equal(c.crease <= BEND_LIMIT, ok, `${half} m thick, ${n} stations: ${c.crease}`);
    }
  });
  it("a thick belly that creases into itself fails, though it turns under 30° a station", () => {
    const c = of(tube(round(0.05, 0.03, Math.PI * 0.8, 0.05), () => 0.05, () => 0.02));
    assert.ok(c.bend < 30, `turns ${c.bend}°`);
    assert.ok(c.crease > BEND_LIMIT, `${c.crease}`);
  });
  it("a line that doubles back fails, however thin", () => {
    const c = of(tube((t) => (t < 0.5 ? [0, t] : [0.01 * (t - 0.5), 1 - t]), () => 0.0005, () => 0.0005));
    assert.ok(c.bend > REVERSAL_LIMIT, `${c.bend}°`);
  });
  it("a pinch counts between two real sections, even one shrunk to nothing, and not beside a tendon's end", () => {
    const pinchAt = (at, r) => of(tube((t) => [0, 0.3 * t], (t) => (Math.abs(t - at / 18) < 1e-6 ? r : 0.02), () => 0.02)).pinches;
    assert.deepEqual(pinchAt(9, 0.01), [9]);
    assert.deepEqual(pinchAt(9, 0.0001), [9]);
    const end = of(tube((t) => [0, 0.3 * t], (t) => [0.0002, 0.0001][Math.round(t * 18)] ?? 0.02, () => 0.02));
    assert.deepEqual(end.pinches, []);
  });
});
