// Where the noise's crossings are: for each self-intersecting triangle pair, the field nodes of its triangles
// (from meshOf's layout), their path j, station s and half thickness.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Fo = await import(R + "dist/anatomy/validate/folds.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
const rec = A.MUSCLE_LIST.find((r) => r.id === "serratus-anterior");
const settled = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet" });
const st = settled.find((f) => f.belly === (process.argv[2] ?? "inferior"));
const m0 = A.meshOf(st, false);
console.log("mesh along", m0.along, "around", m0.around, "nu", st.nu, "ns", st.ns, "verts", m0.position.length / 3);
// map each mesh vertex to nearest field node (mid ± normal·half)
const n1 = st.ns + 1;
const hist = {};
for (let d = 1; d <= 20; d++) {
  let a = (0x9e3779b9 ^ (5000 + d)) | 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const g = F.cloneField(st);
  for (let v = 0; v < g.nu * n1; v++) { const k = 1 - g.hold[v]; for (let c = 0; c < 3; c++) g.mid[3 * v + c] += gauss() * 0.0002 * k; }
  F.refit(g, true);
  const m = A.meshOf(g, false), P = m.position;
  const pairs = Fo.selfIntersections(m);
  for (const [ta, tb] of pairs) for (const t of [ta, tb]) {
    // nearest node to triangle centroid
    const c = [0, 0, 0]; for (let k = 0; k < 3; k++) { const v = m.index[3 * t + k]; for (let q = 0; q < 3; q++) c[q] += P[3 * v + q] / 3; }
    let best = 1e9, bn = -1;
    for (let v = 0; v < g.nu * n1; v++) { const dd = Math.hypot(g.mid[3*v]-c[0], g.mid[3*v+1]-c[1], g.mid[3*v+2]-c[2]); if (dd < best) { best = dd; bn = v; } }
    const j = Math.floor(bn / n1), s = bn % n1, key = `j${j} s${s}`;
    hist[key] = hist[key] ?? { n: 0, half: (st.half[bn] * 1000).toFixed(3), hold: st.hold[bn].toFixed(2) }; hist[key].n++;
  }
}
const rows = Object.entries(hist).sort((a, b) => b[1].n - a[1].n).slice(0, 25);
for (const [k, v] of rows) console.log(k.padEnd(10), "tris", v.n, "half mm", v.half, "hold", v.hold);
// thickness overview
const hs = []; for (let j = 0; j < st.nu; j++) { const row = []; for (let s = 0; s < n1; s += 4) row.push((st.half[j * n1 + s] * 1000).toFixed(2)); hs.push(`j${j}: ${row.join(" ")}`); }
console.log("half mm every 4th station\n" + hs.join("\n"));
