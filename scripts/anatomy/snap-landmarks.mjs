// Checks every bony landmark against the reference skeleton's bone surface,
// and suggests a snapped position and normal for any that are off it.
//
//   npx tsc -p . && node scripts/anatomy/snap-landmarks.mjs [limit-mm] [id ...]
//
// For each landmark it prints the signed distance to the bone surface (mm,
// negative inside) and, when that exceeds the limit (default 0.5 mm), the
// nearest surface point and its outward normal in the bone's frame, ready to
// paste into src/anatomy/reference/landmarks.ts. Authoring a new landmark:
// add it with a guess, run this, paste the suggestion, and check it in the
// viewer's landmark mode.

const dist = new URL("../../dist/", import.meta.url).href;
const { bindPose, boneFrames, BONE } = await import(dist + "frames.js");
const { bodyOf, layerOf, solve } = await import(dist + "index.js");
const { field } = await import(dist + "sdf.js");
const { onBone } = await import(dist + "anatomy/layer.js");
const { LANDMARKS } = await import(dist + "anatomy/reference/landmarks.js");

const [limitArg, ...only] = process.argv.slice(2);
const limit = Number(limitArg ?? 0.5) / 1000;
const body = bodyOf({});
const sk = solve(bindPose(body), body);
const frames = boneFrames(sk);
const skeleton = layerOf("skeleton", sk, body);
const all = skeleton.prims.map((_, i) => i);
const f = (p) => field(skeleton.prims, all, p[0], p[1], p[2]);
const grad = (p) => {
  const e = 1e-4;
  const g = [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return (f(a) - f(b)) / (2 * e); });
  const l = Math.hypot(...g);
  return g.map((v) => v / l);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const frameOf = (bone) => frames[typeof BONE[bone] === "number" ? BONE[bone] : BONE[bone][0]];

let off = 0;
for (const l of Object.values(LANDMARKS)) {
  if (l.type !== "bony" || (only.length && !only.includes(l.id))) continue;
  // Left side: the frame the definitions are written in (reference stretch is 1).
  let q = onBone(frames, l.bone, 0, l.p, body);
  const d = f(q);
  const line = `${l.id.padEnd(28)} ${(d * 1000).toFixed(2).padStart(7)} mm`;
  if (Math.abs(d) <= limit) { console.log(line); continue; }
  off++;
  for (let k = 0; k < 20; k++) { const v = f(q), g = grad(q); q = q.map((x, i) => x - v * g[i]); }
  const F = frameOf(l.bone), r = q.map((v, i) => v - F.o[i]), g = grad(q);
  const p = [dot(r, F.x), dot(r, F.y), dot(r, F.z)].map((v) => +v.toFixed(4));
  const n = [dot(g, F.x), dot(g, F.y), dot(g, F.z)].map((v) => +v.toFixed(2));
  console.log(`${line}  → p ${JSON.stringify(p)}  n ${JSON.stringify(n)}${l.approx ? `  (${l.approx})` : ""}`);
}
console.log(`${off} landmark(s) more than ${limit * 1000} mm from the bone surface`);
