// Self-intersection pairs classified: side quads (station s, around c) vs cap triangles. node hits.mjs <dist> <id>  ; env OVR
const [D, id] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const SH = await import(D + "/anatomy/muscle/sheet.js"); Object.assign(SH.sheetOverride, JSON.parse(process.env.OVR ?? "{}"));
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), { builder: "sheet", onRaw: (f) => raws.push(f) });
for (const f of raws) {
  const m = M.meshOf(f, false), nv = m.along * m.around, side = (m.along - 1) * m.around * 2;
  const kind = (t) => { const v = [0, 1, 2].map((k) => m.index[3 * t + k]); if (v.some((x) => x >= nv)) return "cap" + (v.includes(nv) ? "0" : "N"); const s = Math.min(...v.map((x) => Math.floor(x / m.around))), c = v.map((x) => x % m.around); return `s${s}c${c.join("/")}`; };
  const hits = FO.selfIntersections(m), cls = {};
  for (const [a, b] of hits) { const ka = kind(a), kb = kind(b), key = (ka.startsWith("cap") ? ka : "side") + "-" + (kb.startsWith("cap") ? kb : "side"); cls[key] = (cls[key] ?? 0) + 1; }
  console.log(f.belly, hits.length, JSON.stringify(cls));
  if (process.env.V) for (const [a, b] of hits.slice(0, +process.env.V)) console.log("  ", kind(a), "x", kind(b));
}
