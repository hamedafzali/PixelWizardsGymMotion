// §4 perturbation run (sixth pass): one body, one seed, one variant. Read-only on the repo.
// node perturb.mjs <repo> <body> <seed> <baseline|sections> <out.json> [protoDist]
// Seed 0 is the unperturbed control. For seed > 0, with one mulberry32 stream drawn in a fixed order:
//   solver inputs first — collide gap × (1 + U(−0.10, 0.10)), collide rounds 16 + U{−2…+2};
//   then the initial geometry — every field as fieldsOf builds it, each free node's mid-surface moved by
//   N(0, σ = 0.20 mm) per axis, scaled by (1 − hold) so attachment pins stay exact; normals refitted, volume remeasured.
// The draws don't depend on the variant, so a seed perturbs the baseline and the candidate identically.
// Every measure uses the repo's own validators, whichever variant built the meshes.
const [R, which, seedS, variant, outPath, proto] = process.argv.slice(2), D = R + "/dist", seed = +seedS;
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const P = await import(D + "/anatomy/muscle/pack.js"); const C = await import(D + "/anatomy/muscle/collide.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const section = variant === "sections" ? (await import(proto + "/anatomy/muscle/section.js")).sections : null;
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), layer = A.layerOf("skeleton", sk), bones = layer.prims;
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(0x9e3779b9 ^ seed), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const SIGMA = 0.0002, gap = seed ? F.GAP * (1 + (rnd() * 0.2 - 0.1)) : F.GAP, rounds = seed ? 16 + Math.floor(rnd() * 5) - 2 : 16;
const sect = { rungsFixed: 0, unsolved: 0, volumeShortMax: 0 };
const prep = (fs) => { for (const f of fs) {
  if (seed) { for (let v = 0; v < f.nu * (f.ns + 1); v++) { const k = 1 - f.hold[v]; for (let c = 0; c < 3; c++) f.mid[3 * v + c] += gauss() * SIGMA * k; } F.refit(f); F.remeasure(f); }
  if (section) { const r = section(f); sect.rungsFixed += r.rungsFixed; sect.unsolved += r.unsolved.length; sect.volumeShortMax = Math.max(sect.volumeShortMax, r.volumeShort); }
} return fs; };
// fieldsInOrder (mesh.ts), stage for stage, with prep() where each field is first built.
const t0 = process.cpuUsage();
const ob = new O.Obstacles(bones), order = M.buildOrder(), packed = new Map(), bare = new O.Obstacles(bones);
for (const seg of P.segmentsOf(sk, 0)) {
  const members = order.filter((r) => P.inSegment(r, seg)), fields = members.map((r) => prep(F.fieldsOf(r, sk, 0, bare, {})));
  P.packSegment(fields.flat(), seg, bare);
  for (const f of fields.flat()) F.settle(f, bare);
  members.forEach((r, i) => packed.set(r.id, fields[i]));
}
for (const fs of packed.values()) for (const f of fs) ob.add(M.obstacleOf(f));
const all = [];
for (const rec of order) { const was = packed.get(rec.id); for (const f of was ?? prep(F.fieldsOf(rec, sk, 0, ob, {}))) { if (!was) ob.add(M.obstacleOf(f)); all.push(f); } }
C.collide(all, bones, { gap, rounds });
const cpu = (process.cpuUsage(t0).user + process.cpuUsage(t0).system) / 1e6;
// Measures.
const name = (f) => `${f.id}/${f.belly}`, meshes = all.map((f) => M.meshOf(f, false)), solids = meshes.map((m) => A.Solid.of(m)), bo = new A.Obstacles(bones);
let ovPairs = 0, ovWorst = 0;
for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const o = A.overlap(solids[i], solids[j], 0); if (o.depth > 0.001) { ovPairs++; ovWorst = Math.max(ovWorst, o.depth); } }
const face = meshes.map((m) => A.boneDepth(m, bo).worst), strict = meshes.map((m) => { const c = A.boneCrossing(m, bo); return Math.max(c.surface?.depth ?? 0, c.interior?.depth ?? 0, c.through?.depth ?? 0); });
const vol = all.map((f, k) => Math.abs(meshes[k].volume / f.target - 1));
const folds = meshes.map((m) => FO.foldsOf(m)), foldFail = folds.filter((r) => r.selfIntersections || r.crossedSections.length || r.invertedSections.length || r.twist > FO.TWIST_LIMIT || r.backward.length).length;
const cont = meshes.filter((m) => { const c = A.continuity(A.ringsOf(m)); return c.pinches.length || c.areaJump > 0.25 || c.bend > 30; }).length;
let reachMax = 0, reachOver = 0;
for (const rec of A.MUSCLE_LIST) for (const { label, a } of A.attachmentsOf(rec)) {
  const part = label.split(".")[1], own = all.map((f, k) => [f, solids[k]]).filter(([f]) => f.id === rec.id && (f.belly === part || f.belly === rec.id));
  for (const p of A.attachmentPoints(a, sk, 0)) { const d = Math.min(...own.map(([, s]) => A.attachmentReach(s, [p])[0])); reachMax = Math.max(reachMax, d); if (d > 0.001) reachOver++; }
}
const mm = (x) => +(x * 1000).toFixed(2);
const out = { body: which, seed, variant, gap: +(gap * 1000).toFixed(4), rounds, sigmaMm: seed ? 0.2 : 0, cpuBuildS: +cpu.toFixed(1),
  overlapPairs: ovPairs, overlapWorstMm: mm(ovWorst), boneFaceCount: face.filter((d) => d > 0.0005).length, boneFaceWorstMm: mm(Math.max(...face)),
  boneStrictCount: strict.filter((d) => d > 0.0005).length, boneStrictWorstMm: mm(Math.max(...strict)), volumeOff3: vol.filter((x) => x > 0.03).length, volumeOffList: all.flatMap((f, k) => (vol[k] > 0.03 ? [`${name(f)} ${(meshes[k].volume / f.target).toFixed(3)}`] : [])), overlapWorstPair: (() => { let w = 0, n = ''; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const o = A.overlap(solids[i], solids[j], 0); if (o.depth > w) { w = o.depth; n = `${name(all[i])} x ${name(all[j])}`; } } return n; })(), volumeErrMaxPct: +(Math.max(...vol) * 100).toFixed(2),
  selfXPairs: folds.reduce((a, r) => a + r.selfIntersections, 0), foldFailMuscles: foldFail, crossedSections: folds.reduce((a, r) => a + r.crossedSections.length, 0), continuityFail: cont, reachMaxMm: mm(reachMax), reachOver1mm: reachOver, ...(section ? { sections: sect } : {}) };
(await import("node:fs")).writeFileSync(outPath, JSON.stringify(out));
console.log(JSON.stringify(out));
