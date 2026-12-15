// The volume loop's trace for one muscle. node iters.mjs <dist> <id> ; env OVR
const [D, id] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const SH = await import(D + "/anatomy/muscle/sheet.js"); Object.assign(SH.sheetOverride, JSON.parse(process.env.OVR ?? "{}")); SH.sheetOverride.log = [];
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims, raws = [];
F.fieldsOf(A.MUSCLE_LIST.find((r) => r.id === id), sk, 0, new O.Obstacles(bones), { builder: "sheet", onRaw: (f) => raws.push(f) });
for (const l of SH.sheetOverride.log) if (l.iter) console.log(`r${l.round} it${l.it} k0 ${l.k0.toFixed(4)} vol ${l.vol.toFixed(3)}`);
for (const f of raws) console.log("final field vol", (f.volume / f.target).toFixed(3), "mesh", (M.meshOf(f, false).volume / f.target).toFixed(3));
