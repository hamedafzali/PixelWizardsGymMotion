// Apply sections() to built fields; count crossings (with and without the shared diagonal), folds, volume.
const R = process.argv[2], D = R + "/dist", which = process.argv[3] ?? "ref", stage = process.argv[4] ?? "built";
const { bindPose } = await import(D + "/frames.js");
const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js");
const F = await import(D + "/anatomy/muscle/fascicles.js");
const M = await import(D + "/anatomy/muscle/mesh.js");
const O = await import(D + "/anatomy/muscle/obstacles.js");
const S = await import(D + "/anatomy/muscle/section.js");
const FO = await import(D + "/anatomy/validate/folds.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const fields = stage === "built" ? M.buildOrder().flatMap((r) => F.fieldsOf(r, sk, 0, new O.Obstacles(bones), {})) : [...A.fieldsInOrder(sk, bones, 0, {})];
function reindex(m, nu) { const around = m.around, ix = m.index.slice(); let o = 0;
  for (let s = 0; s + 1 < m.along; s++) for (let c = 0; c < around; c++) { const a = s * around + c, b = s * around + ((c + 1) % around), d = a + around, e = b + around; if (c >= nu - 1) ix.set([a, d, e, a, e, b], o); else ix.set([a, d, b, b, d, e], o); o += 6; }
  return { ...m, index: ix }; }
const T = { before: 0, after: 0, afterDiag: 0, crossedB: 0, crossedA: 0, unsolved: 0, short: 0, clean: 0 }; const rows = [];
for (const f of fields) {
  const m0 = M.meshOf(f, false), b = FO.selfIntersections(m0).length, cb = FO.foldsOf(m0).crossedSections.length;
  const rep = S.sections(f);
  const m1 = M.meshOf(f, false), a = FO.selfIntersections(m1).length, ad = FO.selfIntersections(reindex(m1, f.nu)).length, ca = FO.foldsOf(m1).crossedSections.length;
  T.before += b; T.after += a; T.afterDiag += ad; T.crossedB += cb; T.crossedA += ca; T.unsolved += rep.unsolved.length; T.flipped = (T.flipped ?? 0) + rep.flipped; T.short = Math.max(T.short, rep.volumeShort); if (!ad) T.clean++;
  rows.push([`${f.id}/${f.belly}`, b, a, ad, cb, ca, rep.unsolved.length, rep.volumeShort.toFixed(3)]);
}
console.log(which, stage, JSON.stringify(T), "of", fields.length);
for (const r of rows.sort((x, y) => y[3] - x[3]).slice(0, +(process.argv[5] ?? 20))) console.log("  ", r[0].padEnd(42), r.slice(1).join(" / "));
