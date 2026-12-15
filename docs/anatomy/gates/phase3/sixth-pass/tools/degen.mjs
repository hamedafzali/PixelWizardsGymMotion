// Is the sheet's parameterisation degenerate? Per node, |sin| of the angle between the path (ds) and the rung (du).
// Where they run the same way, successive stations' rungs lie over each other and the sheet covers itself.
const R = process.argv[2], D = R + "/dist", which = process.argv[3] ?? "ref";
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const rows = [];
for (const rec of M.buildOrder()) for (const f of F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), {})) {
  const n1 = f.ns + 1, P = (j, s) => [0, 1, 2].map((k) => f.mid[(j * n1 + s) * 3 + k]);
  let low = 0, tot = 0, sum = 0;
  for (let j = 1; j < f.nu - 1; j++) for (let s = 1; s < f.ns; s++) {
    const ds = P(j, s + 1).map((x, k) => x - P(j, s - 1)[k]), du = P(j + 1, s).map((x, k) => x - P(j - 1, s)[k]);
    const c = [ds[1] * du[2] - ds[2] * du[1], ds[2] * du[0] - ds[0] * du[2], ds[0] * du[1] - ds[1] * du[0]];
    const sn = Math.hypot(...c) / (Math.hypot(...ds) * Math.hypot(...du) || 1);
    tot++; sum += sn; if (sn < 0.3) low++;
  }
  rows.push([`${f.id}/${f.belly}`, (low / tot).toFixed(2), (sum / tot).toFixed(2), FO.selfIntersections(M.meshOf(f, false)).length]);
}
rows.sort((a, b) => b[1] - a[1]);
for (const r of rows) console.log(r[0].padEnd(42), "share |sin|<0.3", r[1], "mean", r[2], "hits", r[3]);
