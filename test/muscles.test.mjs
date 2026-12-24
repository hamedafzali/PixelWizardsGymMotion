import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindPose, boneFrames } from "../dist/frames.js";
import { bodyOf, layerOf, solve } from "../dist/index.js";
import { field } from "../dist/sdf.js";
import { boneIndex, onBone } from "../dist/anatomy/layer.js";
import { MUSCLES as GROUPS } from "../dist/muscles.js";
import { REGIONS } from "../dist/anatomy/reference/schema.js";
import { citeProblems, coverage, REGISTRY, releaseBlockers } from "../dist/anatomy/reference/sources.js";
import { MUSCLE_LIST, MUSCLES } from "../dist/anatomy/reference/muscles/index.js";
import { COMPARTMENT_LIST, COMPARTMENTS } from "../dist/anatomy/reference/compartments.js";
import { atProblems, attachmentPoints, attachmentsOf, refPoint } from "../dist/anatomy/muscle/attachments.js";

// The muscle records (DESIGN.md §3) and compartments (§4.4), Phase 2: data
// only. These hold the records to their rules — landmarks that exist, sources
// that may be cited, neighbours that exist, layers that agree with the
// compartments — and put every attachment on its bone.

const NUMBERS = ["fibreLength", "pennation", "pcsa", "volume", "maxForce"];
const parts = MUSCLE_LIST.flatMap((m) => m.parts.map((p) => ({ m, p })));
const quantities = (o) => NUMBERS.filter((k) => o[k]).map((k) => [k, o[k]]);

