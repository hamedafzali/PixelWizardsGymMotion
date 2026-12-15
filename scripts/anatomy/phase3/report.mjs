// Phase 3 gate (experimental): one side's muscles on one body, one perturbation seed, one builder, measured per
// muscle at each stage with the repo's own validators (src/anatomy/validate/report.ts), through the pipeline the
// viewer uses (fieldsInOrder). Read-only on the repo; writes one JSON.
//
//   npm run build && node scripts/anatomy/phase3/report.mjs --body ref|male|female|varied --seed 0 --builder sheet --out run.json
//   node scripts/anatomy/phase3/summarise.mjs runs/*.json > table.md
//
// Stages: raw (each field as its builder made it: FieldOptions.onRaw), laid (packed and laid over what is beneath,
// before collide: MusclesOptions.onLaid), final (after collide).
//
// Seed 0 is the unperturbed control. Seed > 0 (the sixth pass's harness, GATE.md §0.40; the field made smooth in the
// eleventh pass, §0.78): one mulberry32 stream for collide gap × (1 + U(−0.10, 0.10)) and rounds 16 + U{−2…+2};
// then every field as fieldsOf returns it (MusclesOptions.perturb) gets its own stream, seeded by the seed and the
// field's name (so the same muscle on the same seed gets the same noise whichever builder or candidate made the
// others, and whatever order they come in). Each node's draw is N(0, 1) per axis; the draws are smoothed over the
// grid by a Gaussian of NOISE_LEN nodes each way and rescaled so each node's displacement is still N(0, 0.20 mm) per
// axis: neighbouring nodes move together (correlation exp(−d²/(4·NOISE_LEN²)) at d nodes apart) rather than
// independently, which on a sheet a few tenths of a millimetre thick turned neighbouring nodes' faces through each
// other (§0.73). Scaled by (1 − hold) so attachment pins stay exact; normals refitted (keeping a sheet's end-row
// rule, §0.69), volume remeasured. Per field the run records the thinnest local thickness and the displacement
// against the thickness there.
//
// --override '<json>': sheetOverride for a candidate (e.g. '{"perPart":true,"only":["trapezius"]}', the trapezius per-part candidate).
//
// Per muscle: folds (the five checks), self-intersecting pairs, attachment error (worst point, mm), volume ratio,
// bone (strict, deepest mm), overlap (worst depth against any other muscle, and how many over 1 mm), continuity,
// build CPU (approximate: CPU between consecutive raw builds; the first muscle laid after a packed segment carries
// the packing). The run also records the build order, each sheet's laid-over neighbours, and a hash of the final
// meshes (the same body and seed must give the same hash: determinism).
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
// --root <tree>: measure another built tree (an A/B against an earlier candidate); its stages without the hooks are left out.
const repo = fileURLToPath(new URL("../../..", import.meta.url));
const root = flag("--root", repo).replace(/\/?$/, "/");
const which = flag("--body", "ref"), seed = +flag("--seed", "0"), builder = flag("--builder", "sheet"), out = flag("--out"), side = +flag("--side", "0");
if (!out) throw new Error("--out <file.json>");

const { bindPose } = await import(`${root}dist/frames.js`);
const { bodyOf, solve } = await import(`${root}dist/index.js`);
const A = await import(`${root}dist/anatomy/index.js`);
const F = await import(`${root}dist/anatomy/muscle/fascicles.js`);
// The measures are always this repo's validators, whichever tree built the fields.
const V = await import(`${repo}dist/anatomy/index.js`);

