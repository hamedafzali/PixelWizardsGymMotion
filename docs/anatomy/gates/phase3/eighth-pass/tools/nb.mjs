// Eighth pass: which already-laid neighbour makes a sheet fail in the pipeline? node nb.mjs <dist> <body> <sheetId>
// Lays every muscle before <sheetId> exactly as stages.mjs does (seed 0), then builds the sheet against bones + each one neighbour.
const [D, which = "ref", target = "serratus-anterior"] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const P = await import(D + "/anatomy/muscle/pack.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const FO = await import(D + "/anatomy/validate/folds.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const opts = { builder: "sheet" }, order = M.buildOrder(), packed = new Map(), bare = new O.Obstacles(bones), laid = [];
for (const seg of P.segmentsOf(sk, 0)) {
  const members = order.filter((r) => P.inSegment(r, seg)), fields = members.map((r) => F.fieldsOf(r, sk, 0, bare, opts));
  P.packSegment(fields.flat(), seg, bare); for (const f of fields.flat()) F.settle(f, bare);
  members.forEach((r, i) => packed.set(r.id, fields[i]));
}
const ob = new O.Obstacles(bones);
for (const fs of packed.values()) for (const f of fs) { ob.add(M.obstacleOf(f)); laid.push(f); }
const rec = A.MUSCLE_LIST.find((r) => r.id === target);
const show = (tag, o) => { const raws = []; F.fieldsOf(rec, sk, 0, o, { ...opts, onRaw: (f) => raws.push(f) }); console.log(tag.padEnd(40), raws.map((f) => { const m = M.meshOf(f, false), fo = FO.foldsOf(m); return `${f.belly} X${fo.selfIntersections} cr${fo.crossedSections.length} v${(m.volume / f.target).toFixed(3)}`; }).join(" | ")); };
for (const r of order) { if (r.id === target) break; if (!packed.has(r.id)) for (const f of F.fieldsOf(r, sk, 0, ob, opts)) { ob.add(M.obstacleOf(f)); laid.push(f); } }
show("bones only", new O.Obstacles(bones));
show("pipeline (all laid before it)", ob);
for (const f of laid) { const o = new O.Obstacles(bones); o.add(M.obstacleOf(f)); show("bones + " + f.id + "/" + f.belly, o); }
