import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, Pace } from "../dist/three/pace.js";

/** The levels reached over `n` frames, each taking `ms(level, k)`. */
const run = (ms, n = 400) => {
  const p = new Pace();
  return Array.from({ length: n }, (_, k) => p.frame(ms(p.level, k)));
};

test("fast frames keep everything, stalls included", () => {
  assert.equal(Math.max(...run((_, k) => (k % 31 === 5 ? 900 : 16.7))), 0);
});

test("slow drawing steps down only as far as it needs to", () => {
  const cost = [45, 32, 16.7, 16.7];
  assert.equal(run((l) => cost[l]).at(-1), 2);
});

test("a very slow device ends at the last level, and reaches it within seconds", () => {
  const p = new Pace();
  let t = 0;
  while (p.level < LEVELS.length - 1) t += [220, 180, 120, 90][p.frame([220, 180, 120, 90][p.level])];
  assert.ok(t < 8000, `${t} ms`);
  for (let k = 0; k < 200; k++) p.frame(90);
  assert.equal(p.level, LEVELS.length - 1);
});

test("a display capped at 30 frames a second gets its quality back, for good", () => {
  const seen = run(() => 33.3);
  assert.equal(seen.at(-1), 0);
  assert.ok(seen.slice(150).every((l) => l === 0));
});

test("frames that come in bursts count as slow", () => {
  assert.equal(run((_, k) => (k % 4 ? 5 : 1500), 200).some((l) => l > 0), true);
});