const BODIES = {
  ref: () => bodyOf({}),
  male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body,
};
const body = BODIES[which]();
const override = flag("--override");
if (override) Object.assign((await import(`${root}dist/anatomy/muscle/sheet.js`)).sheetOverride, JSON.parse(override));
const sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk), bones = new A.Obstacles(skel.prims);

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(0x9e3779b9 ^ seed);
const gaussOf = (r) => () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** Correlation length of the noise, in nodes (authored). */
const NOISE_LEN = 2;
const SIGMA = 0.0002, gap = seed ? F.GAP * (1 + (rnd() * 0.2 - 0.1)) : F.GAP, rounds = seed ? 16 + Math.floor(rnd() * 5) - 2 : 16;
const nameSeed = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const noiseStats = {};
const perturb = (fs) => {
  for (const f of fs) {
    const n1 = f.ns + 1, N = f.nu * n1, gauss = gaussOf(mulberry32((0x9e3779b9 ^ seed ^ nameSeed(`${f.id}/${f.belly}/${f.side}`)) >>> 0));
    const white = new Float64Array(N * 3);
    for (let i = 0; i < white.length; i++) white[i] = gauss();
    const R = Math.ceil(3 * NOISE_LEN), w = (d) => Math.exp(-(d * d) / (2 * NOISE_LEN * NOISE_LEN));
    const before = Float64Array.from(f.mid);
    let minT = Infinity, worstR = 0, worstD = 0;
    const ratios = [];
    for (let j = 0; j < f.nu; j++) for (let s = 0; s < n1; s++) {
      const v = j * n1 + s, k = 1 - f.hold[v];
      let w2 = 0;
      const acc = [0, 0, 0];
      for (let jj = Math.max(0, j - R); jj <= Math.min(f.nu - 1, j + R); jj++) for (let ss = Math.max(0, s - R); ss <= Math.min(n1 - 1, s + R); ss++) {
        const ww = w(jj - j) * w(ss - s);
        w2 += ww * ww;
        for (let c = 0; c < 3; c++) acc[c] += ww * white[3 * (jj * n1 + ss) + c];
      }
      const norm = 1 / Math.sqrt(w2);
      for (let c = 0; c < 3; c++) f.mid[3 * v + c] += acc[c] * norm * SIGMA * k;
      if (k > 0) {
        const d = Math.hypot(f.mid[3 * v] - before[3 * v], f.mid[3 * v + 1] - before[3 * v + 1], f.mid[3 * v + 2] - before[3 * v + 2]), t = 2 * f.half[v];
        if (s > 0 && s < f.ns) { minT = Math.min(minT, t); ratios.push(d / t); worstR = Math.max(worstR, d / t); }
        worstD = Math.max(worstD, d);
      }
    }
    ratios.sort((a, b) => a - b);
    noiseStats[`${f.id}/${f.belly}`] = { minThickMm: +(minT * 1000).toFixed(3), maxDispMm: +(worstD * 1000).toFixed(3), dispOverThickMax: +worstR.toFixed(2), dispOverThickP90: +(ratios[Math.floor(0.9 * ratios.length)] ?? 0).toFixed(3) };
    // keepEnds: a field that carries its builder's end-row normal rule keeps it (GATE.md §0.69); for every other
    // field (no rule) this is the same refit as before.
    F.refit(f, true);
    F.remeasure(f);
  }
};

const cpuNow = () => {
  const u = process.cpuUsage();
  return (u.user + u.system) / 1e6;
};
const key = (f) => `${f.id}/${f.belly}`;
const raw = new Map(), cpu = new Map(), laidOver = {};
let laid = null, last = cpuNow();
const t0 = last;
const finals = [
  ...A.fieldsInOrder(sk, skel.prims, side, {
    builder,
    onRaw: (f) => {
      const now = cpuNow();
      cpu.set(key(f), now - last);
      last = now;
      raw.set(key(f), f);
    },
    onLaidOver: (id, _s, over, absent) => (laidOver[id] = { over, absent }),
    onLaid: (all) => (laid = all.map(F.cloneField)),
    collide: { gap, rounds },
    ...(seed ? { perturb } : {}),
  }),
];
const buildCpu = cpuNow() - t0;

const recOf = (id) => A.MUSCLE_LIST.find((r) => r.id === id);
function measure(fields) {
  const meshes = fields.map((f) => V.meshOf(f, false));
  const rows = {};
  fields.forEach((f, i) => {
    const r = V.muscleReport(f, recOf(f.id), sk, bones, { builder, names: skel, mesh: meshes[i] });
    const { at, ...rest } = r;
    rows[key(f)] = { ...rest, foldStations: at.foldStations.length, overlapWorst: 0, overlapPairs: 0, overlapWith: "" };
  });
  for (const o of V.overlapPairs(meshes)) {
    for (const [a, b] of [[o.a, o.b], [o.b, o.a]]) {
      const row = rows[key(fields[a])];
      row.overlapPairs++;
      if (o.depth > row.overlapWorst) Object.assign(row, { overlapWorst: o.depth, overlapWith: key(fields[b]) });
    }
  }
  for (const row of Object.values(rows)) if (row.overlapPairs) row.fails.push("overlap");
  return rows;
}
const order = finals.map(key);
const stages = { raw: raw.size ? measure(order.map((k) => raw.get(k))) : null, laid: laid ? measure(laid) : null, final: measure(finals) };
for (const k of order) stages.final[k].cpu = cpu.get(k) ?? null;

const hash = createHash("sha256");
for (const f of finals) for (const a of [f.mid, f.normal, f.half]) hash.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const result = {
  body: which, seed, builder, side, root, override: override ? JSON.parse(override) : null, noiseLen: seed ? NOISE_LEN : 0, noise: noiseStats, gapMm: +(gap * 1000).toFixed(4), rounds, sigmaMm: seed ? 0.2 : 0,
  cpuS: +buildCpu.toFixed(1), order: [...new Set(finals.map((f) => f.id))], laidOver, hash: hash.digest("hex"), stages,
};
writeFileSync(out, JSON.stringify(result));
console.log(`${which} seed ${seed} ${builder}: ${buildCpu.toFixed(1)} s CPU, hash ${result.hash.slice(0, 12)}`);
