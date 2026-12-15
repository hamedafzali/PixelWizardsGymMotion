// Stricter bone check on every muscle of one body: node bonestrict.mjs <repo> <body> [out.json]
const R = process.argv[2], D = R + "/dist", which = process.argv[3] ?? "ref";
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), layer = A.layerOf("skeleton", sk), bones = layer.prims, ob = new A.Obstacles(bones);
const stage = process.argv[5] ?? "final";
const fields = stage === "built" ? A.buildOrder().flatMap((r) => A.fieldsOf(r, sk, 0, new A.Obstacles(bones), {})) : [...A.fieldsInOrder(sk, bones, 0, {})];
const t0 = process.cpuUsage(); const rows = [];
for (const f of fields) {
  const m = A.meshOf(f, false), c = A.boneCrossing(m, ob, layer), face = A.boneDepth(m, ob);
  const h = (x) => x && { depth: +(x.depth * 1000).toFixed(2), station: x.station, path: x.path, bone: x.bone, at: x.at.map((v) => +(v * 1000).toFixed(1)) };
  rows.push({ muscle: `${f.id}/${f.belly}`, ns: f.ns, faceCheck: +(face.worst * 1000).toFixed(2), surface: h(c.surface), interior: h(c.interior), through: h(c.through), surfaceOver: c.surfaceOver, interiorOver: c.interiorOver, throughEdges: c.throughEdges });
}
const cpu = (process.cpuUsage(t0).user + process.cpuUsage(t0).system) / 1e6;
const bad = rows.filter((r) => r.surface || r.interior || r.through);
console.log(which, stage, "muscles", rows.length, "failing strict:", bad.length, "| face check >0.5mm:", rows.filter((r) => r.faceCheck > 0.5).length, "| check cpu s", cpu.toFixed(1));
for (const r of bad.sort((a, b) => Math.max(b.surface?.depth ?? 0, b.interior?.depth ?? 0, b.through?.depth ?? 0) - Math.max(a.surface?.depth ?? 0, a.interior?.depth ?? 0, a.through?.depth ?? 0)))
  console.log("  ", r.muscle.padEnd(42), "face", String(r.faceCheck).padStart(5), "| surf", r.surface ? `${r.surface.depth} ${r.surface.bone} s${(+r.surface.station).toFixed(1)}` : "-", "| int", r.interior ? `${r.interior.depth} ${r.interior.bone} s${r.interior.station} j${r.interior.path} (${r.interiorOver})` : "-", "| thru", r.through ? `${r.through.depth} ${r.through.bone} s${r.through.station} (${r.throughEdges})` : "-");
if (process.argv[4]) (await import("node:fs")).writeFileSync(process.argv[4], JSON.stringify(rows, null, 1));
