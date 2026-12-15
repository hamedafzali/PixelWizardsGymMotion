// A raw field's rungs in its own station planes: per station, x across and z up of each path relative to the station centroid, plus pin depths.
const [D, id, variant = "sections", which = ""] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js");
const O = await import(D + "/anatomy/muscle/obstacles.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims, ob = new O.Obstacles(bones);
const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
F.fieldsOf(rec, sk, 0, ob, { builder: variant, onRaw: (f) => raws.push(f) });
for (const f of raws) {
  if (which && f.belly !== which) continue;
  const n1 = f.ns + 1, P = (j, s) => [0, 1, 2].map((c) => f.mid[(j * n1 + s) * 3 + c]);
  console.log(f.belly, "pins:", f.pins.map((p) => `${Math.floor(p.node / n1)},${p.node % n1}${p.deep ? "d" : ""} depth ${(-ob.exact(...p.p) * 1000).toFixed(1)}`).join(" | "));
  for (const s of [0, 1, 2, 4, 8, 16, 24, 30, 31, 32]) {
    const a = P(0, s), b = P(f.nu - 1, s), w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const steps = []; for (let j = 1; j < f.nu; j++) { const p = P(j - 1, s), q = P(j, s); steps.push((Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * 1000).toFixed(1)); }
    const nn = []; for (let j = 0; j < f.nu; j += 3) { const o = (j * n1 + s) * 3; nn.push(f.normal.slice(o, o + 3).map((x) => x.toFixed(2)).join(",")); }
    console.log(` s${s} chord ${(w * 1000).toFixed(1)} steps ${steps.join(" ")} | n ${nn.join(" ")} | h ${(f.half[6 * n1 + s] * 1000).toFixed(1)}`);
  }
}
