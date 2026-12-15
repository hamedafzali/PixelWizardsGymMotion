// Map of a trapezius raw field: per node, crossing-triangle count (by nearest node), and normal turn to the path two over.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Sh = await import(R + "dist/anatomy/muscle/sheet.js");
const Fo = await import(R + "dist/anatomy/validate/folds.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
const rec = A.MUSCLE_LIST.find((r) => r.id === "trapezius");
Object.assign(Sh.sheetOverride, JSON.parse(process.argv[2] ?? "{}"));
const raws = []; F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
const f = raws[0], n1 = f.ns + 1, m = A.meshOf(f, false), P = m.position;
const cnt = new Int32Array(f.nu * n1);
for (const pr of Fo.selfIntersections(m)) for (const t of pr) {
  const c = [0, 0, 0]; for (let k = 0; k < 3; k++) { const v = m.index[3 * t + k]; for (let q = 0; q < 3; q++) c[q] += P[3 * v + q] / 3; }
  let best = 1e9, bn = 0; for (let v = 0; v < f.nu * n1; v++) { const d = Math.hypot(f.mid[3*v]-c[0], f.mid[3*v+1]-c[1], f.mid[3*v+2]-c[2]); if (d < best) { best = d; bn = v; } }
  cnt[bn]++;
}
const ch = (x) => (x === 0 ? "." : x < 10 ? String(x) : x < 36 ? String.fromCharCode(87 + x) : "#");
console.log("crossings per node (rows = paths j, cols = stations s)");
for (let j = 0; j < f.nu; j++) { let row = ""; for (let s = 0; s < n1; s++) row += ch(cnt[j * n1 + s]); console.log(`j${String(j).padStart(2)} ${f.spans.findIndex((sp, k) => F.U[j] <= sp.u1 || k === f.spans.length - 1)} ${row}`); }
console.log("normal turn to next path, tens of degrees (0-9, # ≥ 100)");
for (let j = 0; j + 1 < f.nu; j++) { let row = ""; for (let s = 0; s < n1; s++) { const a = j * n1 + s, b = (j + 1) * n1 + s; const d = f.normal[3*a]*f.normal[3*b]+f.normal[3*a+1]*f.normal[3*b+1]+f.normal[3*a+2]*f.normal[3*b+2]; const g = Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI; row += g >= 100 ? "#" : String(Math.floor(g / 10)); } console.log(`j${String(j).padStart(2)}-${j + 1} ${row}`); }
console.log("half mm (every 4th station)"); for (let j = 0; j < f.nu; j++) { const r = []; for (let s = 0; s < n1; s += 4) r.push((f.half[j*n1+s]*1000).toFixed(1).padStart(5)); console.log(`j${String(j).padStart(2)} ${r.join("")}`); }
// path lengths and spacing to the next path at mid station
console.log("path length mm / spacing to next at s=16 mm"); for (let j = 0; j < f.nu; j++) { let L = 0; for (let s = 0; s < f.ns; s++) { const a = (j*n1+s)*3, b = a + 3; L += Math.hypot(f.mid[b]-f.mid[a], f.mid[b+1]-f.mid[a+1], f.mid[b+2]-f.mid[a+2]); } const a = (j*n1+16)*3, b = ((j+1)*n1+16)*3; console.log(`j${j} ${(L*1000).toFixed(0)} ${j + 1 < f.nu ? (Math.hypot(f.mid[b]-f.mid[a], f.mid[b+1]-f.mid[a+1], f.mid[b+2]-f.mid[a+2])*1000).toFixed(1) : ""}`); }
