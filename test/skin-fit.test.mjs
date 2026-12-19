import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bodyOf, solve } from "../dist/index.js";
import { anthropometricPose } from "../dist/anatomy/fit.js";
import { parseTemplate, envelopeTarget, fitTemplate } from "../dist/anatomy/index.js";

// The skin-fit spike (DESIGN.md §6.2 steps 1-2, §6.4): opt-in, nothing else calls it.
// Safeguards a and b on the reference body: topology byte-identical, no inverted face.

const T = parseTemplate(readFileSync(new URL("../assets/anatomy/hm08-body.bin", import.meta.url)));
const MAP = JSON.parse(readFileSync(new URL("../assets/anatomy/hm08-map.json", import.meta.url), "utf8"));
const body = bodyOf({});
const sk = solve(anthropometricPose(body), body);
const before = Uint16Array.from(T.quads);
const res = fitTemplate(T, MAP, sk, envelopeTarget(sk), { iterations: 1, levels: [4] });

describe("skin fit, reference body", () => {
  it("keeps the topology: vertex count, quad buffer and order", () => {
    assert.equal(res.positions.length, 3 * T.header.vertices);
    assert.equal(res.report.vertices, 13380);
    assert.equal(res.report.topologyIdentical, true);
    assert.deepEqual(Array.from(T.quads), Array.from(before));
  });
  it("leaves no inverted face and no new self-intersection", () => {
    assert.equal(res.report.inverted, 0);
    assert.equal(res.report.intersections.added, 0);
    assert.ok(res.report.minDet > 0);
  });
  it("moves the template toward the target, never away from the floor state", () => {
    const first = res.report.stages[0].toTarget.mean, last = res.report.stages.at(-1).toTarget.mean;
    assert.ok(last < first);
  });
});
