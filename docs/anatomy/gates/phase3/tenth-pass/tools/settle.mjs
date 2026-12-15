// Replays settle() step by step on the raw serratus fields (sheet builder, side 0) and measures folds after each
// step; then perturbs the settled field (0.2 mm, own streams). Control: the replay must equal fieldsOf's output.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const which = process.argv[2] ?? "ref", draws = +(process.argv[3] ?? 0);
const BODIES = {
  ref: () => bodyOf({}),
  male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
};
const body = BODIES[which]();
const sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk), bones = new A.Obstacles(skel.prims);
const rec = A.MUSCLE_LIST.find((r) => r.id === "serratus-anterior");
const raws = [];
const settled = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
const ob = new A.Obstacles(skel.prims);
const END_HALF = 0.00001, margin = 0.0003;
function flushEnd(f, node) {
  const o = node * 3, allowed = Math.min(margin, ob.exact(f.mid[o], f.mid[o + 1], f.mid[o + 2]));
  for (let rep = 0; rep < 4; rep++) {
    const h = f.half[node];
    if (h <= END_HALF) return;
    let worst = 0;
    for (const sign of [1, -1]) worst = Math.max(worst, allowed - ob.exact(f.mid[o] + f.normal[o] * h * sign, f.mid[o + 1] + f.normal[o + 1] * h * sign, f.mid[o + 2] + f.normal[o + 2] * h * sign));
    if (worst <= 1e-6) return;
    f.half[node] = Math.max(END_HALF, h - worst);
  }
}
const ends = (f) => { const n1 = f.ns + 1; for (let j = 0; j < f.nu; j++) for (const s of [0, f.ns]) flushEnd(f, j * n1 + s); };
const moved = [];
function push(f) {
  const n1 = f.ns + 1;
  for (let j = 0; j < f.nu; j++) for (let s = 0; s < n1; s++) {
    const o = (j * n1 + s) * 3, h = f.half[j * n1 + s], free = 1 - f.hold[j * n1 + s];
    if (free <= 0) continue;
    const start = [f.mid[o], f.mid[o + 1], f.mid[o + 2]];
    for (let rep = 0; rep < 3; rep++) {
      let worst = 0, from = null, sgn = 0;
      for (const sign of h > 0 ? [1, -1] : [0]) {
        const q = [f.mid[o] + f.normal[o] * h * sign, f.mid[o + 1] + f.normal[o + 1] * h * sign, f.mid[o + 2] + f.normal[o + 2] * h * sign];
        const d = ob.dist(q[0], q[1], q[2]);
        if (d < margin && margin - d > worst) { worst = margin - d; from = q; sgn = sign; }
      }
      if (!from) break;
      const g = ob.away(from);
      if (!g[0] && !g[1] && !g[2]) break;
      for (let c = 0; c < 3; c++) f.mid[o + c] += g[c] * worst * free;
      // which face pushed, and is the push along that face's outward normal (+) or against it (−: toward the other face)
      const along = (g[0] * f.normal[o] + g[1] * f.normal[o + 1] + g[2] * f.normal[o + 2]) * sgn;
      moved.push({ j, s, rep, face: sgn, worst, along });
    }
    void start;
  }
}
const steps = [["flush ends 1", ends], ["push out of bone", push], ["repin", F.repin], ["flush ends 2", ends], ["remeasure", F.remeasure]];
const measure = (f) => {
  const r = A.muscleReport ? null : null;
  const m = V.meshOf(f, false), rep = V.muscleReport(f, rec, sk, bones, { builder: "sheet", names: skel, mesh: m });
  return { fold: rep.fails.includes("folds"), selfX: rep.selfX, crossed: rep.crossed, inverted: rep.inverted, twist: +rep.twist.toFixed(1), backward: rep.backward, bone: +(rep.bone * 1000).toFixed(2), ratio: +rep.ratio.toFixed(4), stations: rep.at?.foldStations ?? [] };
};
const V = A;
const out = { body: which, parts: {} };
for (const raw of raws) {
  const f = F.cloneField(raw), rows = [["raw", measure(f)]];
  moved.length = 0;
  for (const [name, fn] of steps) { fn(f); rows.push([name, measure(f)]); }
  const ref = settled.find((s) => s.belly === raw.belly);
  let same = true;
  for (const k of ["mid", "normal", "half"]) for (let i = 0; i < f[k].length; i++) if (f[k][i] !== ref[k][i]) same = false;
  const pushStats = { pushes: moved.length, againstFace: moved.filter((m) => m.along < 0).length, maxMm: +(Math.max(0, ...moved.map((m) => m.worst)) * 1000).toFixed(2),
    bothFaces: [...new Set(moved.map((m) => `${m.j},${m.s}`))].filter((k) => new Set(moved.filter((m) => `${m.j},${m.s}` === k).map((m) => m.face)).size > 1).length };
  // perturbation of the settled field: own streams
  const pert = [];
  for (let d = 1; d <= draws; d++) {
    let a = (0x9e3779b9 ^ (1000 + d)) | 0;
    const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    for (const [label, base] of [["raw+noise", raw], ["settled+noise", ref]]) {
      const g = F.cloneField(base);
      a = (0x9e3779b9 ^ (1000 + d)) | 0;
      for (let v = 0; v < g.nu * (g.ns + 1); v++) { const k = 1 - g.hold[v]; for (let c = 0; c < 3; c++) g.mid[3 * v + c] += gauss() * 0.0002 * k; }
      F.refit(g); F.remeasure(g);
      pert.push([label, d, measure(g)]);
    }
  }
  out.parts[raw.belly] = { same, nu: raw.nu, ns: raw.ns, rows, pushStats, pert };
}
console.log(JSON.stringify(out));
