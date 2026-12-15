// Bow-ties: does the rung turn over (its chord reverse against the belly's) or pinch along the muscle?
const R = process.argv[2], D = R + "/dist", which = process.argv[3] ?? "ref";
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
let flips = 0, pinch = 0;
for (const rec of M.buildOrder()) for (const f of F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), {})) {
  const n1 = f.ns + 1, P = (j, s) => [0, 1, 2].map((k) => f.mid[(j * n1 + s) * 3 + k]);
  const ch = Array.from({ length: n1 }, (_, s) => P(f.nu - 1, s).map((x, k) => x - P(0, s)[k]));
  const ref = ch[f.ns >> 1], w = ch.map((c) => Math.hypot(...c) * 1000), hmax = Array.from({ length: n1 }, (_, s) => Math.max(...Array.from({ length: f.nu }, (_, j) => f.half[j * n1 + s])) * 1000);
  // turn of the chord from station to station, about the line
  const turn = []; for (let s = 1; s < n1; s++) { const a = ch[s - 1], b = ch[s], c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1); turn.push(Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI); }
  const big = turn.map((t, i) => [t, i + 1]).filter(([t]) => t > 60);
  const thin = w.map((x, s) => [x, s]).filter(([x, s]) => x < 0.5 * hmax[s] && hmax[s] > 1);
  if (big.length) flips++; if (thin.length) pinch++;
  if (big.length || thin.length) console.log(`${f.id}/${f.belly}`.padEnd(42), "turn>60° at", big.map(([t, s]) => `s${s}:${t.toFixed(0)}`).join(" "), "| width<half at", thin.map(([x, s]) => `s${s}:${x.toFixed(1)}/${hmax[s].toFixed(1)}`).join(" "));
}
console.log(which, "muscles with a chord turn >60° between stations:", flips, "| with width < half thickness:", pinch);
