// One quad's corners: mid, normal, half, and the warp check. node quad.mjs <dist> <id> <j> <s> [belly] ; env OVR
const [D, id, J, S, belly] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const O = await import(D + "/anatomy/muscle/obstacles.js");
const SH = await import(D + "/anatomy/muscle/sheet.js"); Object.assign(SH.sheetOverride, JSON.parse(process.env.OVR ?? "{}"));
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const rec = A.MUSCLE_LIST.find((r) => r.id === id), raws = [];
F.fieldsOf(rec, sk, 0, new O.Obstacles(bones), { builder: "sheet", onRaw: (f) => raws.push(f) });
const f = raws.find((x) => !belly || x.belly === belly), n1 = f.ns + 1;
const g = (a, j, s) => [0, 1, 2].map((c) => a[(j * n1 + s) * 3 + c]);
for (const [j, s] of [[+J, +S], [+J + 1, +S], [+J, +S + 1], [+J + 1, +S + 1]]) console.log(`j${j} s${s} mid ${g(f.mid, j, s).map((x) => (x * 1000).toFixed(1))} n ${g(f.normal, j, s).map((x) => x.toFixed(2))} half ${(f.half[j * n1 + s] * 1000).toFixed(2)}`);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], j = +J, s = +S;
const p00 = g(f.mid, j, s), p10 = g(f.mid, j + 1, s), p01 = g(f.mid, j, s + 1), p11 = g(f.mid, j + 1, s + 1);
const n = [0, 1, 2].map((c) => g(f.normal, j, s)[c] + g(f.normal, j + 1, s)[c] + g(f.normal, j, s + 1)[c] + g(f.normal, j + 1, s + 1)[c]), l = Math.hypot(...n);
console.log("warp mm", (dot([0, 1, 2].map((c) => p00[c] + p11[c] - p10[c] - p01[c]), n) / l * 1000).toFixed(2), "outer", f.outer);
