const R = new URL("../../../../../", import.meta.url).pathname;
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Sh = await import(R + "dist/anatomy/muscle/sheet.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
const rec = A.MUSCLE_LIST.find((r) => r.id === "trapezius");
for (const conv of [false, true]) {
  Sh.sheetOverride.converge = conv; Sh.sheetOverride.log = []; Sh.SHEETS.trapezius.converge = { insertion: ["ascending"] };
  F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet" });
  const L = Sh.sheetOverride.log.find((x) => x.iChain);
  console.log("converge", conv);
  let prev = null;
  for (const [lab, u] of L.iChain) { console.log("  ", lab.padEnd(28), u.map((x) => (x * 1000).toFixed(0)).join(","), prev ? "gap " + (Math.hypot(u[0]-prev[0],u[1]-prev[1])*1000).toFixed(0) : ""); prev = u; }
  console.log("  I:", L.I.map((p) => p.map((x) => (x * 1000).toFixed(0)).join(",")).join(" | "));
}
