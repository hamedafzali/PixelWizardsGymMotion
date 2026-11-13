// Builds the skin template asset from MakeHuman's base mesh hm08 (DESIGN.md
// §6.1): fetch and verify, keep the body, convert, find the joint centres,
// write. The source file is not committed; its checksum is pinned in
// src/anatomy/reference/sources.ts ("makehuman-hm08").
//
//   npm run build && node scripts/anatomy/import-template.mjs [base.obj]
//
// With no path it fetches base.obj from the pinned tag. Writes
// assets/anatomy/hm08-body.bin. The OBJ is read as text and never executed.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { encodeTemplate, parseTemplate } from "../../dist/anatomy/template.js";
import { SOURCES } from "../../dist/anatomy/reference/sources.js";

const OUT = new URL("../../assets/anatomy/hm08-body.bin", import.meta.url);
const src = SOURCES["makehuman-hm08"];
const REPO = "makehumancommunity/makehuman";
const BODY = { vertices: 13380, quads: 13378 }; // DESIGN.md §0, checked

// 1. Fetch and verify.
const path = process.argv[2];
const bytes = path ? readFileSync(path) : Buffer.from(await (await fetch(`https://raw.githubusercontent.com/${REPO}/${src.pinned.version}/${src.pinned.file}`)).arrayBuffer());
const sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== src.pinned.sha256) throw new Error(`base.obj sha256 ${sha} doesn't match the registry's ${src.pinned.sha256}`);
const text = bytes.toString("utf8");
if (!/released as CC0/.test(text.slice(0, 2000))) throw new Error("base.obj: the CC0 notice is missing from the header");

// 2. Extract: the body group's quads and the UVs they use; joint helper groups' vertices.
const v = [], vt = [], groupVerts = new Map(), bodyQuads = [], bodyQuadUvs = [];
let group = null;
for (const line of text.split("\n")) {
  if (line.startsWith("v ")) v.push(line.slice(2).trim().split(/\s+/).map(Number));
  else if (line.startsWith("vt ")) vt.push(line.slice(3).trim().split(/\s+/).map(Number));
  else if (line.startsWith("g ")) group = line.slice(2).trim();
  else if (line.startsWith("f ")) {
    const corners = line.slice(2).trim().split(/\s+/).map((c) => c.split("/").map((n) => Number(n) - 1));
    if (group === "body") {
      if (corners.length !== 4) throw new Error(`body face with ${corners.length} corners`);
      bodyQuads.push(...corners.map((c) => c[0]));
      bodyQuadUvs.push(...corners.map((c) => c[1]));
    } else if (group?.startsWith("joint-")) {
      const s = groupVerts.get(group) ?? new Set();
      corners.forEach((c) => s.add(c[0]));
      groupVerts.set(group, s);
    }
  }
}
const nQ = bodyQuads.length / 4;
const maxV = Math.max(...bodyQuads);
if (nQ !== BODY.quads || maxV !== BODY.vertices - 1 || new Set(bodyQuads).size !== BODY.vertices) throw new Error(`body: ${nQ} quads, vertices up to ${maxV}; expected ${BODY.quads} and ${BODY.vertices}`);
const uvIds = [...new Set(bodyQuadUvs)].sort((a, b) => a - b);
const uvIndex = new Map(uvIds.map((u, i) => [u, i]));

// 3. Convert: decimetres to metres; the axes already match ours (Y up, +Z front,
// +X the figure's left: the left joints have x > 0). Feet on the floor, the
// pelvis joint over the origin.
const scale = 0.1;
const centroid = (ids) => [0, 1, 2].map((k) => [...ids].reduce((a, i) => a + v[i][k], 0) / ids.size);
const pelvis = centroid(groupVerts.get("joint-pelvis"));
const floor = Math.min(...Array.from({ length: BODY.vertices }, (_, i) => v[i][1]));
const translate = [-pelvis[0] * scale, -floor * scale, -pelvis[2] * scale];
const conv = (p) => p.map((x, k) => Math.round((x * scale + translate[k]) * 1e6) / 1e6);
if (centroid(groupVerts.get("joint-l-shoulder"))[0] <= 0) throw new Error("left joints are not at +x: axes differ from what was checked");

const positions = new Float32Array(BODY.vertices * 3);
for (let i = 0; i < BODY.vertices; i++) positions.set(conv(v[i]), 3 * i);
const uvs = new Float32Array(uvIds.length * 2);
uvIds.forEach((u, i) => uvs.set(vt[u].slice(0, 2), 2 * i));

// 4. Joint centres, from every joint-* helper group.
const joints = Object.fromEntries([...groupVerts].sort(([a], [b]) => a.localeCompare(b)).map(([g, ids]) => [g.slice("joint-".length), conv(centroid(ids)).map((x) => Math.round(x * 1e4) / 1e4)]));

// 5. Write.
const header = {
  format: 1,
  source: { repo: REPO, tag: src.pinned.version, file: src.pinned.file, sha256: sha, licence: src.licence, notice: "MakeHuman base mesh hm08, released as CC0 in September 2020 by Data Collection AB, Joel Palmius and Jonas Hauquier. Body group only, converted to metres." },
  vertices: BODY.vertices, quads: nQ, uvs: uvIds.length,
  transform: { scale, translate: translate.map((x) => Math.round(x * 1e6) / 1e6) },
  joints,
};
const out = encodeTemplate({ header, positions, quads: Uint16Array.from(bodyQuads), uvs, quadUvs: Uint16Array.from(bodyQuadUvs.map((u) => uvIndex.get(u))) });
parseTemplate(out); // round trip
mkdirSync(new URL(".", OUT), { recursive: true });
writeFileSync(OUT, out);
const h = Math.max(...Array.from({ length: BODY.vertices }, (_, i) => positions[3 * i + 1]));
console.log(`wrote ${OUT.pathname}: ${BODY.vertices} vertices, ${nQ} quads, ${uvIds.length} uvs, ${Object.keys(joints).length} joints, ${(out.length / 1024).toFixed(0)} KB, height ${h.toFixed(3)} m`);
console.log(`sha256 ${createHash("sha256").update(out).digest("hex")}`);
