// Builds one layer of one body for examples/current.html, off the page's thread.
// Every array posted back is exactly what a library call returned (see the table
// in current.html); the only thing added here is the muscle names, concatenated.
//
//   { id, body: "reference"|"male"|"female", layer: "skeleton"|"muscles"|"skin", h? }
import { bodyOf, meshField, solve } from "../dist/index.js";
import { bindPose } from "../dist/frames.js";
import { envelopeOf, fitSkeleton, layerOf, sinewOf } from "../dist/anatomy/index.js";

const BODIES = {
  reference: () => bodyOf({}),
  male: () => fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => fitSkeleton({ sex: "female", stature: 1.63 }).body,
};

let held = { body: null };
function skeletonOf(name) {
  if (held.body !== name) {
    const body = BODIES[name]();
    held = { body: name, sk: solve(bindPose(body), body) };
  }
  return held;
}

self.onmessage = ({ data: job }) => {
  const t0 = performance.now();
  try {
    const w = skeletonOf(job.body);
    let out;
    if (job.layer === "skeleton") {
      const m = meshField((w.bones ??= layerOf("skeleton", w.sk)).prims, job.h);
      out = { position: m.position, normal: m.normal, index: m.index };
    } else if (job.layer === "skin") {
      const e = envelopeOf(w.sk, { h: job.h });
      out = { position: e.position, normal: e.normal, index: e.index };
    } else {
      // One mesh a muscle and side, its flesh and tendon from the layer's own shapes.
      const layer = layerOf("muscles", w.sk);
      const ms = layer.parts.map((p, k) => {
        const prims = layer.prims.filter((_, i) => layer.part[i] === k), m = meshField(prims, job.h);
        return { name: `${p.name}/${p.side ?? "midline"}`, position: m.position, normal: m.normal, index: m.index, tissue: sinewOf(layer, prims, m) };
      });
      const n = ms.reduce((s, m) => s + m.position.length / 3, 0);
      const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), tissue = new Float32Array(n), owner = new Uint16Array(n);
      const index = new Uint32Array(ms.reduce((s, m) => s + m.index.length, 0));
      const ids = [];
      let v = 0, t = 0;
      ms.forEach((m, k) => {
        position.set(m.position, v * 3); normal.set(m.normal, v * 3); tissue.set(m.tissue, v); owner.fill(k, v, v + m.tissue.length);
        for (let i = 0; i < m.index.length; i++) index[t + i] = m.index[i] + v;
        v += m.position.length / 3; t += m.index.length;
        ids.push(m.name);
      });
      out = { position, normal, index, tissue, owner, ids, meshes: ms.length };
    }
    const buffers = Object.values(out).flatMap((a) => (ArrayBuffer.isView(a) ? [a.buffer] : []));
    postMessage({ id: job.id, layer: job.layer, ms: performance.now() - t0, ...out }, buffers);
  } catch (e) {
    postMessage({ id: job.id, layer: job.layer, error: String(e?.stack ?? e) });
  }
};
