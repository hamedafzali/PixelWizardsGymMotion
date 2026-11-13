import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LANDMARKS, parseTemplate, quadNormals } from "../dist/anatomy/index.js";
import { placement } from "./placement.mjs";

// The template's landmark vertices are where they should be on the body (F37): on their own region,
// beside the right neighbours, and not on the region next door. Thresholds on the line miss alone passed
// gonion on the neck and metacarpalHead3 on the palm; these checks are anatomical relations instead.

const T = parseTemplate(readFileSync(new URL("../assets/anatomy/hm08-body.bin", import.meta.url)));
const N = quadNormals(T.positions, T.quads);
const MAP = JSON.parse(readFileSync(new URL("../assets/anatomy/hm08-map.json", import.meta.url), "utf8"));
const run = (landmarks) => placement(T, N, { ...MAP, landmarks: { ...MAP.landmarks, ...landmarks } }, LANDMARKS);
const found = (r, kind, name) => r.problems.some((p) => p.kind === kind && p.on.includes(name));

describe("template landmark placement", () => {
  it("every landmark is on its region, beside its neighbours, and off the regions next door", () => {
    const { problems } = run({});
    assert.deepEqual(problems.map((p) => `${p.kind}: ${p.ask}`), []);
  });

  // The Phase 2 review's misplacements, found by eye in the close-ups (sheets 06 and 07), as vertex ids in
  // hm08 before the fixes. Each must be caught again, by the kind of check named.
  const REVIEWED = [
    ["gonionSkinL", 7541, "region", "on the neck behind the jaw (F38)"],
    ["gonionSkinL", 7541, "adjacency", "behind the ear's back edge (F38)"],
    ["gonionSkinL", 7541, "adjacent", "on the neck (F38)"],
    ["zygionSkinL", 7581, "adjacency", "at the back of the ear (F38)"],
    ["acromionSkinL", 8276, "adjacency", "on the deltoid (F36)"],
    ["lateralEpicondyleSkinL", 10047, "adjacency", "on the elbow's front (F31)"],
    ["radialeSkinL", 10013, "adjacency", "proximal of the lateral epicondyle (F31)"],
    ["metacarpalHead3SkinL", 8997, "adjacency", "facing the palm (F31)"],
    ["metacarpalHead3SkinL", 8997, "adjacent", "on the palm (F31)"],
    ["patellaSkinL", 11192, "adjacency", "67 mm above tibiale, on the thigh (F34, F6)"],
    ["heelSkinL", 12915, "adjacency", "on the heel's lateral flank (found at the corrections' visual check)"],
  ];
  for (const [name, v, kind, what] of REVIEWED) {
    it(`catches ${name} ${what} as ${kind}`, () => {
      // The elbow's landmarks were misplaced together (one roll), so they move together; the rest move alone.
      const elbow = { lateralEpicondyleSkinL: 10047, medialEpicondyleSkinL: 10460, radialeSkinL: 10013 };
      const moved = name in elbow ? elbow : { [name]: v };
      assert.ok(found(run(moved), kind, name), `${name} at vertex ${v} passed the ${kind} checks`);
    });
  }

  // Region mismatches and neighbouring regions that the review didn't meet, built from the map's own masks.
  it("catches a landmark moved onto another body region", () => {
    const { regionOf } = run({});
    // The first left-side vertex hm08's skeleton puts in region r.
    const first = (r) => [...Array(T.header.vertices).keys()].find((i) => T.positions[3 * i] > 0 && regionOf(i) === r);
    for (const [name, r] of [["asisSkinL", "thigh"], ["heelSkinL", "shin"], ["metacarpalHead3SkinL", "forearm"], ["zygionSkinL", "neck"], ["acromionSkinL", "neck"]]) {
      assert.ok(found(run({ [name]: first(r) }), "region", name), `${name} on hm08's ${r} passed`);
    }
  });

  it("catches a landmark moved onto the region next door", () => {
    for (const [name, mask] of [["patellaSkinL", "creaseKneeL"], ["olecranonSkinL", "creaseElbowL"], ["medialMalleolusSkinL", "soleL"], ["acromionSkinL", "creaseAxillaL"], ["metacarpalHead3SkinL", "palmL"]]) {
      assert.ok(found(run({ [name]: MAP.masks[mask][0] }), "adjacent", name), `${name} on ${mask} passed`);
    }
  });

  it("catches neighbours swapped", () => {
    const L = MAP.landmarks;
    const swaps = [["lateralMalleolusSkinL", "medialMalleolusSkinL"], ["lateralEpicondyleSkinL", "medialEpicondyleSkinL"], ["fibularHeadSkinL", "tibialTuberositySkinL"], ["zygionSkinL", "gonionSkinL"]];
    for (const [a, b] of swaps) assert.ok(run({ [a]: L[b], [b]: L[a] }).problems.some((p) => p.on.includes(a) || p.on.includes(b)), `${a} and ${b} swapped passed`);
  });
});
