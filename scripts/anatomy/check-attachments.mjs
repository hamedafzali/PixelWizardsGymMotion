// Checks every muscle attachment point against its own bone's surface on the
// reference skeleton, and suggests a point on the surface for any that is off.
//
//   npx tsc -p . && node scripts/anatomy/check-attachments.mjs [limit-mm] [muscle-id ...]
//
// Prints each point's signed distance (mm, negative inside) to the surface of
// the bone it is written on. For points beyond the limit (default 8 mm) it
// prints the nearest surface point in the bone's frame: paste it as `pt(...)`,
// or adjust the landmark offset. Attachments onto soft tissue (an aponeurosis,
// a ligament) sit off the bone by design and are marked.

const dist = new URL("../../dist/", import.meta.url).href;
const { bindPose, boneFrames } = await import(dist + "frames.js");
const { bodyOf, layerOf, solve } = await import(dist + "index.js");
const { field } = await import(dist + "sdf.js");
const { boneIndex, onBone } = await import(dist + "anatomy/layer.js");
const { MUSCLES } = await import(dist + "anatomy/reference/muscles/index.js");
const { attachmentsOf, refPoint } = await import(dist + "anatomy/muscle/attachments.js");

const [limitArg, ...only] = process.argv.slice(2);
const limit = Number(limitArg ?? 8) / 1000;
const body = bodyOf({});
const sk = solve(bindPose(body), body);
const frames = boneFrames(sk);
const skeleton = layerOf("skeleton", sk, body);
const byBone = new Map();
skeleton.bone.forEach((b, i) => { if (skeleton.tissue[i] === "bone") byBone.set(b, [...(byBone.get(b) ?? []), i]); });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

let off = 0, n = 0;
for (const rec of Object.values(MUSCLES)) {
  if (only.length && !only.includes(rec.id)) continue;
  for (const { label, a } of attachmentsOf(rec)) {
    const fi = boneIndex(a.bone, 0), F = frames[fi], idx = byBone.get(fi) ?? [];
    const f = (p) => field(skeleton.prims, idx, p[0], p[1], p[2]);
    const grad = (p) => {
      const e = 1e-4;
      const g = [0, 1, 2].map((i) => { const u = [...p], v = [...p]; u[i] += e; v[i] -= e; return (f(u) - f(v)) / (2 * e); });
      const l = Math.hypot(...g);
      return g.map((v) => v / l);
    };
    a.at.forEach((at, k) => {
      n++;
      let q = onBone(frames, a.bone, 0, refPoint(at), body);
      const d = f(q);
      const soft = a.tissue === "aponeurosis" ? " (aponeurosis)" : "";
      const line = `${`${label}#${k}`.padEnd(50)} ${a.bone.padEnd(6)} ${(d * 1000).toFixed(1).padStart(7)} mm${soft}`;
      if (Math.abs(d) <= limit) { if (only.length) console.log(line); return; }
      off++;
      for (let j = 0; j < 30; j++) { const v = f(q), g = grad(q); q = q.map((x, i) => x - v * g[i]); }
      const r = q.map((v, i) => v - F.o[i]);
      const p = [dot(r, F.x), dot(r, F.y), dot(r, F.z)].map((v) => +v.toFixed(4));
      console.log(`${line}  → pt(${p.join(", ")})`);
    });
  }
}
console.log(`${off} of ${n} attachment point(s) more than ${limit * 1000} mm from their bone's surface`);
