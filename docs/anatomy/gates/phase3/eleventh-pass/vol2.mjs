// Trapezius (and the other sheets) raw vs settled, bones only, 4 bodies; FLUSH=0 for the tenth-pass behaviour.
const R = new URL("../../../../../", import.meta.url).pathname;
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Sh = await import(R + "dist/anatomy/muscle/sheet.js");
const Fo = await import(R + "dist/anatomy/validate/folds.js");
if (process.env.FLUSH === "0") Sh.sheetOverride.flushEnds = false;
const BODIES = { ref: () => bodyOf({}), male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body, female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body };
const ids = (process.env.IDS ?? "trapezius").split(",");
for (const [b, mk] of Object.entries(BODIES)) {
  const body = mk(), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
  for (const id of ids) {
    const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
    const t0 = process.cpuUsage();
    const st = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(F.cloneField(f)) });
    const cpu = process.cpuUsage(t0);
    for (const f of st) {
      const r = raws.find((x) => x.belly === f.belly), fr = Fo.foldsOf(A.meshOf(r, false)), fs = Fo.foldsOf(A.meshOf(f, false));
      let thinned = 0; for (let i = 0; i < f.half.length; i++) if (r.half[i] - f.half[i] > 1e-7) thinned++;
      console.log(`${b} ${f.belly}: vol raw ${(r.volume / r.target).toFixed(4)} settled ${(f.volume / f.target).toFixed(4)} | thinned by settle ${thinned} | selfX raw ${fr.selfIntersections} settled ${fs.selfIntersections} | crossed ${fr.crossedSections.length}/${fs.crossedSections.length} inv ${fr.invertedSections.length}/${fs.invertedSections.length} | cpu ${((cpu.user + cpu.system) / 1e6).toFixed(1)} s`);
    }
  }
}
