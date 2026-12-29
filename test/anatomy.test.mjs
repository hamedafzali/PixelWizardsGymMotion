import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, cycleLength, envelopeOf, fitSkeleton, landmarksOf, layerOf, meshField, MOTIONS, MUSCLES, primDist, resolveMotion, sample, SKELETAL_LANDMARKS, skinOf, solve } from "../dist/index.js";

const standing = (body) => solve(sample(resolveMotion(MOTIONS["e-curl"], body).motion, 0).pose, body);

// Landmark heights as fractions of stature: ANSUR II male means (stature 1756 mm).
const ANSUR = {
  vertex: 1,
  tragion: 0.925,
  menton: 0.87,
  sternalNotch: 0.822,
  acromion: 0.821,
  iliacCrest: 0.607,
  greaterTrochanter: 0.53,
  lateralMalleolus: 0.039,
};
const height = (lm, name) => (lm[name] ?? lm[`${name}L`])[1];

describe("skeleton layer", () => {
  const body = bodyOf({});
  const sk = standing(body);
  const lm = landmarksOf(sk);

  it("names every landmark, on both sides where it is sided", () => {
    for (const p of Object.values(lm)) assert.ok(p.every(Number.isFinite));
    assert.ok(lm.acromionL && lm.acromionR && lm.iliacCrestL && lm.iliacCrestR && lm.vertex);
    assert.ok(Object.keys(lm).length > Object.keys(SKELETAL_LANDMARKS).length);
    assert.ok(lm.acromionL[0] > 0 && lm.acromionR[0] < 0, "L is the figure's left (+x)");
  });

  it("puts the head, trunk and leg landmarks at anthropometric heights", () => {
    for (const [name, f] of Object.entries(ANSUR)) {
      const off = height(lm, name) - f * body.height;
      assert.ok(Math.abs(off) < 0.02, `${name} ${(off * 100).toFixed(1)} cm from ${f} of stature`);
    }
  });

  it("puts the arm landmarks at anthropometric heights on a body fitted to the population", () => {
    // The reference figure's arms are ~7 cm short and stay so (the exercises are authored on it);
    // a fitted body's are not. Wrist height isn't one of the measures fitted.
    const fit = fitSkeleton({ sex: "male", stature: 1.756 });
    const at = landmarksOf(standing(fit.body));
    assert.ok(Math.abs(height(at, "radialStyloid") - 0.485 * 1.756) < 0.02, `radial styloid ${height(at, "radialStyloid").toFixed(3)}`);
    assert.ok(Math.abs(fit.measured.wristheight - fit.target.wristheight) < 0.01, `wrist ${fit.measured.wristheight.toFixed(3)} vs ${fit.target.wristheight.toFixed(3)}`);
    assert.ok(height(lm, "radialStyloid") > 0.485 * body.height + 0.04, "the reference figure keeps its short arms");
  });

  it("matches the trunk's breadths", () => {
    const across = (name) => lm[`${name}L`][0] - lm[`${name}R`][0];
    assert.ok(Math.abs(across("acromion") - 0.41) < 0.02, `biacromial ${across("acromion").toFixed(3)}`);
    assert.ok(Math.abs(across("iliacCrest") - 0.285) < 0.015, `bi-iliac ${across("iliacCrest").toFixed(3)}`);
    assert.ok(across("greaterTrochanter") > 0.31 && across("greaterTrochanter") < 0.35, `bitrochanteric ${across("greaterTrochanter").toFixed(3)}`);
  });

  it("follows another body", () => {
    const tall = bodyOf({ height: 1.95 });
    const t = landmarksOf(standing(tall));
    for (const name of ["vertex", "acromion", "greaterTrochanter"]) {
      const ratio = height(t, name) / height(lm, name);
      assert.ok(Math.abs(ratio - 1.95 / body.height) < 0.02, `${name} scales by ${ratio.toFixed(3)}`);
    }
  });

  it("meshes within budget", () => {
    const layer = layerOf("skeleton", sk);
    assert.equal(layer.prims.length, layer.tissue.length);
    const t0 = performance.now();
    const m = meshField(layer.prims, 0.004);
    const ms = performance.now() - t0;
    assert.ok(ms < 5000, `meshed in ${ms.toFixed(0)} ms`);
    let top = -Infinity;
    for (let i = 1; i < m.position.length; i += 3) top = Math.max(top, m.position[i]);
    assert.ok(Math.abs(top - body.height) < 0.015, `skull top at ${top.toFixed(3)}`);
    // No cracks: every edge is shared by more than one triangle (four where two bones just touch).
    const edges = new Map();
    for (let t = 0; t < m.index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const [a, b] = [m.index[t + e], m.index[t + ((e + 1) % 3)]];
        const key = Math.min(a, b) * m.position.length + Math.max(a, b);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    const open = [...edges.values()].filter((n) => n === 1).length;
    assert.equal(open, 0, `${open} open edges`);
  });
});

/** Edges used by a single triangle: holes in the surface. */
function openEdges(m) {
  const edges = new Map();
  for (let t = 0; t < m.index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const [a, b] = [m.index[t + e], m.index[t + ((e + 1) % 3)]];
      const key = Math.min(a, b) * m.position.length + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  return [...edges.values()].filter((n) => n === 1).length;
}

describe("muscle layer", () => {
  const body = bodyOf({});
  const sk = standing(body);
  const layer = layerOf("muscles", sk);
  const shapesOf = (name, side = 0, l = layer) => {
    const k = l.parts.findIndex((p) => p.name === name && (p.side ?? 0) === side);
    assert.ok(k >= 0, name);
    return l.prims.filter((_, i) => l.part[i] === k);
  };
  const centre = (p) => (p.kind === 3 ? [0, 1, 2].map((i) => (p.a[i] + p.b[i] + p.c[i]) / 3) : p.kind === 1 ? [0, 1, 2].map((i) => (p.a[i] + p.b[i]) / 2) : p.c);
  const span = (prims) => {
    const c = prims.map(centre);
    let far = 0;
    for (const a of c) for (const b of c) far = Math.max(far, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    return far;
  };

  it("names every muscle and covers every highlight group", () => {
    for (const p of layer.parts) assert.ok(p.name);
    const groups = new Set(layer.parts.map((p) => p.group).filter(Boolean));
    for (const g of groups) assert.ok(MUSCLES.includes(g), g);
    assert.deepEqual(MUSCLES.filter((g) => !groups.has(g) && g !== "full body" && g !== "cardio"), []);
    assert.ok(layer.parts.filter((p) => p.side === 0).length >= 40, "about forty muscles a side");
  });

  it("mirrors the sides", () => {
    const [l, r] = [0, 1].map((side) => shapesOf("biceps brachii", side).map(centre));
    assert.ok(l.every((p) => p[0] > 0.1) && r.every((p) => p[0] < -0.1), "L is the figure's left (+x)");
    // Mirrored sheets split their quads the other way, so compare the muscles' mean centres.
    const mean = (ps) => [0, 1, 2].map((i) => ps.reduce((s, p) => s + p[i], 0) / ps.length);
    const [ml, mr] = [mean(l), mean(r)];
    assert.ok(Math.abs(ml[0] + mr[0]) < 0.005 && Math.abs(ml[1] - mr[1]) < 0.005 && Math.abs(ml[2] - mr[2]) < 0.005, `${ml} vs ${mr}`);
  });

  it("lies on the bones and on the muscles beneath", () => {
    // Per muscle, the median gap from its underside to the nearest bone or other muscle.
    const under = [...layerOf("skeleton", sk).prims.filter((p) => !p.sub), ...layer.prims];
    for (const [k, info] of layer.parts.entries()) {
      if (info.side === 1) continue;
      const mine = layer.prims.filter((_, i) => layer.part[i] === k);
      const rest = under.filter((p) => !mine.includes(p));
      const gaps = mine.filter((_, i) => i % Math.ceil(mine.length / 25) === 0).map((p) => {
        const q = centre(p);
        const r = p.kind === 3 ? (p.t[0] + p.t[1] + p.t[2]) / 3 : p.kind === 1 ? (p.ra + p.rb) / 2 : 0;
        let d = Infinity;
        for (const o of rest) d = Math.min(d, primDist(o, ...q));
        return d - r;
      });
      const median = gaps.sort((a, b) => a - b)[gaps.length >> 1];
      assert.ok(median < 0.015 && median > -0.015, `${info.name} ${(median * 100).toFixed(1)} cm off`);
    }
  });

  it("meshes each muscle whole", () => {
    for (const name of ["deltoid", "biceps brachii", "latissimus dorsi", "external oblique", "gluteus maximus", "gastrocnemius"]) {
      const m = meshField(shapesOf(name), 0.005);
      assert.ok(m.index.length > 0, name);
      assert.equal(openEdges(m), 0, `${name} has holes`);
    }
  });

  it("rounds each belly and runs it into tendon at both ends", () => {
    for (const name of ["biceps brachii", "gastrocnemius"]) {
      const k = layer.parts.findIndex((p) => p.name === name && (p.side ?? 0) === 0);
      const order = layer.prims.map((_, i) => i).filter((i) => layer.part[i] === k).sort((a, b) => centre(layer.prims[b])[1] - centre(layer.prims[a])[1]);
      const sinew = (a) => a.reduce((s, i) => s + layer.sinew[i], 0) / a.length;
      const [n, e] = [order.length, Math.ceil(order.length * 0.05)];
      assert.ok(sinew(order.slice(0, e)) > 0.5 && sinew(order.slice(-e)) > 0.5, `${name} ends are fibre`);
      assert.ok(sinew(order.slice(Math.floor(n * 0.35), Math.ceil(n * 0.65))) < 0.1, `${name} belly is tendon`);
    }
    // Across its middle the biceps is about as deep as it is wide, not a flat strap.
    const m = meshField(shapesOf("biceps brachii"), 0.005);
    const ys = m.position.filter((_, j) => j % 3 === 1);
    const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
    const slice = [...ys.keys()].filter((v) => Math.abs(ys[v] - mid) < 0.005);
    const extent = (axis) => Math.max(...slice.map((v) => m.position[v * 3 + axis])) - Math.min(...slice.map((v) => m.position[v * 3 + axis]));
    assert.ok(Math.min(extent(0), extent(2)) / Math.max(extent(0), extent(2)) > 0.6, `${extent(0).toFixed(3)} × ${extent(2).toFixed(3)} m`);
  });

  it("skins each vertex to the bones the muscle spans", () => {
    const prims = shapesOf("biceps brachii");
    const m = meshField(prims, 0.005);
    const { index, weight } = skinOf(layer, prims, m);
    const spans = new Set(prims.map((p) => layer.follows[p.tag]));
    for (let v = 0; v < index.length / 4; v++) {
      assert.ok(spans.has(index[v * 4]) && spans.has(index[v * 4 + 1]));
      assert.ok(weight[v * 4] >= 0.5 && Math.abs(weight[v * 4] + weight[v * 4 + 1] - 1) < 1e-6);
    }
    // Most of the belly moves with the humerus; the ends blend toward the shoulder blade and the forearm.
    const upper = [...index].filter((b, i) => i % 4 === 0 && b === 3).length;
    assert.ok(upper / (index.length / 4) > 0.8, `${upper} of ${index.length / 4} on the humerus`);
  });

  it("shortens the biceps as the elbow bends", () => {
    const motion = resolveMotion(MOTIONS["e-curl"], body).motion;
    const top = layerOf("muscles", solve(sample(motion, cycleLength(motion) / 2).pose, body));
    const [straight, bent] = [span(shapesOf("biceps brachii")), span(shapesOf("biceps brachii", 0, top))];
    assert.ok(bent < straight - 0.03, `${straight.toFixed(3)} → ${bent.toFixed(3)} m`);
  });

  it("follows another body", () => {
    const tall = bodyOf({ height: 1.95 });
    const t = layerOf("muscles", standing(tall));
    const ratio = span(shapesOf("gastrocnemius", 0, t)) / span(shapesOf("gastrocnemius"));
    assert.ok(Math.abs(ratio - 1.95 / body.height) < 0.03, `calf scales by ${ratio.toFixed(3)}`);
  });
});

describe("skin layer", () => {
  const body = bodyOf({});
  const sk = solve(bindPose(body), body);
  // CPU time, not the clock's: a laptop that naps mid-run would fail a wall-clock budget.
  const t0 = process.cpuUsage();
  const skin = envelopeOf(sk);
  const ms = (process.cpuUsage(t0).user + process.cpuUsage(t0).system) / 1000;
  const P = skin.position;
  const n = P.length / 3;
  /** Skin vertices within `dy` of height `y`. */
  const slice = (y, e = skin, dy = 0.006) => {
    const out = [];
    for (let v = 0; v < e.position.length / 3; v++) if (Math.abs(e.position[v * 3 + 1] - y) < dy) out.push([e.position[v * 3], e.position[v * 3 + 1], e.position[v * 3 + 2]]);
    return out;
  };
  const breadth = (pts) => Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));

  it("meshes a closed surface within budget, normals out", () => {
    // GitHub's shared runners are slower: 15.4 s there on 2026-12-29, about 4 s on a laptop.
    const budget = process.env.GITHUB_ACTIONS ? 30000 : 15000;
    assert.ok(ms < budget, `${ms.toFixed(0)} ms of CPU, budget ${budget}`);
    const uses = new Map();
    const I = skin.index;
    for (let t = 0; t < I.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [I[t + k], I[t + ((k + 1) % 3)]];
        const key = Math.min(a, b) * n + Math.max(a, b);
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    const odd = [...uses.values()].filter((c) => c % 2).length;
    assert.equal(odd, 0, "no open edges");
    // Winding and normals agree, and the enclosed volume is positive and a body's (about a litre per kilo).
    let [vol, agree] = [0, 0];
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
      const u = [0, 1, 2].map((i) => b[i] - a[i]);
      const w = [0, 1, 2].map((i) => c[i] - a[i]);
      const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      vol += (a[0] * x[0] + a[1] * x[1] + a[2] * x[2]) / 6;
      if ([I[t], I[t + 1], I[t + 2]].reduce((d, v) => d + x[0] * skin.normal[v * 3] + x[1] * skin.normal[v * 3 + 1] + x[2] * skin.normal[v * 3 + 2], 0) > 0) agree++;
    }
    assert.ok(agree / (I.length / 3) > 0.995, `normals agree ${(agree / (I.length / 3)).toFixed(4)}`);
    assert.ok(vol > 0.065 && vol < 0.1, `volume ${(vol * 1000).toFixed(1)} L`);
  });

  it("stands the body's height, soles on the floor", () => {
    const ys = Array.from({ length: n }, (_, v) => P[v * 3 + 1]);
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    assert.ok(Math.abs(hi - body.height) < 0.012, `top ${hi.toFixed(3)} of ${body.height.toFixed(3)}`);
    assert.ok(Math.abs(lo) < 0.01, `soles at ${lo.toFixed(3)}`);
  });

  it("lies its fat out over the body beneath", () => {
    const prims = ["skeleton", "muscles"].flatMap((l) => layerOf(l, sk).prims.filter((p) => !p.sub));
    const over = [];
    for (let v = 0; v < n; v += 97) over.push(Math.min(...prims.map((p) => primDist(p, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]))) - skin.fat[v]);
    over.sort((a, b) => a - b);
    const mid = over[over.length >> 1];
    assert.ok(Math.abs(mid) < 0.002, `median ${(mid * 1000).toFixed(1)} mm off its fat`);
  });

  it("keeps the thighs apart and the hips a man's breadth", () => {
    const lm = landmarksOf(sk);
    const crotch = lm.pubicSymphysis[1] - 0.1;
    for (const y of [crotch - 0.05, crotch - 0.15]) {
      const inner = Math.min(...slice(y).filter((p) => Math.abs(p[2]) < 0.05).map((p) => Math.abs(p[0])));
      assert.ok(inner > 0.005, `skin ${(inner * 100).toFixed(1)} cm from the midline at ${y.toFixed(2)} m`);
    }
    // Hip breadth (ANSUR II men: 34–37 cm), measured clear of the arms.
    const hips = breadth(slice(lm.greaterTrochanterL[1]).filter((p) => Math.abs(p[0]) < 0.25));
    assert.ok(hips > 0.33 && hips < 0.41, `hips ${(hips * 100).toFixed(1)} cm`);
  });

  it("thickens with fat, and a woman's sits on the hips", () => {
    const lm = landmarksOf(sk);
    const at = (o, y) => breadth(slice(y, envelopeOf(sk, { h: 0.01, ...o }), 0.01).filter((p) => Math.abs(p[0]) < 0.25));
    const waist = lm.iliacCrestL[1] + 0.04;
    const [lean, heavy] = [at({ fat: 0.5 }, waist), at({ fat: 2 }, waist)];
    assert.ok(heavy > lean + 0.015, `waist ${(lean * 100).toFixed(1)} → ${(heavy * 100).toFixed(1)} cm`);
    const hip = lm.greaterTrochanterL[1];
    assert.ok(at({ female: 1 }, hip) > at({}, hip) + 0.008, "wider at the hips");
  });

  it("blends the frames across the joints", () => {
    let blended = 0;
    for (let v = 0; v < n; v++) {
      const w = skin.skinWeight.subarray(v * 4, v * 4 + 4);
      assert.ok(Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 1e-4);
      if (w[0] < 0.9) blended++;
    }
    assert.ok(blended / n > 0.1 && blended / n < 0.7, `${((blended / n) * 100).toFixed(0)}% blended`);
  });
});
