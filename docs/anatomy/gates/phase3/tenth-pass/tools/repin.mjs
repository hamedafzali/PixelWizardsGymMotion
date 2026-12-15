// Splits repin into its two halves on the settled-before-repin serratus field: hold only, normals only, both.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const which = process.argv[2] ?? "ref";
const BODIES = { ref: () => bodyOf({}), male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body, female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body };
const body = BODIES[which]();
const sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk), bones = new A.Obstacles(skel.prims);
const rec = A.MUSCLE_LIST.find((r) => r.id === "serratus-anterior");
const raws = [];
F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
const n1of = (f) => f.ns + 1;
// normalsAgain, copied from fascicles.ts
function normalsAgain(f) {
  const n1 = n1of(f), mid = f.mid, normal = f.normal;
  const p = (j, s) => [mid[(j * n1 + s) * 3], mid[(j * n1 + s) * 3 + 1], mid[(j * n1 + s) * 3 + 2]];
  for (let j = 0; j < f.nu; j++) for (let s = 0; s < n1; s++) {
    const o = (j * n1 + s) * 3, a = p(j, Math.min(n1 - 1, s + 1)), b = p(j, Math.max(0, s - 1)), c = p(Math.min(f.nu - 1, j + 1), s), d = p(Math.max(0, j - 1), s);
    const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n); if (l < 1e-12) continue; n = n.map((x) => x / l);
    if (n[0] * normal[o] + n[1] * normal[o + 1] + n[2] * normal[o + 2] < 0) n = n.map((x) => -x);
    normal.set(n, o);
  }
}
const measure = (f) => { const m = A.meshOf(f, false), r = A.muscleReport(f, rec, sk, bones, { builder: "sheet", names: skel, mesh: m });
  return `${r.fails.includes("folds") ? "FOLD" : "ok  "} selfX ${r.selfX} crossed ${r.crossed} inv ${r.inverted} back ${r.backward} twist ${r.twist.toFixed(1)}`; };
const turn = (a, b, f) => { let w = 0, at = -1; const n1 = n1of(f); for (let v = 0; v < f.nu * n1; v++) { const d = a.normal[3*v]*b.normal[3*v]+a.normal[3*v+1]*b.normal[3*v+1]+a.normal[3*v+2]*b.normal[3*v+2]; const ang = Math.acos(Math.min(1, Math.max(-1, d))) * 180 / Math.PI; if (ang > w) { w = ang; at = v; } } return `${w.toFixed(1)}° at (j ${Math.floor(at / n1)}, s ${at % n1})`; };
const moveMax = (a, b) => { let w = 0; for (let i = 0; i < a.mid.length; i += 3) w = Math.max(w, Math.hypot(a.mid[i]-b.mid[i], a.mid[i+1]-b.mid[i+1], a.mid[i+2]-b.mid[i+2])); return (w*1000).toFixed(3) + " mm"; };
for (const raw of raws) {
  console.log(`${which} ${raw.belly}: deep pins ${raw.pins.filter((p) => p.deep).length}/${raw.pins.length}`);
  console.log("  raw            ", measure(raw));
  const g = F.cloneField(raw); normalsAgain(g); F.remeasure(g);
  console.log("  normals only   ", measure(g), "| normal turn", turn(raw, g, raw));
  const r = F.cloneField(raw); F.repin(r);
  console.log("  repin (both)   ", measure(r), "| moved", moveMax(raw, r), "| normal turn", turn(raw, r, raw));
}
