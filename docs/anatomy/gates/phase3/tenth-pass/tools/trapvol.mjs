// Trapezius (and other sheets): volume ratio raw → settled with generic normals vs kept end rows; bones-only obstacles.
const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
for (const id of ["trapezius", "serratus-anterior", "pectoralis-major", "gluteus-maximus", "latissimus-dorsi"]) {
  const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
  F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
  for (const raw of raws) {
    const r = (f) => (f.volume / f.target).toFixed(4);
    const a = F.cloneField(raw), b = F.cloneField(raw);
    F.settle(a, new A.Obstacles(skel.prims), undefined, false); F.settle(b, new A.Obstacles(skel.prims), undefined, true);
    // end-row-only effect: the raw field with generic normals
    const c = F.cloneField(raw); F.refit(c, false); const d = F.cloneField(raw); F.refit(d, true);
    console.log(`${id}/${raw.belly}`.padEnd(32), "rule", raw.endNormals ?? "-", "raw", r(raw), "settled generic", r(a), "kept", r(b), "| raw refit generic", r(c), "kept", r(d));
  }
}