describe("muscle records", () => {
  it("cover the six Phase 2 regions, with unique ids", () => {
    assert.equal(Object.keys(MUSCLES).length, MUSCLE_LIST.length, "duplicate ids");
    for (const r of ["shoulder", "chest", "back", "arm", "hip", "thigh"]) assert.ok(MUSCLE_LIST.some((m) => m.region === r), `no records in ${r}`);
    for (const m of MUSCLE_LIST) {
      assert.equal(m.kind, "muscle");
      assert.ok(REGIONS.includes(m.region), `${m.id}: region ${m.region}`);
      assert.match(m.id, /^[a-z]+(-[a-z]+)*$/, `${m.id}: id style`);
      assert.ok(m.parts.length > 0, `${m.id}: no parts`);
      assert.equal(new Set(m.parts.map((p) => p.id)).size, m.parts.length, `${m.id}: duplicate part ids`);
    }
  });

  it("attach to bony landmarks on the attachment's own bone, with the right number of points", () => {
    const problems = [];
    for (const m of MUSCLE_LIST)
      for (const { label, a } of attachmentsOf(m)) {
        a.at.forEach((at, i) => problems.push(...atProblems(at, a.bone, `${label}#${i}`)));
        const n = a.at.length;
        if (a.kind === "point" ? n !== 1 : a.kind === "line" ? n < 2 : n < 3) problems.push(`${label}: a ${a.kind} with ${n} point(s)`);
        if (!a.note) problems.push(`${label}: no description`);
      }
    for (const { m, p } of parts) if (!p.origin.length || !p.insertion.length) problems.push(`${m.id}.${p.id}: needs an origin and an insertion`);
    assert.deepEqual(problems, []);
  });

  it("put every attachment on its bone: fleshy and tendinous within 8 mm, aponeuroses within 25 mm", () => {
    const body = bodyOf({});
    const sk = solve(bindPose(body), body);
    const frames = boneFrames(sk);
    const L = layerOf("skeleton", sk, body);
    const far = [];
    for (const m of MUSCLE_LIST)
      for (const { label, a } of attachmentsOf(m)) {
        const fi = boneIndex(a.bone, 0);
        const idx = L.bone.map((b, i) => (b === fi && L.tissue[i] === "bone" ? i : -1)).filter((i) => i >= 0);
        assert.ok(idx.length, `${label}: no bone shapes on ${a.bone}`);
        const limit = a.tissue === "aponeurosis" ? 0.025 : 0.008;
        a.at.forEach((at, i) => {
          const d = field(L.prims, idx, ...onBone(frames, a.bone, 0, refPoint(at), body));
          if (Math.abs(d) > limit) far.push(`${label}#${i} ${(d * 1000).toFixed(1)} mm`);
        });
      }
    assert.deepEqual(far, []);
  });

  it("place attachments symmetrically on the two sides and stretch them with the body", () => {
    const body = bodyOf({});
    const sk = solve(bindPose(body), body);
    const tall = bodyOf({ height: 1.95 });
    const skT = solve(bindPose(tall), tall);
    for (const m of MUSCLE_LIST)
      for (const { label, a } of attachmentsOf(m)) {
        const [l, r] = [attachmentPoints(a, sk, 0), attachmentPoints(a, sk, 1)];
        l.forEach((p, i) => {
          assert.ok(Math.abs(p[0] + r[i][0]) < 1e-6 && Math.abs(p[1] - r[i][1]) < 1e-6 && Math.abs(p[2] - r[i][2]) < 1e-6, `${label}#${i}: sides not mirrored`);
        });
        for (const p of attachmentPoints(a, skT, 0)) assert.ok(p.every(Number.isFinite), `${label}: not finite on a tall body`);
      }
  });

  it("name neighbours that exist, and never themselves", () => {
    const bad = [];
    for (const m of MUSCLE_LIST)
      for (const r of m.relations) {
        const other = r.kind === "deep-to" ? r.of : r.with;
        if (!MUSCLES[other]) bad.push(`${m.id} ${r.kind} ${other}: no such record`);
        if (other === m.id) bad.push(`${m.id} relates to itself`);
      }
    assert.deepEqual(bad, []);
  });

  it("are deep to muscles in the same compartment only when their layer is lower", () => {
    const bad = [];
    for (const m of MUSCLE_LIST)
      for (const r of m.relations) {
        const o = r.kind === "deep-to" && MUSCLES[r.of];
        if (o && o.compartment === m.compartment && !(m.layer < o.layer)) bad.push(`${m.id} (layer ${m.layer}) deep to ${o.id} (layer ${o.layer})`);
      }
    assert.deepEqual(bad, []);
  });

  it("act on known joints, with parts that exist, and highlight known motion groups", () => {
    const bad = [];
    for (const m of MUSCLE_LIST) {
      const ids = new Set(m.parts.map((p) => p.id));
      if (m.activation.group !== null && !GROUPS.includes(m.activation.group)) bad.push(`${m.id}: group ${m.activation.group}`);
      for (const p of m.parts) if (p.group && !GROUPS.includes(p.group)) bad.push(`${m.id}.${p.id}: group ${p.group}`);
      assert.ok(m.activation.actions.some((a) => a.role === "prime") || m.activation.actions.length > 0, `${m.id}: no actions`);
      for (const a of m.activation.actions) for (const id of a.parts ?? []) if (!ids.has(id)) bad.push(`${m.id}: action on unknown part ${id}`);
    }
    assert.deepEqual(bad, []);
  });

  it("cite sources the registry allows, for the record, its attachments and every number", () => {
    const problems = [];
    for (const m of MUSCLE_LIST) {
      problems.push(...citeProblems(m.cite, m.id));
      for (const { label, a } of attachmentsOf(m)) if (a.cite) problems.push(...citeProblems(a.cite, label));
      for (const [k, q] of [...m.parts.flatMap((p) => quantities(p).map(([k, q]) => [`${p.id}.${k}`, q])), ...quantities(m.whole ?? {})]) {
        problems.push(...citeProblems(q.cite, `${m.id}.${k}`));
        if (!Number.isFinite(q.v) || q.v < 0 || (q.v === 0 && k.split(".").at(-1) !== "pennation")) problems.push(`${m.id}.${k}: value ${q.v}`);
      }
    }
    assert.deepEqual(problems, []);
  });

  it("keep numbers in plausible ranges and units", () => {
    const unit = { fibreLength: "m", pennation: "deg", maxForce: "N", pcsa: "cm2", volume: "cm3" };
    const range = { fibreLength: [0.02, 0.5], pennation: [0, 35], maxForce: [50, 6000] };
    for (const { m, p } of [...parts, ...MUSCLE_LIST.filter((m) => m.whole).map((m) => ({ m, p: { id: "whole", ...m.whole } }))])
      for (const [k, q] of quantities(p)) {
        assert.equal(q.unit, unit[k], `${m.id}.${p.id}.${k}: unit`);
        if (range[k]) assert.ok(q.v >= range[k][0] && q.v <= range[k][1], `${m.id}.${p.id}.${k} = ${q.v} outside ${range[k]}`);
      }
  });

  it("share a group's volume by measured masses: a derivation for parts of the group, an estimate otherwise (F15)", () => {
    const [ps, il] = ["psoas", "iliacus"].map((id) => MUSCLES.iliopsoas.parts.find((p) => p.id === id));
    assert.ok(Math.abs(ps.volume.v + il.volume.v - 631) < 0.11, "psoas and iliacus make up Miller's iliopsoas");
    assert.ok(Math.abs(ps.volume.v / il.volume.v - 97.7 / 113.7) < 1e-3, "in Ward's mass ratio");
    assert.ok(ps.volume.cite.every((c) => c.basis === "derived"), "a share of a measured whole is derived");
    for (const id of ["adductor-longus", "adductor-brevis"]) {
      const v = MUSCLES[id].parts[0].volume;
      assert.ok(v.cite.every((c) => c.basis === "estimated") && v.cite.some((c) => /PENDING/.test(c.note ?? "")), `${id}: an estimate, flagged pending`);
    }
    const gm = MUSCLES["gluteus-maximus"].whole;
    assert.equal(gm.volume.v, 1344);
    for (const q of [gm.volume, gm.fibreLength, gm.pennation]) assert.ok(q.cite.every((c) => c.basis === "measured" && REGISTRY[c.src].status === "in-hand"), "a measured number from an in-hand source");
  });

  it("report what numbers are present and what is still missing", () => {
    const have = Object.fromEntries(NUMBERS.map((k) => [k, parts.filter(({ m, p }) => p[k] || m.whole?.[k]).length]));
    const cites = MUSCLE_LIST.flatMap((m) => [...m.cite, ...m.parts.flatMap((p) => quantities(p).flatMap(([, q]) => q.cite)), ...quantities(m.whole ?? {}).flatMap(([, q]) => q.cite)]);
    const missing = parts.filter(({ m, p }) => !p.fibreLength && !m.whole?.fibreLength).map(({ m, p }) => `${m.id}.${p.id}`);
    // Every part without numbers says why on its record.
    for (const id of new Set(missing.map((s) => s.split(".")[0]))) assert.ok(MUSCLES[id].approx, `${id}: numbers missing and no approx`);
    // The hip and thigh have model numbers (the short rotators and pectineus aside); PCSA and volume none yet.
    // Fibre length on the part or the record's whole; Ward 2009 gives no gluteus minimus, tensor fasciae latae or
    // piriformis, and nothing for the short rotators and pectineus (each record says so, PENDING).
    for (const { m, p } of parts.filter(({ m }) => m.region === "thigh" || m.region === "hip")) {
      if (!["short-rotators", "pectineus", "gluteus-minimus", "tensor-fasciae-latae", "piriformis"].includes(m.id)) assert.ok(p.fibreLength || m.whole?.fibreLength, `${m.id}.${p.id}: no fibre length`);
      // A volume on the part or the whole: all but the piriformis (no source), the short rotators and pectineus.
      if (!["short-rotators", "pectineus", "piriformis"].includes(m.id)) assert.ok(p.volume || m.whole?.volume, `${m.id}.${p.id}: no volume`);
    }
    for (const id of ["gluteus-minimus", "tensor-fasciae-latae", "piriformis"]) assert.match(MUSCLES[id].approx ?? "", /PENDING/, `${id}: missing numbers not flagged pending`);
    assert.equal(have.pcsa, 0);
    console.log(`  ${MUSCLE_LIST.length} records, ${parts.length} parts; with fibre length ${have.fibreLength}, pennation ${have.pennation}, force ${have.maxForce}, PCSA ${have.pcsa}, volume ${have.volume}; cites ${JSON.stringify(coverage(cites))}; ${missing.length} parts awaiting numbers`);
  });
});

