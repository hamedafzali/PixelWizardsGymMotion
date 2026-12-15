// Sixth pass: fold check on every muscle's final mesh, with the built-stage causes per muscle.
// node folds6.mjs <repo> <body> <out.json>
const R = process.argv[2], D = R + "/dist", which = process.argv[3] ?? "ref";
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const cause = new Map();
for (const rec of M.buildOrder()) for (const f of F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), {})) {
  const n1 = f.ns + 1, P = (j, s) => [0, 1, 2].map((k) => f.mid[(j * n1 + s) * 3 + k]);
  const ch = Array.from({ length: n1 }, (_, s) => P(f.nu - 1, s).map((x, k) => x - P(0, s)[k]));
  const w = ch.map((c) => Math.hypot(...c) * 1000), hmax = Array.from({ length: n1 }, (_, s) => Math.max(...Array.from({ length: f.nu }, (_, j) => f.half[j * n1 + s])) * 1000);
  const turns = []; for (let s = 1; s < n1; s++) { const a = ch[s - 1], b = ch[s], c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1); const t = Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI; if (t > 60) turns.push([s, +t.toFixed(0)]); }
  const pinch = []; for (let s = 0; s < n1; s++) if (w[s] < 0.5 * hmax[s] && hmax[s] > 1) pinch.push([s, +w[s].toFixed(1), +hmax[s].toFixed(1)]);
  let low = 0, tot = 0;
  for (let j = 1; j < f.nu - 1; j++) for (let s = 1; s < f.ns; s++) {
    const ds = P(j, s + 1).map((x, k) => x - P(j, s - 1)[k]), du = P(j + 1, s).map((x, k) => x - P(j - 1, s)[k]);
    const c = [ds[1] * du[2] - ds[2] * du[1], ds[2] * du[0] - ds[0] * du[2], ds[0] * du[1] - ds[1] * du[0]];
    tot++; if (Math.hypot(...c) / (Math.hypot(...ds) * Math.hypot(...du) || 1) < 0.3) low++;
  }
  let crossRung = 0; for (let s = 0; s < n1; s++) { const c = ch[s]; for (let j = 0; j + 1 < f.nu; j++) { const d = P(j + 1, s).map((x, k) => x - P(j, s)[k]); if (d[0] * c[0] + d[1] * c[1] + d[2] * c[2] < 0) { crossRung++; break; } } }
  const bm = M.meshOf(f, false);
  cause.set(`${f.id}/${f.belly}`, { builtSelfX: FO.selfIntersections(bm).length, turns, pinch, degenerate: +(low / tot).toFixed(2), crossRungStations: crossRung });
}
const t0 = process.cpuUsage(), rows = [];
for (const f of A.fieldsInOrder(sk, bones, 0, {})) {
  const m = M.meshOf(f, false), r = FO.foldsOf(m), k = `${f.id}/${f.belly}`;
  const fails = []; if (r.selfIntersections) fails.push("selfX"); if (r.crossedSections.length) fails.push("crossed"); if (r.invertedSections.length) fails.push("inverted"); if (r.twist > FO.TWIST_LIMIT) fails.push("twist"); if (r.backward.length) fails.push("backward");
  rows.push({ muscle: k, pass: fails.length === 0, fails, selfX: r.selfIntersections, selfXStations: r.intersectStations, crossed: r.crossedSections, inverted: r.invertedSections, twist: +r.twist.toFixed(0), twistAt: r.twistAt, backward: r.backward, backwardWorstMm: +(r.backwardWorst * 1000).toFixed(2), cause: cause.get(k) });
}
const cpu = process.cpuUsage(t0);
const n = (p) => rows.filter(p).length;
console.log(which, "muscles", rows.length, "pass", n((r) => r.pass), "| selfX", n((r) => r.selfX), "pairs", rows.reduce((a, r) => a + r.selfX, 0), "crossed", n((r) => r.crossed.length), "inverted", n((r) => r.inverted.length), "twist", n((r) => r.twist > FO.TWIST_LIMIT), "backward", n((r) => r.backward.length), "| causes: turn>60", n((r) => r.cause.turns.length), "pinch", n((r) => r.cause.pinch.length), "degen>=10%", n((r) => r.cause.degenerate >= 0.1), "crossRung", n((r) => r.cause.crossRungStations), "| cpu ms", ((cpu.user + cpu.system) / 1000).toFixed(0));
(await import("node:fs")).writeFileSync(process.argv[4], JSON.stringify(rows, null, 1));
