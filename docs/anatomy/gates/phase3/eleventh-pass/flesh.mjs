const R = new URL("../../../../../", import.meta.url).pathname;
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Sh = await import(R + "dist/anatomy/muscle/sheet.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
const rec = A.MUSCLE_LIST.find((r) => r.id === "trapezius"), raws = [];
Sh.sheetDiag.length = 0;
F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(F.cloneField(f)) });
const f = raws[0], n1 = f.ns + 1;
console.log("spans", f.spans.map((s) => `${s.part} ${s.u0.toFixed(3)}-${s.u1.toFixed(3)} tend ${s.tendinous}`).join(" | "));
console.log("U", Array.from(F.U).map((x) => x.toFixed(3)).join(" "));
for (let j = 0; j < f.nu; j++) { const L = []; for (let s = 0; s < n1; s++) L.push((f.half[j*n1+s]*1000).toFixed(1)); console.log(`j${j} flesh ${f.flesh[2*j].toFixed(3)}-${f.flesh[2*j+1].toFixed(3)} end ${f.mid.slice((j*n1+f.ns)*3,(j*n1+f.ns)*3+3).map(x=>(x*1000).toFixed(0)).join(",")} half ${L.filter((_,i)=>i%4==0).join(" ")}`); }
const d = Sh.sheetDiag.at(-1); console.log("ichain", d.insertionChain.join(" → ")); console.log("apo", JSON.stringify(d.aponeuroses));
