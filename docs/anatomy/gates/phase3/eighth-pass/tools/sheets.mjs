// All five sheet muscles' raw fields, one line each. node sheets.mjs <dist> [variant] [body] ; env OVR='{"noDrape":true}'
const [D, variant = "sheet", which = "ref"] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js"); const B = await import(D + "/anatomy/validate/bone.js");
const SH = await import(D + "/anatomy/muscle/sheet.js"); Object.assign(SH.sheetOverride, JSON.parse(process.env.OVR ?? "{}"));
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), layer = A.layerOf("skeleton", sk), bones = layer.prims, bo = new A.Obstacles(bones);
const ids = (process.env.IDS ?? "trapezius,pectoralis-major,gluteus-maximus,serratus-anterior,latissimus-dorsi").split(",");
let tot = 0;
for (const id of ids) {
  const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
  SH.sheetDiag.length = 0;
  F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), { builder: variant, onRaw: (f) => raws.push(f) });
  for (const f of raws) {
    const m = M.meshOf(f, false), fo = FO.foldsOf(m), bc = B.boneCrossing(m, bo, layer);
    const apo = (SH.sheetDiag.find((d) => d.belly === f.belly)?.aponeuroses ?? []), apoL = new Set(apo.map((x) => rec.id + "." + x.label));
    const pts = A.attachmentsOf(rec).filter(({ label }) => (f.belly === rec.id || label.split(".")[1] === f.belly) && !apoL.has(label)).flatMap(({ a }) => A.attachmentPoints(a, sk, 0));
    const reach = Math.max(0, ...A.attachmentReach(A.Solid.of(m), pts)) * 1000;
    const bone = Math.max(bc.surface?.depth ?? 0, bc.interior?.depth ?? 0, bc.through?.depth ?? 0) * 1000;
    const hist = {}; for (const s of fo.intersectStations) hist[s] = (hist[s] ?? 0) + 1;
    tot += fo.selfIntersections + fo.crossedSections.length + fo.invertedSections.length + fo.backward.length;
    console.log(`${(id + "/" + f.belly).padEnd(32)} X${String(fo.selfIntersections).padStart(5)} cr${String(fo.crossedSections.length).padStart(3)} inv${String(fo.invertedSections.length).padStart(3)} tw${fo.twist.toFixed(0).padStart(4)} bk${String(fo.backward.length).padStart(3)} vol ${(m.volume / f.target).toFixed(3)} bone ${bone.toFixed(1)} reach ${reach.toFixed(1)}${apo.length ? " apo " + apo.map((x) => x.label.split(".").slice(1).join(".") + ":" + x.lengthMm).join(",") : ""}  st ${Object.keys(hist).join(",")}${process.env.CR ? " cr " + fo.crossedSections.join(",") : ""}`);
  }
}
console.log("total fold count", tot);
