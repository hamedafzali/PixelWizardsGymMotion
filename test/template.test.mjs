import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { LANDMARKS, meshCheck, parseTemplate, encodeTemplate, quadNormals, quadNeighbours, signedVolume, SOURCES } from "../dist/anatomy/index.js";

// The skin template (DESIGN.md §6.1): hm08's body converted to our units and
// axes, and the map proposed on it by scripts/anatomy/map-template.mjs.

const bytes = readFileSync(new URL("../assets/anatomy/hm08-body.bin", import.meta.url));
const T = parseTemplate(bytes);
const MAP = JSON.parse(readFileSync(new URL("../assets/anatomy/hm08-map.json", import.meta.url), "utf8"));
const P = T.positions, NV = T.header.vertices;
const N = quadNormals(P, T.quads);
const pos = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ALL = Array.from({ length: NV }, (_, i) => i);

describe("template asset", () => {
  it("is hm08's body, from the pinned and verified CC0 source", () => {
    const src = SOURCES["makehuman-hm08"];
    assert.equal(T.header.source.sha256, src.pinned.sha256);
    assert.equal(T.header.source.tag, src.pinned.version);
    assert.equal(T.header.source.licence, "CC0-1.0");
    assert.equal(src.status, "verified");
    assert.equal(src.use, "ship-asset");
    assert.deepEqual([T.header.vertices, T.header.quads], [13380, 13378]);
    assert.equal(T.quads.length, 4 * 13378);
    assert.equal(T.quadUvs.length, T.quads.length);
  });

  it("round-trips through the file format, from a node Buffer too", () => {
    const again = encodeTemplate(T);
    assert.deepEqual(Buffer.from(again), bytes);
    // A Buffer's slice is a view into a shared pool: parsing must copy from the right offset.
    const padded = Buffer.concat([Buffer.alloc(7), bytes]).subarray(7);
    assert.deepEqual(parseTemplate(padded).quads, T.quads);
  });

  it("is valid: indices in range, no degenerate quads, every edge shared by at most two quads, consistently wound", () => {
    let maxU = 0;
    for (const u of T.quadUvs) maxU = Math.max(maxU, u);
    assert.ok(maxU < T.header.uvs);
    const c = meshCheck(P, T.quads, 4);
    assert.deepEqual([c.outOfRange, c.degenerate, c.nonManifold, c.flipped], [0, 0, 0, 0], JSON.stringify(c));
    // The mesh is open only at a few holes (eyes, mouth): border edges are a small fraction.
    assert.ok(c.border / c.edges < 0.02, `${c.border} border edges`);
  });

  it("faces outward, in metres, Y up and +Z front, standing on the floor", () => {
    const vol = signedVolume(P, T.quads, 4);
    // A slim adult of 1.67 m: some 55–75 litres.
    assert.ok(vol > 0.045 && vol < 0.085, `volume ${vol.toFixed(4)} m³ (negative: wound inward)`);
    const ys = ALL.map((i) => P[3 * i + 1]);
    assert.ok(Math.abs(Math.min(...ys)) < 1e-4, "feet on the floor");
    assert.ok(Math.abs(Math.max(...ys) - 1.666) < 0.005, "1.666 m tall");
    const front = ALL.reduce((a, b) => (P[3 * b + 2] > P[3 * a + 2] ? b : a));
    assert.ok(N[3 * front + 2] > 0.5, "the most forward vertex faces forward");
    const J = T.header.joints;
    assert.ok(J["l-shoulder"][0] > 0 && J["r-shoulder"][0] < 0, "the figure's left is +X");
    assert.ok(J["l-toe-1-1"][2] > J["l-ankle"][2], "toes in front of the ankle");
  });
});

