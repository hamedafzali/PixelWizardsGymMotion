// A station's ring in the plane square to the centroid line (as validate/folds), and which of its segments cross. node ring.mjs <dist> <id> <s> [belly]
const [D, id, S, belly] = process.argv.slice(2);
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const F = await import(D + "/anatomy/muscle/fascicles.js"); const O = await import(D + "/anatomy/muscle/obstacles.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const SH = await import(D + "/anatomy/muscle/sheet.js"); Object.assign(SH.sheetOverride, JSON.parse(process.env.OVR ?? "{}"));
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims, raws = [];
F.fieldsOf(A.MUSCLE_LIST.find((r) => r.id === id), sk, 0, new O.Obstacles(bones), { builder: "sheet", onRaw: (f) => raws.push(f) });
const f = raws.find((x) => !belly || x.belly === belly), m = M.meshOf(f, false), { position: p, along, around } = m, s = +S;
const V = (v) => [p[3 * v], p[3 * v + 1], p[3 * v + 2]], sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], un = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const cen = (k) => { const c = [0, 0, 0]; for (let i = 0; i < around; i++) for (let q = 0; q < 3; q++) c[q] += p[(k * around + i) * 3 + q] / around; return c; };
const t = un(sub(cen(Math.min(along - 1, s + 1)), cen(Math.max(0, s - 1)))), e1 = un(Math.abs(t[0]) < 0.9 ? cross(t, [1, 0, 0]) : cross(t, [0, 1, 0])), e2 = cross(t, e1), c = cen(s);
const ring = Array.from({ length: around }, (_, i) => { const d = sub(V(s * around + i), c); return [dot(d, e1), dot(d, e2), dot(d, t)]; });
console.log("ring (mm, e1 e2 | along t):", ring.map((r, i) => `${i}:${(r[0] * 1000).toFixed(0)},${(r[1] * 1000).toFixed(0)}|${(r[2] * 1000).toFixed(0)}`).join(" "));
const X = (a, b, q, d) => { const o = (u, v, w) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])); return o(a, b, q) * o(a, b, d) < 0 && o(q, d, a) * o(q, d, b) < 0; };
for (let i = 0; i < around; i++) for (let k = i + 2; k < around; k++) { if (i === 0 && k === around - 1) continue; if (X(ring[i], ring[(i + 1) % around], ring[k], ring[(k + 1) % around])) console.log("cross", i, "-", i + 1, "x", k, "-", (k + 1) % around); }
