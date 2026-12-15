// Seventh pass: every muscle measured at every stage of the pipeline, one body, one builder, one seed.
// node stages.mjs <dist> <body> <baseline|sections> <out.json> [seed]
// Stages: raw (as built, before settling: FieldOptions.onRaw), built (fieldsOf's result), packed, settled,
// laid (every field placed, before collide), collided (final). Seed > 0 perturbs exactly as f6/perturb.mjs does.
// Read-only: the repo's own validators from <dist>.
const [D, which, variant, outPath, seedS = "0"] = process.argv.slice(2), seed = +seedS;
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const P = await import(D + "/anatomy/muscle/pack.js"); const C = await import(D + "/anatomy/muscle/collide.js"); const O = await import(D + "/anatomy/muscle/obstacles.js");
const FO = await import(D + "/anatomy/validate/folds.js"); const B = await import(D + "/anatomy/validate/bone.js");
const S = variant === "sections" ? await import(D + "/anatomy/muscle/sections.js") : null;
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), layer = A.layerOf("skeleton", sk), bones = layer.prims, bo = new A.Obstacles(bones);
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(0x9e3779b9 ^ seed), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const SIGMA = 0.0002, gap = seed ? F.GAP * (1 + (rnd() * 0.2 - 0.1)) : F.GAP, rounds = seed ? 16 + Math.floor(rnd() * 5) - 2 : 16;
const name = (f) => `${f.id}/${f.belly}`;
const pointsOf = new Map();
const attachPts = (f) => {
  const k = name(f);
  if (!pointsOf.has(k)) { const rec = A.MUSCLE_LIST.find((r) => r.id === f.id); pointsOf.set(k, A.attachmentsOf(rec).filter(({ label }) => f.belly === rec.id || label.split(".")[1] === f.belly).flatMap(({ a }) => A.attachmentPoints(a, sk, 0))); }
  return pointsOf.get(k);
};
const r3 = (x) => +x.toFixed(3);
function measure(f, full = true) {
  const m = M.meshOf(f, false), fo = FO.foldsOf(m), c = A.continuity(A.ringsOf(m)), bc = B.boneCrossing(m, bo);
  const strict = Math.max(bc.surface?.depth ?? 0, bc.interior?.depth ?? 0, bc.through?.depth ?? 0);
  const n1 = f.ns + 1;
  let pinErr = 0;
  for (const p of f.pins) if (!p.deep) pinErr = Math.max(pinErr, Math.hypot(f.mid[p.node * 3] - p.p[0], f.mid[p.node * 3 + 1] - p.p[1], f.mid[p.node * 3 + 2] - p.p[2]));
  const out = {
    fold: !!(fo.selfIntersections || fo.crossedSections.length || fo.invertedSections.length || fo.twist > FO.TWIST_LIMIT || fo.backward.length),
    selfX: fo.selfIntersections, crossed: fo.crossedSections.length, inverted: fo.invertedSections.length, twist: r3(fo.twist), backward: fo.backward.length,
    boneMm: r3(strict * 1000), boneKinds: [bc.surfaceOver, bc.interiorOver, bc.throughEdges], boneBone: (bc.interior ?? bc.surface ?? bc.through)?.bone ?? "",
    vol: r3(m.volume / f.target), cont: !!(c.pinches.length || c.areaJump > 0.25 || c.bend > 30), pinches: c.pinches.length, areaJump: r3(c.areaJump), bend: r3(c.bend),
    fibre: r3(A.fibreExcess ? A.fibreExcess(m).worst : 0), pinMm: r3(pinErr * 1000),
  };
  if (full) { const s = A.Solid.of(m); out.reachMm = r3(Math.max(0, ...A.attachmentReach(s, attachPts(f))) * 1000); }
  void n1;
  return out;
}
const rows = new Map(), put = (f, stage, full) => { const k = name(f); if (!rows.has(k)) rows.set(k, {}); rows.get(k)[stage] = measure(f, full); };
const raw = new Map();
const opts = { builder: variant, onRaw: (f) => { raw.set(name(f), f); } };
const prep = (fs) => { for (const f of fs) { put(raw.get(name(f)), "raw", true); put(f, "built", false); if (seed) { for (let v = 0; v < f.nu * (f.ns + 1); v++) { const k = 1 - f.hold[v]; for (let c = 0; c < 3; c++) f.mid[3 * v + c] += gauss() * SIGMA * k; } F.refit(f); F.remeasure(f); } } return fs; };
const t0 = process.cpuUsage();
let crash = null;
const all = [], trace = [];
try {
  const ob = new O.Obstacles(bones), order = M.buildOrder(), packed = new Map(), bare = new O.Obstacles(bones);
  for (const seg of P.segmentsOf(sk, 0)) {
    const members = order.filter((r) => P.inSegment(r, seg)), fields = members.map((r) => prep(F.fieldsOf(r, sk, 0, bare, opts)));
    P.packSegment(fields.flat(), seg, bare);
    for (const f of fields.flat()) put(f, "packed", false);
    for (const f of fields.flat()) F.settle(f, bare);
    for (const f of fields.flat()) put(f, "settled", false);
    members.forEach((r, i) => packed.set(r.id, fields[i]));
  }
  for (const fs of packed.values()) for (const f of fs) ob.add(M.obstacleOf(f));
  for (const rec of order) { const was = packed.get(rec.id); for (const f of was ?? prep(F.fieldsOf(rec, sk, 0, ob, opts))) { if (!was) ob.add(M.obstacleOf(f)); all.push(f); } }
  for (const f of all) put(f, "laid", false);
  C.collide(all, bones, { gap, rounds, step: (f, v0, k, v1, v2) => { if (name(f) === "adductor-magnus/ischiocondylar") console.log("step afterMove", v0.toFixed(3), "k", k.toFixed(3), "afterK", v1.toFixed(3), "afterSettle", v2.toFixed(3)); }, trace: (e) => { const am = all.find((f) => name(f) === "adductor-magnus/ischiocondylar"); const mv = M.meshOf(am, false).volume; const off = all.filter((f) => Math.abs(f.volume / f.target - 1) > 0.025).map((f) => name(f) + ":" + (f.volume / f.target).toFixed(3)); trace.push({ ...("end" in e ? { end: true, keptHeld: e.keptHeld, best: r3(e.best * 1000) } : { round: e.round, leftMm: r3(e.left * 1000), held: e.held, kept: e.kept }), amField: r3(am.volume / am.target), amMesh: r3(mv / am.target), off }); } });
  for (const f of all) put(f, "collided", true);
} catch (e) { crash = String(e?.stack ?? e).slice(0, 600); }
const cpu = (process.cpuUsage(t0).user + process.cpuUsage(t0).system) / 1e6;
// Overlap, final stage only.
const meshes = all.map((f) => M.meshOf(f, false)), solids = meshes.map((m) => A.Solid.of(m)), over = [];
for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const o = A.overlap(solids[i], solids[j], 0); if (o.depth > 0.001) over.push([name(all[i]), name(all[j]), r3(o.depth * 1000)]); }
const stages = ["raw", "built", "packed", "settled", "laid", "collided"], summary = {};
for (const st of stages) {
  const xs = [...rows.entries()].filter(([, r]) => r[st]).map(([k, r]) => [k, r[st]]);
  if (!xs.length) continue;
  summary[st] = {
    n: xs.length, fold: xs.filter(([, r]) => r.fold).length, selfX: xs.reduce((a, [, r]) => a + r.selfX, 0), crossed: xs.reduce((a, [, r]) => a + r.crossed, 0), inverted: xs.reduce((a, [, r]) => a + r.inverted, 0), twistOver: xs.filter(([, r]) => r.twist > FO.TWIST_LIMIT).length, backward: xs.filter(([, r]) => r.backward).length,
    bone: xs.filter(([, r]) => r.boneMm > 0.5).length, boneWorstMm: Math.max(...xs.map(([, r]) => r.boneMm)), volOff3: xs.filter(([, r]) => Math.abs(r.vol - 1) > 0.03).length, volWorst: xs.reduce((a, [, r]) => (Math.abs(r.vol - 1) > Math.abs(a - 1) ? r.vol : a), 1),
    cont: xs.filter(([, r]) => r.cont).length, fibreWorst: Math.max(...xs.map(([, r]) => r.fibre)), pinWorstMm: Math.max(...xs.map(([, r]) => r.pinMm)),
    ...(xs[0][1].reachMm !== undefined ? { reachOver1: xs.filter(([, r]) => r.reachMm > 1).length, reachWorstMm: Math.max(...xs.map(([, r]) => r.reachMm)) } : {}),
  };
}
const out = { body: which, variant, seed, gap, rounds, cpuS: +cpu.toFixed(1), crash, overlapPairs: over.length, overlapWorstMm: Math.max(0, ...over.map((o) => o[2])), over, summary, rows: Object.fromEntries(rows), diag: S ? S.sectionDiag : undefined };
(await import("node:fs")).writeFileSync(outPath, JSON.stringify(out));
console.log(JSON.stringify(trace, null, 0).replace(/},{/g, "},\n{")); console.log(JSON.stringify({ am: rows.get("adductor-magnus/ischiocondylar"), body: which, variant, seed, cpuS: out.cpuS, crash, overlapPairs: over.length, summary }, null, 0));
