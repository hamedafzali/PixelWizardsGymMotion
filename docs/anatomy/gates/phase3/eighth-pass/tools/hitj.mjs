// Self-intersections by kind: same quad (top vs bottom of one path cell), same face neighbouring cells, or far apart. node hitj.mjs <dist> <id>
const [D, id] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const SH = await import(D + "/anatomy/muscle/sheet.js"); Object.assign(SH.sheetOverride, JSON.parse(process.env.OVR ?? "{}"));
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims, raws = [];
F.fieldsOf(A.MUSCLE_LIST.find((r) => r.id === id), sk, 0, new O.Obstacles(bones), { builder: "sheet", onRaw: (f) => raws.push(f) });
for (const f of raws) {
  const m = M.meshOf(f, false), nv = m.along * m.around, nu = f.nu;
  const cell = (t) => { const v = [0, 1, 2].map((k) => m.index[3 * t + k]); if (v.some((x) => x >= nv)) return null; const s = Math.min(...v.map((x) => Math.floor(x / m.around))); const cs = v.map((x) => x % m.around); const top = cs.every((c) => c <= nu - 1); const js = cs.map((c) => (c <= nu - 1 ? c : m.around - c)); return { s, j: Math.min(...js), top, edge: !cs.every((c) => c <= nu - 1) && !cs.every((c) => c >= nu - 1) }; };
  const k = {}, js = {};
  for (const [a, b] of FO.selfIntersections(m)) {
    const A1 = cell(a), B1 = cell(b); if (!A1 || !B1) { k.cap = (k.cap ?? 0) + 1; continue; }
    const key = A1.top !== B1.top ? (A1.j === B1.j && Math.abs(A1.s - B1.s) <= 1 ? "top×bottom same cell" : "top×bottom other") : Math.abs(A1.j - B1.j) <= 1 && Math.abs(A1.s - B1.s) <= 1 ? "same face neighbours" : "same face far";
    k[key] = (k[key] ?? 0) + 1; js[A1.j] = (js[A1.j] ?? 0) + 1; js[B1.j] = (js[B1.j] ?? 0) + 1;
  }
  console.log(f.belly, JSON.stringify(k), "by path j:", JSON.stringify(js));
}