describe("compartments", () => {
  it("hold every muscle, in the layer the muscle gives, and nothing else", () => {
    assert.equal(Object.keys(COMPARTMENTS).length, COMPARTMENT_LIST.length, "duplicate ids");
    const placed = new Map();
    for (const c of COMPARTMENT_LIST) {
      assert.equal(c.kind, "compartment");
      assert.ok(c.members.length > 0 && c.members.every((l) => l.length > 0), `${c.id}: an empty layer`);
      assert.ok(c.fascia && c.bones.length, `${c.id}: bounds`);
      assert.deepEqual(citeProblems(c.cite, c.id), []);
      c.members.forEach((layer, i) =>
        layer.forEach((id) => {
          assert.ok(MUSCLES[id], `${c.id}: no muscle ${id}`);
          assert.ok(!placed.has(id), `${id} in two compartments`);
          placed.set(id, [c.id, i + 1]);
        }),
      );
    }
    for (const m of MUSCLE_LIST) assert.deepEqual(placed.get(m.id), [m.compartment, m.layer], `${m.id}: compartment ${m.compartment} layer ${m.layer}`);
  });
});

describe("release blocks", () => {
  const cites = () => MUSCLE_LIST.flatMap((m) => [...m.cite, ...m.parts.flatMap((p) => quantities(p).flatMap(([, q]) => q.cite)), ...quantities(m.whole ?? {}).flatMap(([, q]) => q.cite)]);

  it("records which sources are release-blocked, and what of ours cites them (F15)", () => {
    // F15: the hip and thigh numbers have come from Miller 2024 and Ward 2009 since 2026-12-15. The Rajagopal model's
    // licence was read on 2026-12-24 (MIT, in NOTICE.md) and the owner cleared its block. No source is blocked now.
    assert.deepEqual(Object.keys(REGISTRY).filter((id) => REGISTRY[id].blocked), []);
    assert.deepEqual(releaseBlockers(cites()), []);
    const held = parts.filter(({ m, p }) => releaseBlockers([...quantities(p), ...quantities(m.whole ?? {})].flatMap(([, q]) => q.cite)).length).map(({ m, p }) => `${m.id}.${p.id}`);
    assert.deepEqual(held, []);
  });

  it("still reports a source that is blocked", () => {
    const source = REGISTRY.ward2009;
    source.blocked = "for this test";
    try {
      assert.deepEqual(releaseBlockers(cites()), ["ward2009"]);
    } finally {
      delete source.blocked;
    }
  });

  it("release: no muscle number cites a release-blocked source", () => {
    assert.deepEqual(releaseBlockers(cites()), []);
    // And no copy of the Rajagopal model's numbers is left in the code that builds the records.
    const build = readFileSync(new URL("../src/anatomy/reference/muscles/build.ts", import.meta.url), "utf8");
    assert.doesNotMatch(build, /RAJAGOPAL|Rajagopal2016\.osim/);
  });
});

describe("notice", () => {
  it("credits every source a muscle number is shipped from", () => {
    const notice = readFileSync(new URL("../NOTICE.md", import.meta.url), "utf8");
    const srcs = new Set(parts.flatMap(({ m, p }) => [...quantities(p), ...quantities(m.whole ?? {})].flatMap(([, q]) => q.cite.map((c) => c.src))));
    for (const id of srcs) assert.match(notice, new RegExp(`\\*\\*${id}\\*\\*`), `${id} missing from NOTICE.md`);
  });

  it("carries the Rajagopal model's licence, which its numbers in the history need", () => {
    const notice = readFileSync(new URL("../NOTICE.md", import.meta.url), "utf8");
    assert.match(notice, /\*\*opensim-rajagopal2016\*\*/);
    assert.match(notice, /Copyright \(c\) 2015, Stanford University/);
    assert.match(notice, /The above copyright notice and this permission notice shall be included/);
  });
});
