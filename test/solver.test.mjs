import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BODY, bodyOf, centreOfMass, goalResiduals, jointAngles, RANGES, siteOf, solve, solveBody } from "../dist/index.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const STANDING = {
  pelvis: [0, 0.967, 0],
  torso: [0, 0, 0],
  hands: [
    [0.22, 1.2, 0.36],
    [-0.22, 1.2, 0.36],
  ],
  feet: [
    [0.13, 0.08, 0],
    [-0.13, 0.08, 0],
  ],
  toes: [
    [0.139, 0, 0.99],
    [-0.139, 0, 0.99],
  ],
};
const floor = ["soleL", "soleR"].map((site) => ({ kind: "surface", site, at: [0, 0, 0], normal: [0, 1, 0] }));

describe("whole-body solver", () => {
  it("sits a body on a surface and puts a site at a point", () => {
    const seat = { kind: "surface", site: "seat", at: [0, 0.45, 0], normal: [0, 1, 0] };
    const back = { kind: "point", site: "upperBack", at: [0, 0.852, -0.27] };
    const seed = { ...STANDING, pelvis: [0, 0.55, 0], torso: [-10, 0, 0], feet: [[0.14, 0.08, 0.45], [-0.14, 0.08, 0.45]] };
    const pose = solveBody({ body: BODY, seed, goals: [seat, back, ...floor] });
    const sk = solve(pose);
    assert.ok(Math.abs(dot(sub(siteOf(sk, "seat").at, seat.at), seat.normal)) < 0.003);
    assert.ok(Math.hypot(...sub(siteOf(sk, "upperBack").at, back.at)) < 0.003);
    assert.ok(pose.torso[0] < -20, `it leans back to the pad, ${pose.torso[0]}°`);
    for (const r of goalResiduals(sk, [seat, back, ...floor])) assert.ok(Math.abs(r) < 0.003);
  });

  it("keeps a leaning body's weight over its feet", () => {
    // Leaning well forward with nothing to hold, it must push its hips back.
    const seed = { ...STANDING, torso: [40, 0, 0] };
    const free = solve(solveBody({ body: BODY, seed, goals: floor }));
    const balanced = solve(solveBody({ body: BODY, seed, goals: [...floor, { kind: "balance", slack: 0.02 }] }));
    const ahead = (sk) => centreOfMass(sk)[2] - mix(mix(sk.ankle[0], sk.toe[0], 0.2), mix(sk.ankle[1], sk.toe[1], 0.2), 0.5)[2];
    assert.ok(ahead(free) > 0.05, `unbalanced it falls forward ${ahead(free)}`);
    assert.ok(Math.abs(ahead(balanced)) < 0.025, `balanced its weight is ${ahead(balanced)} m off the middle of the feet`);
    assert.ok(balanced.pelvis[2] < free.pelvis[2] - 0.03, "it pushes its hips back");
  });

  it("keeps the joints inside their range", () => {
    // Feet pulled up near the hips: the knees would fold past what they can.
    const seed = { ...STANDING, pelvis: [0, 0.5, 0], torso: [-30, 0, 0], feet: [[0.15, 0.85, 0.2], [-0.15, 0.85, 0.2]], toes: [[0, 0.74, -0.67], [0, 0.74, -0.67]] };
    const seat = { kind: "surface", site: "seat", at: [0, 0.426, 0], normal: [0, 1, 0] };
    const past = (sk) => {
      const a = jointAngles(sk);
      let worst = -Infinity;
      for (const k of Object.keys(RANGES)) for (const v of a[k]) if (!Number.isNaN(v)) worst = Math.max(worst, v - RANGES[k][1], RANGES[k][0] - v);
      return worst;
    };
    const free = solve(solveBody({ body: BODY, seed, goals: [seat] }));
    const limited = solve(solveBody({ body: BODY, seed, goals: [seat, { kind: "limits" }] }));
    assert.ok(past(free) > 0, "the seed is past a joint's range");
    // The straight arms sit at the elbow's limit, so "inside" is to within a hair.
    assert.ok(past(free) > 20 && past(limited) < 0.5, `with limits every joint is inside its range, ${past(limited)}°`);
  });

  it("moves free hands to their goals and leans to reach", () => {
    const at = [0.2, 1.3, 0.75];
    const body = bodyOf({ height: 1.6 });
    const hands = solve(solveBody({ body, seed: STANDING, freeHands: true, goals: [...floor, { kind: "point", site: "gripL", at }] }), body);
    assert.ok(Math.hypot(...sub(siteOf(hands, "gripL").at, at)) < 0.01);
    // A handle out of reach of planted, balanced feet: the reach goal leans
    // the trunk towards it, the hips going back.
    const far = { ...STANDING, hands: [[0.2, 1.1, 0.8], [-0.2, 1.1, 0.8]] };
    const planted = ["soleL", "soleR"].map((site) => ({ kind: "point", site, at: siteOf(solve(STANDING), site).at }));
    const reached = solveBody({ body: BODY, seed: far, goals: [...planted, { kind: "balance" }, { kind: "reach" }] });
    const sk = solve(reached);
    assert.ok(reached.torso[0] > 30 && reached.pelvis[2] < -0.05, `it leans ${reached.torso[0]}°`);
    for (const i of [0, 1]) assert.ok(Math.hypot(...sub(sk.hand[i], far.hands[i])) < 0.005, "the hands reach the handle");
  });
});
