// Meshes one bone or one muscle for examples/anatomy.html, off the page's
// thread: the page sends the body, the pose and which part, and gets back the
// arrays three.js draws. A pool of these meshes a body in parallel.
//
//   { id, build, sk, layer: "skeleton" | "muscles" | "skin", group, h, fat?, female? }
//
// `sk` is the solved skeleton the parts are meshed in; the worker keeps its
// layers for the later jobs of the same `build`.
//
// `group` is a rig frame for the skeleton (each bone is meshed whole and moved
// rigidly) and a part index for the muscles (each is meshed and skinned); the
// skin is one piece, meshed in the bind pose (envelopeOf) and skinned.
import { envelopeOf, fibresOf, layerOf, meshField, occlusion, primDist, sinewOf, skinOf } from "../dist/index.js";

const COLOURS = { bone: 0xe8dcc4, cartilage: 0xc6d9dc, disc: 0x7fa3bf, tooth: 0xeee6d2, muscle: 0xa8473c, tendon: 0xd8d9d3 };

/** A hex colour in three.js's linear working space (as `Color.setHex` gives it). */
const linear = (hex) => [16, 8, 0].map((s) => {
  const c = ((hex >> s) & 255) / 255;
  return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

// The last build's skeleton and layers: a build sends many parts in one pose.
let current = { build: -1 };
function layerFor({ build, sk, layer }) {
  if (current.build !== build) current = { build, sk, layers: {} };
  return (current.layers[layer] ??= layerOf(layer, current.sk));
}

/**
 * Unit vectors per vertex averaged with their neighbours' (`passes` times):
 * shading normals, as a sheet is a union of flat slabs whose creases would
 * catch the light, and fibre directions, which jump from slab to slab.
 */
function smoothed(m, field, passes = 3) {
  const n = m.position.length / 3;
  const nb = (m.ring ??= (() => {
    const nb = Array.from({ length: n }, () => new Set());
    for (let t = 0; t < m.index.length; t += 3)
      for (let e = 0; e < 3; e++) nb[m.index[t + e]].add(m.index[t + ((e + 1) % 3)]).add(m.index[t + ((e + 2) % 3)]);
    return nb;
  })());
  let cur = field;
  for (let k = 0; k < passes; k++) {
    const next = new Float32Array(cur.length);
    for (let v = 0; v < n; v++) {
      let [x, y, z] = [cur[v * 3], cur[v * 3 + 1], cur[v * 3 + 2]];
      for (const u of nb[v]) [x, y, z] = [x + cur[u * 3], y + cur[u * 3 + 1], z + cur[u * 3 + 2]];
      const l = Math.hypot(x, y, z) || 1;
      next.set([x / l, y / l, z / l], v * 3);
    }
    cur = next;
  }
  return cur;
}

/** A bone: each vertex the colour of the tissue of the nearest shape, darker in hollows. */
function bone(layer, prims, h) {
  const m = meshField(prims, h);
  const n = m.position.length / 3;
  const open = occlusion(prims, m);
  const colour = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const [x, y, z] = [m.position[v * 3], m.position[v * 3 + 1], m.position[v * 3 + 2]];
    let best = Infinity;
    let tissue = "bone";
    for (const i of m.near(v)) {
      const p = prims[i];
      if (p.sub) continue;
      const d = primDist(p, x, y, z);
      if (d < best) [best, tissue] = [d, layer.tissue[p.tag]];
    }
    // Hollows (eye sockets, the nose, joint gaps) take less light, as they would under a sky.
    const dim = 0.2 + 0.8 * open[v] ** 2;
    colour.set(linear(COLOURS[tissue]).map((c) => c * dim), v * 3);
  }
  return { position: m.position, normal: m.normal, index: m.index, colour };
}

/** A muscle: red fibre running into pearly tendon, skinned to the bones it hangs from, with its fibre directions for the grain. */
function muscle(layer, prims, name, h) {
  const m = meshField(prims, h);
  const normal = smoothed(m, m.normal);
  const n = m.position.length / 3;
  const open = occlusion(prims, m);
  // Neighbouring muscles differ a little in shade, so their borders read.
  const hash = [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7) / 997;
  const fibre = linear(COLOURS.muscle).map((c) => c * (0.82 + 0.36 * hash));
  const tendon = linear(COLOURS.tendon);
  const sinew = sinewOf(layer, prims, m);
  const colour = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const dim = 0.2 + 0.8 * open[v] ** 2;
    for (let i = 0; i < 3; i++) colour[v * 3 + i] = (fibre[i] + (tendon[i] - fibre[i]) * sinew[v]) * dim;
  }
  const { index: skinIndex, weight: skinWeight } = skinOf(layer, prims, m);
  // The grain is laid out from the muscle's own middle, so where the fibres turn it bends rather than shears.
  const mid = [0, 1, 2].map((i) => m.position.reduce((s, x, j) => (j % 3 === i ? s + x : s), 0) / n);
  const rest = m.position.map((x, j) => x - mid[j % 3]);
  return { name, position: m.position, normal, index: m.index, colour, skinIndex, skinWeight, sinew, fibre: smoothed(m, fibresOf(layer, prims, m), 6), rest };
}

self.onmessage = ({ data: job }) => {
  if (job.layer === "skin") {
    const { position, normal, index, skinIndex, skinWeight } = envelopeOf(job.sk, { h: job.h, fat: job.fat, female: job.female });
    const out = { position, normal, index, skinIndex, skinWeight };
    postMessage({ id: job.id, layer: job.layer, group: job.group, ...out }, Object.values(out).map((a) => a.buffer));
    return;
  }
  const layer = layerFor(job);
  const by = job.layer === "skeleton" ? layer.bone : layer.part;
  const prims = layer.prims.filter((_, i) => by[i] === job.group);
  const out = job.layer === "skeleton" ? bone(layer, prims, job.h) : muscle(layer, prims, layer.parts[job.group].name, job.h);
  postMessage({ id: job.id, layer: job.layer, group: job.group, ...out }, Object.values(out).flatMap((a) => (a?.buffer ? [a.buffer] : [])));
};
