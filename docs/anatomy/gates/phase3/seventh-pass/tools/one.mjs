// One muscle's raw field (against bare bones), with where its folds and bone hits are. node one.mjs <dist> <id> [variant]
const [D, id, variant = "sections"] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js"); const B = await import(D + "/anatomy/validate/bone.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), layer = A.layerOf("skeleton", sk), bones = layer.prims, bo = new A.Obstacles(bones);
const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), { builder: variant, onRaw: (f) => raws.push(f) });
for (const f of raws) {
  const m = M.meshOf(f, false), fo = FO.foldsOf(m), bc = B.boneCrossing(m, bo, layer);
  const hist = {}; for (const s of fo.intersectStations) hist[s] = (hist[s] ?? 0) + 1;
  console.log(f.belly, "selfX", fo.selfIntersections, "at", JSON.stringify(hist), "crossed", fo.crossedSections.join(","), "twist", fo.twist.toFixed(1), "@", fo.twistAt, "back", fo.backward.join(","));
  for (const k of ["surface", "interior", "through"]) if (bc[k]) console.log("  bone", k, (bc[k].depth * 1000).toFixed(2), "mm s", bc[k].station.toFixed(1), "j", bc[k].path.toFixed(1), bc[k].bone);
  const n1 = f.ns + 1, H = []; for (let s = 0; s < n1; s++) H.push((f.half[6 * n1 + s] * 1000).toFixed(1));
  console.log("  half(mid path) mm:", H.join(" "));
}
