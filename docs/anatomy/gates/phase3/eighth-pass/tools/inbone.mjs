// §2: every fixed attachment point the sheet builder lays to that lies inside bone, per body. node inbone.mjs <dist> <body>
const [D, which] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const O = await import(D + "/anatomy/muscle/obstacles.js");
const SH = await import(D + "/anatomy/muscle/sheet.js");
const body = which === "ref" ? bodyOf({}) : which === "varied" ? A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body : A.fitSkeleton({ sex: which, stature: which === "male" ? 1.756 : 1.63 }).body;
const sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
for (const id of Object.keys(SH.SHEETS)) {
  SH.sheetDiag.length = 0;
  F.fieldsOf(A.MUSCLE_LIST.find((r) => r.id === id), sk, 0, new O.Obstacles(bones), { builder: "sheet" });
  for (const d of SH.sheetDiag) console.log(JSON.stringify({ body: which, belly: `${d.id}/${d.belly}`, side: d.side, pointsInBone: d.pointsInBone, missed: d.missed, aponeuroses: d.aponeuroses.map((x) => ({ label: x.label, lengthMm: x.lengthMm })) }));
}
