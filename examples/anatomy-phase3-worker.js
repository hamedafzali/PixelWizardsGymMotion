// Phase 3 (experimental): builds one side's muscles for examples/anatomy.html with the chosen builder,
// off the page's thread, and validates each as the gate does (src/anatomy/validate/report.ts).
//
//   in:  { sk, side: 0 | 1, builder: "sheet" | "sections" | "baseline", packed: boolean, override?: sheetOverride }
//        override: a sheet-builder candidate (eleventh pass: { perPart: true, only: ["trapezius"] }, the trapezius per-part candidate; twelfth pass: { endNearest: true, only: ["latissimus-dorsi"] })
//   out: { type: "progress", n }                         a field built (raw), n so far
//        { type: "field", final, raw, report, rawReport } one per belly, after the whole side is built
//        { type: "done", overlaps, ms, missing }         overlap pairs over 1 mm (final meshes), wall time
//
// The pipeline is fieldsInOrder's own (packing, then laying over the bones and the muscles before, then
// collide); "raw" is each field as its builder made it, before anything moved it (FieldOptions.onRaw).
// Nothing is substituted: a muscle the sheet builder has no layout for is built by the baseline builder,
// and its report says so (builtBy).
import { fieldsInOrder, layerOf, meshOf, MUSCLE_LIST, muscleReport, Obstacles, overlapPairs } from "../dist/anatomy/index.js";
import { sheetOverride } from "../dist/anatomy/muscle/sheet.js";

const pack = (m) => ({ position: m.position, normal: m.normal, index: m.index, fibre: m.fibre, tissue: m.tissue, part: m.part, lines: m.lines, along: m.along, around: m.around, spans: m.spans.map((s) => ({ part: s.part, type: s.arch.type, u0: s.u0, u1: s.u1 })), volume: m.volume, target: m.target, estimated: m.estimated });
const buffers = (m) => [m.position.buffer, m.normal.buffer, m.index.buffer, m.fibre.buffer, m.tissue.buffer, m.part.buffer, ...m.lines.map((l) => l.buffer)];

self.onmessage = ({ data: { sk, side, builder, packed, override } }) => {
  const t0 = performance.now();
  for (const k of Object.keys(sheetOverride)) delete sheetOverride[k];
  Object.assign(sheetOverride, override ?? {});
  try {
    const skel = layerOf("skeleton", sk), bones = new Obstacles(skel.prims);
    const raw = new Map(), times = new Map();
    let last = performance.now(), n = 0;
    const opts = {
      builder,
      unpacked: !packed,
      onRaw: (f) => {
        const now = performance.now();
        times.set(`${f.id}/${f.belly}`, now - last);
        last = now;
        raw.set(`${f.id}/${f.belly}`, f);
        postMessage({ type: "progress", side, n: ++n });
      },
    };
    const finals = [...fieldsInOrder(sk, skel.prims, side, opts)];
    for (const f of finals) {
      const rec = MUSCLE_LIST.find((r) => r.id === f.id), k = `${f.id}/${f.belly}`;
      const m = meshOf(f), report = muscleReport(f, rec, sk, bones, { builder, names: skel, mesh: m });
      report.buildMs = times.get(k) ?? null;
      const r = raw.get(k), rm = r ? meshOf(r) : null, rawReport = r ? muscleReport(r, rec, sk, bones, { builder, names: skel, mesh: rm }) : null;
      const out = { type: "field", side, final: pack(m), raw: rm && pack(rm), report, rawReport };
      postMessage(out, [...buffers(m), ...(rm ? buffers(rm) : [])]);
    }
    // Overlap over the final meshes (their arrays went to the page: meshed again, without the fascicle lines).
    const again = finals.map((f) => meshOf(f, false));
    const overlaps = overlapPairs(again).map((o) => ({ a: `${finals[o.a].id}/${finals[o.a].belly}`, b: `${finals[o.b].id}/${finals[o.b].belly}`, depth: o.depth, at: o.at }));
    // Records with no belly built at all.
    const built = new Set(finals.map((f) => f.id));
    const missing = MUSCLE_LIST.filter((r) => !built.has(r.id)).map((r) => r.id);
    postMessage({ type: "done", side, overlaps, missing, ms: performance.now() - t0 });
  } catch (e) {
    postMessage({ type: "error", side, message: String(e?.stack ?? e) });
  }
};
