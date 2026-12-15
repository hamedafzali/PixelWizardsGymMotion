const R = "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk);
const rec = A.MUSCLE_LIST.find((r) => r.id === "trapezius"), raws = [];
F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
const raw = raws[0], b = F.cloneField(raw);
F.settle(b, new A.Obstacles(skel.prims), undefined, true);
const n1 = raw.ns + 1, v = (f) => (F.volumeOf ? 0 : 0);
const vol = (mid, normal, half) => { const g = F.cloneField(raw); g.mid.set(mid); g.normal.set(normal); g.half.set(half); F.remeasure(g); return (g.volume / raw.target).toFixed(4); };
console.log("raw", vol(raw.mid, raw.normal, raw.half), "settled", vol(b.mid, b.normal, b.half));
console.log("settled mid+normal, raw half", vol(b.mid, b.normal, raw.half), "| raw mid+normal, settled half", vol(raw.mid, raw.normal, b.half));
console.log("settled mid, raw normal, raw half", vol(b.mid, raw.normal, raw.half));
// where halves changed
let endLoss = 0, inLoss = 0, nThin = 0; for (let j = 0; j < raw.nu; j++) for (let s = 0; s < n1; s++) { const i = j * n1 + s, d = raw.half[i] - b.half[i]; if (d > 1e-7) { nThin++; if (s === 0 || s === raw.ns) endLoss += d; else inLoss += d; } }
console.log("nodes thinned", nThin, "end-row half lost mm", (endLoss * 1000).toFixed(2), "interior", (inLoss * 1000).toFixed(2));
let maxMove = 0, nm = 0; for (let i = 0; i < raw.nu * n1; i++) { const d = Math.hypot(b.mid[3*i]-raw.mid[3*i], b.mid[3*i+1]-raw.mid[3*i+1], b.mid[3*i+2]-raw.mid[3*i+2]); if (d > 1e-6) nm++; maxMove = Math.max(maxMove, d); }
console.log("nodes moved", nm, "of", raw.nu * n1, "max mm", (maxMove * 1000).toFixed(2));