describe("template map", () => {
  it("is for this asset", () => {
    assert.equal(MAP.template.sha256, createHash("sha256").update(bytes).digest("hex"));
    assert.equal(MAP.format, 1);
  });

  it("pairs every vertex with its mirror image, within a millimetre, both ways", () => {
    assert.equal(MAP.mirror.length, NV);
    for (const i of ALL) {
      const j = MAP.mirror[i];
      assert.equal(MAP.mirror[j], i, `mirror of ${i} isn't mutual`);
      const p = pos(i), q = pos(j);
      assert.ok(dist([-p[0], p[1], p[2]], q) < 0.001, `vertex ${i} mirrors to ${j} ${(dist([-p[0], p[1], p[2]], q) * 1000).toFixed(2)} mm off`);
    }
  });

  it("places every surface landmark, on both sides, symmetrically", () => {
    for (const l of Object.values(LANDMARKS)) {
      if (l.type !== "surface") continue;
      const names = l.sided ? [`${l.id}L`, `${l.id}R`] : [l.id];
      for (const n of names) assert.ok(Number.isInteger(MAP.landmarks[n]) && MAP.landmarks[n] >= 0 && MAP.landmarks[n] < NV, `${n} unmapped`);
      if (l.sided) assert.equal(MAP.mirror[MAP.landmarks[`${l.id}L`]], MAP.landmarks[`${l.id}R`], `${l.id} not symmetric`);
      else assert.ok(Math.abs(P[3 * MAP.landmarks[l.id]]) < 0.002, `${l.id} off the midline`);
    }
    for (const n of Object.keys(MAP.landmarks)) assert.ok(["cast", "rule", "shape", "feature"].includes(MAP.how[n]), `${n}: how it was found`);
  });

  it("is reviewed: every landmark vertex is listed in `reviewed`, so regeneration keeps it (Phase 2 gate)", () => {
    assert.deepEqual([...MAP.reviewed].sort(), Object.keys(MAP.landmarks).sort());
    assert.match(MAP.status, /^reviewed/);
  });

  it("puts landmarks where carried landmarks meet the skin: within 3 cm of the line, most within 1.2 cm", () => {
    const r = Object.entries(MAP.residual);
    for (const [n, d] of r) assert.ok(d < 0.03, `${n} ${(d * 1000).toFixed(0)} mm off its line`);
    const far = r.filter(([, d]) => d > 0.012).map(([n]) => n);
    assert.ok(far.length <= 4, `far from their lines: ${far.join(", ")}`);
    // Over 12 mm only where hm08's quads are coarser than that: the vertex is a corner of the quad the line crosses.
    assert.deepEqual(far.filter((n) => !MAP.spacing.includes(n)), [], "far from their lines without hm08's spacing to explain it");
  });

  it("keeps the landmarks in anatomical order", () => {
    const y = (n) => P[3 * MAP.landmarks[n] + 1], z = (n) => P[3 * MAP.landmarks[n] + 2], x = (n) => P[3 * MAP.landmarks[n]];
    // The face, top to bottom, and the nose foremost.
    const face = ["vertexSkin", "glabellaSkin", "nasionSkin", "rhinionSkin", "pronasale", "subnasale", "stomion", "pogonionSkin", "mentonSkin"];
    for (let k = 1; k < face.length; k++) assert.ok(y(face[k]) < y(face[k - 1]), `${face[k]} not below ${face[k - 1]}`);
    for (const n of face.slice(1)) if (n !== "pronasale") assert.ok(z("pronasale") >= z(n), `${n} in front of the nose`);
    assert.ok(Math.abs(y("cheilionL") - y("stomion")) < 0.01 && x("cheilionL") > 0.015, "mouth corners beside the stomion");
    // The trunk's front, top to bottom.
    const front = ["sternalAngleSkin", "xiphisternaleSkin", "omphalion", "pubicSymphysisSkin"];
    for (let k = 1; k < front.length; k++) assert.ok(y(front[k]) < y(front[k - 1]), `${front[k]} not below ${front[k - 1]}`);
    assert.ok(y("thelionL") > y("omphalion") && y("thelionL") < y("sternalAngleSkin"), "nipples between the sternal angle and the navel");
    // The limbs, proximal to distal; the back of the body behind the front.
    const leg = ["asisSkinL", "greaterTrochanterSkinL", "patellaSkinL", "tibialTuberositySkinL", "lateralMalleolusSkinL"];
    for (let k = 1; k < leg.length; k++) assert.ok(y(leg[k]) < y(leg[k - 1]), `${leg[k]} not below ${leg[k - 1]}`);
    const arm = ["acromionSkinL", "lateralEpicondyleSkinL", "radialStyloidSkinL", "metacarpalHead3SkinL"];
    for (let k = 1; k < arm.length; k++) assert.ok(y(arm[k]) < y(arm[k - 1]), `${arm[k]} not below ${arm[k - 1]}`);
    for (const [b, f] of [["opisthocranionSkin", "glabellaSkin"], ["cervicaleSkin", "sternalAngleSkin"], ["psisSkinL", "asisSkinL"], ["heelSkinL", "firstMetatarsalHeadSkinL"], ["olecranonSkinL", "radialeSkinL"]]) assert.ok(z(b) < z(f), `${b} not behind ${f}`);
    assert.ok(x("lateralMalleolusSkinL") > x("medialMalleolusSkinL") && x("lateralEpicondyleSkinL") > x("medialEpicondyleSkinL"), "lateral outside medial");
  });

  it("measures closed girths, each consecutive pair sharing a quad, lengths a human's", () => {
    const quadsOf = Array.from({ length: NV }, () => []);
    for (let q = 0; q < T.quads.length; q += 4) for (let k = 0; k < 4; k++) quadsOf[T.quads[q + k]].push(q);
    const share = (a, b) => a === b || quadsOf[a].some((q) => quadsOf[b].includes(q));
    const names = ["neck", "chest", "waist", "hip", ...["thigh", "calf", "ankle", "upperArm", "wrist"].flatMap((g) => [`${g}L`, `${g}R`])];
    for (const n of names) {
      const ring = MAP.loops[n];
      assert.ok(ring?.length >= 12, `${n}: ${ring?.length} vertices`);
      for (let k = 0; k < ring.length; k++) assert.ok(share(ring[k], ring[(k + 1) % ring.length]), `${n} breaks between ${ring[k]} and ${ring[(k + 1) % ring.length]}`);
      let len = 0;
      for (let k = 0; k < ring.length; k++) len += dist(pos(ring[k]), pos(ring[(k + 1) % ring.length]));
      // The ring is the vertices nearest the section, so it zigzags a little across the edge rows (up to ~10% on the
      // oblique limb planes); the girth is the section's own perimeter.
      assert.ok(Math.abs(len - MAP.girth[n]) / MAP.girth[n] < 0.12, `${n}: ring ${len.toFixed(3)} vs section ${MAP.girth[n]}`);
    }
    for (const g of ["thigh", "calf", "ankle", "upperArm", "wrist"]) assert.equal(MAP.girth[`${g}L`], MAP.girth[`${g}R`], `${g} asymmetric`);
    const order = (a, b) => assert.ok(MAP.girth[a] > MAP.girth[b], `${a} not larger than ${b}`);
    order("hip", "waist"); order("thighL", "calfL"); order("calfL", "ankleL"); order("upperArmL", "wristL"); order("chest", "neck");
    // hm08 is slim: within 2.5 SD of ANSUR II women at its stature, except the wrist (below; recorded in the findings).
    for (const [g, z] of Object.entries(MAP.ansur.z.female)) if (g !== "wristL") assert.ok(Math.abs(z) < 2.5, `${g} ${z} SD`);
  });

  it("has every region mask, mirrored side to side", () => {
    const want = ["face", "genital", ...["hand", "foot", "palm", "sole", "nipple", "areola", "creaseElbow", "creaseKnee", "creaseAxilla", "creaseGroin"].flatMap((m) => [`${m}L`, `${m}R`])];
    for (const m of want) assert.ok(MAP.masks[m]?.length > 0, `mask ${m} empty`);
    for (const m of Object.keys(MAP.masks).filter((k) => k.endsWith("L"))) {
      const r = new Set(MAP.masks[`${m.slice(0, -1)}R`]);
      assert.ok(MAP.masks[m].every((i) => r.has(MAP.mirror[i])), `${m} doesn't mirror`);
    }
    const palm = new Set(MAP.masks.handL), sole = new Set(MAP.masks.footL);
    assert.ok(MAP.masks.palmL.every((i) => palm.has(i)) && MAP.masks.soleL.every((i) => sole.has(i)), "palm in hand, sole in foot");
    assert.ok(MAP.masks.soleL.every((i) => P[3 * i + 1] < 0.03), "soles at the floor");
    assert.ok(MAP.masks.nippleL.every((i) => MAP.masks.areolaL.includes(i)), "nipple within the areola");
  });

  it("pairs the facing surfaces of every natural fold, the two sides apart", () => {
    const want = ["crotch", ...["axilla", "elbow", "knee", "breast", "finger23", "finger34", "finger45", "toe12", "toe23", "toe34", "toe45"].flatMap((c) => [`${c}L`, `${c}R`])];
    for (const c of want) {
      const { a, b } = MAP.contacts[c] ?? {};
      assert.ok(a?.length > 0 && b?.length > 0, `contact ${c} has an empty side`);
      const bs = new Set(b);
      assert.ok(!a.some((i) => bs.has(i)), `contact ${c}: a vertex on both sides`);
    }
  });
});
