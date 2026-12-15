// Serratus (sheet builder, side 0): raw, settled (as fieldsOf now returns), and the settled field with 0.2 mm of
// noise, its normals refitted either generically (refit) or keeping the builder's end rows (refit(f, true)). Own streams.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const which = process.argv[2] ?? "ref", draws = +(process.argv[3] ?? 20), sigma = +(process.argv[4] ?? 0.0002);
const BODIES = { ref: () => bodyOf({}), male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body, female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body };
const body = BODIES[which]();
const sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk), bones = new A.Obstacles(skel.prims);
const rec = A.MUSCLE_LIST.find((r) => r.id === "serratus-anterior");
const raws = [];
const settled = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
const m = (f) => { const r = A.muscleReport(f, rec, sk, bones, { builder: "sheet", names: skel }); return { fold: r.fails.includes("folds"), selfX: r.selfX, crossed: r.crossed }; };
const out = {};
for (const raw of raws) {
  const st = settled.find((s) => s.belly === raw.belly);
  const res = { raw: m(raw), settled: m(st), generic: [], keep: [] };
  for (let d = 1; d <= draws; d++) for (const keep of [false, true]) {
    let a = (0x9e3779b9 ^ (5000 + d)) | 0;
    const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const g = F.cloneField(st);
    for (let v = 0; v < g.nu * (g.ns + 1); v++) { const k = 1 - g.hold[v]; for (let c = 0; c < 3; c++) g.mid[3 * v + c] += gauss() * sigma * k; }
    F.refit(g, keep); F.remeasure(g);
    res[keep ? "keep" : "generic"].push(m(g));
  }
  out[raw.belly] = res;
}
const fmt = (xs) => `${xs.filter((x) => x.fold).length}/${xs.length} fold, selfX max ${Math.max(...xs.map((x) => x.selfX))}, crossed max ${Math.max(...xs.map((x) => x.crossed))}`;
for (const [b, r] of Object.entries(out)) console.log(`${which.padEnd(6)} ${b.padEnd(12)} raw ${r.raw.fold ? "FOLD" : "ok"}(${r.raw.selfX}) settled ${r.settled.fold ? "FOLD" : "ok"}(${r.settled.selfX},${r.settled.crossed}) | noise+refit: ${fmt(r.generic)} | noise+refit keeping ends: ${fmt(r.keep)}`);
