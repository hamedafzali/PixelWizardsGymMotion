// Fold rate of settled serratus parts vs per-node white noise sigma, and vs a smooth (correlated) field of the same sigma.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Fo = await import(R + "dist/anatomy/validate/folds.js");
const BODIES = { ref: () => bodyOf({}), male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body, female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body };
const rec = A.MUSCLE_LIST.find((r) => r.id === "serratus-anterior");
const D = 20;
for (const b of Object.keys(BODIES)) {
  const body = BODIES[b](), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
  const settled = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet" });
  for (const st of settled) {
    const n1 = st.ns + 1, line = [];
    for (const [kind, sig] of [["w", 0.00005], ["w", 0.0001], ["w", 0.0002], ["smooth", 0.0002]]) {
      let folded = 0;
      for (let d = 1; d <= D; d++) {
        let a = (0x9e3779b9 ^ (7000 + d)) | 0;
        const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
        const g = F.cloneField(st);
        if (kind === "w") for (let v = 0; v < g.nu * n1; v++) { const k = 1 - g.hold[v]; for (let c = 0; c < 3; c++) g.mid[3 * v + c] += gauss() * sig * k; }
        else { // sum of 4 low-frequency modes per axis over (j,s), unit variance overall
          const modes = []; for (let m = 0; m < 4; m++) modes.push([gauss(), gauss(), gauss(), 1 + rnd() * 2, 1 + rnd() * 2, rnd() * 6.28, rnd() * 6.28]);
          for (let v = 0; v < g.nu * n1; v++) { const j = Math.floor(v / n1) / (g.nu - 1), s = (v % n1) / st.ns, k = 1 - g.hold[v];
            for (const [x, y, z, fj, fs, pj, ps] of modes) { const w = Math.sin(fj * Math.PI * j + pj) * Math.sin(fs * Math.PI * s + ps) * Math.SQRT2 * sig * k; g.mid[3*v] += x*w; g.mid[3*v+1] += y*w; g.mid[3*v+2] += z*w; } }
        }
        F.refit(g, true);
        if (Fo.selfIntersections(A.meshOf(g, false)).length) folded++;
      }
      line.push(`${kind}${sig * 1000}mm ${folded}/${D}`);
    }
    const raw0 = Fo.selfIntersections(A.meshOf(st, false)).length;
    console.log(b.padEnd(7), st.belly.padEnd(13), "settled selfX", String(raw0).padEnd(3), line.join("  "));
  }
}
