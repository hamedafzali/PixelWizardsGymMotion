// Phase 4 gate checks: the audit's K1–K9 as measurements, plus anthropometry
// against ANSUR II (±1 conditional SD), on a skin mesh of a body in the
// anthropometric pose.
//
// usage: node gate.mjs <ABSOLUTE dist> [out.json] [--skin <module.mjs>] [--body ref|male|female]
//   --skin: a module exporting `skinFor(D, A, sk, body, sex)` -> { position: Float32Array, index: Uint32Array }
//           (triangles). Default: today's skin, envelopeOf(sk) (female: 1 for the female body).
//
// Every threshold below is either ANSUR II (sourced, conditional on sex and the
// body's measured skeleton) or AUTHORED (labelled, with its reason). VISUAL items
// are listed for the render sheets and are never passed by this script.
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const D = args[0];
const out = args[1] && !args[1].startsWith("--") ? args[1] : null;
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const which = opt("--body", "ref");
const skinMod = opt("--skin", null);

const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js");
const S = await import(D + "/anatomy/validate/section.js");

const sex = which === "female" ? "female" : "male";
const body = which === "ref" ? bodyOf({}) : which === "male" ? A.fitSkeleton({ sex: "male", stature: 1.756 }).body : A.fitSkeleton({ sex: "female", stature: 1.63 }).body;
const sk = solve(A.anthropometricPose(body), body);
const L = A.landmarkPositions(sk, body, { sex });

const t0 = process.cpuUsage();
const skin = skinMod ? await (await import(skinMod)).skinFor(D, A, sk, body, sex) : A.envelopeOf(sk, { female: sex === "female" ? 1 : 0 });
const ct = process.cpuUsage(t0);
const P = skin.position, F = skin.index, NV = P.length / 3, NT = F.length / 3;
const v = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];

// ---------- mesh basics
const edges = new Map();
for (let f = 0; f < NT; f++) for (let e = 0; e < 3; e++) {
  const a = F[3 * f + e], b = F[3 * f + ((e + 1) % 3)], k = a < b ? a * NV + b : b * NV + a;
  edges.set(k, (edges.get(k) ?? 0) + 1);
}
let open = 0, nonManifold = 0;
for (const c of edges.values()) c === 1 ? open++ : c > 2 && nonManifold++;
const parent = Int32Array.from({ length: NV }, (_, i) => i);
const find = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
for (let f = 0; f < NT; f++) for (let e = 1; e < 3; e++) parent[find(F[3 * f])] = find(F[3 * f + e]);
const comps = new Set(); for (let i = 0; i < NV; i++) comps.add(find(i));

// ---------- section helpers
const UP = [0, 1, 0];
const ringsAt = (origin, n = UP) => S.section(P, F, 3, origin, n);
// Tape girth: the convex hull of the ring in its plane (a tape bridges hollows).
function hullPerimeter(ring, n) {
  const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = cr(n, ref); const l = Math.hypot(...u); u = u.map((x) => x / l); const w = cr(n, u);
  const pts = ring.map(({ p }) => [p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * w[0] + p[1] * w[1] + p[2] * w[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && x(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (hi.length >= 2 && x(hi.at(-2), hi.at(-1), p) <= 0) hi.pop(); hi.push(p); }
  const h = lo.slice(0, -1).concat(hi.slice(0, -1));
  return h.reduce((s, p, i) => s + Math.hypot(p[0] - h[(i + 1) % h.length][0], p[1] - h[(i + 1) % h.length][1]), 0);
}
const ringAround = (origin, inside, n = UP) => {
  const rs = ringsAt(origin, n).filter((r) => S.encloses(r, inside, n));
  return rs.length ? rs.reduce((a, b) => (S.perimeter(b) < S.perimeter(a) ? b : a)) : null;
};
const extent = (ring, k) => { let lo = Infinity, hi = -Infinity; for (const { p } of ring) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } return [lo, hi]; };
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const nrm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };

// The trunk ring at height y: the ring round the spine–sternum midline.
const trunkAt = (y, z = 0) => ringAround([0, y, 0], [0, y, z]);

// The arms, as capsules (radius from the skin's own section at mid-segment; AUTHORED rule), so trunk measures can leave them out
// (ANSUR takes chest and hip breadth with calipers and chest girth under the arms).
const segDist = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2))); return Math.hypot(...sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])); };
const armSegs = [];
for (const s of [1, -1]) {
  const f = (q) => [s * q[0], q[1], q[2]];
  const segs = [[L.shoulderCentreL, L.elbowCentreL], [L.elbowCentreL, mid(L.radialStyloidL, L.ulnarStyloidL)], [mid(L.radialStyloidL, L.ulnarStyloidL), L.dactylionL]].map(([a, b]) => [f(a), f(b)]);
  for (const [a, b] of segs) {
    // Radius: the median distance from the axis of the mid-segment section's points within 8 cm of it (robust where the arm touches the trunk).
    const c = mid(a, b), n = nrm(sub(b, a));
    const ds = ringsAt(c, n).flat().map(({ p }) => Math.hypot(...sub(p, c))).filter((d) => d < 0.08).sort((x, y) => x - y);
    armSegs.push([a, b, ds.length ? ds[Math.floor(ds.length / 2)] : 0.04]);
  }
}
const onArm = (p) => armSegs.some(([a, b, r]) => segDist(p, a, b) < r);
// Where the skin fuses arm and trunk, cut a horizontal section's points at the junction: on each side, between 60 % of the arm
// axis's x and the axis, the x where the section is thinnest front to back (5 mm bins). With no pinch (thinnest ≥ 85 % of the
// window's thickest), cut 4 cm inside the axis. AUTHORED rule (ANSUR takes trunk breadths and girths without the arms).
const armAxisX = (y, s) => {
  for (let k = 0; k < 3; k++) { const [a, b] = armSegs[(s > 0 ? 0 : 3) + k]; if ((y - a[1]) * (y - b[1]) <= 0) { const t = (y - a[1]) / (b[1] - a[1] || 1); return Math.abs(a[0] + (b[0] - a[0]) * t); } }
  return null;
};
function clipArms(pts, y) {
  let keep = pts;
  for (const s of [1, -1]) {
    const ax = armAxisX(y, s); if (ax === null) continue;
    const bins = new Map();
    for (const { p } of keep) { const x = s * p[0]; if (x < 0.6 * ax || x > ax) continue; const b = Math.floor(x / 0.005); const e = bins.get(b) ?? [Infinity, -Infinity]; bins.set(b, [Math.min(e[0], p[2]), Math.max(e[1], p[2])]); }
    let cut = ax - 0.04;
    if (bins.size > 2) {
      const th = [...bins.entries()].map(([b, [lo, hi]]) => [b, hi - lo]);
      const mn = th.reduce((a, b) => (b[1] < a[1] ? b : a)), mx = Math.max(...th.map((t) => t[1]));
      if (mn[1] < 0.85 * mx) cut = mn[0] * 0.005;
    }
    keep = keep.filter(({ p }) => s * p[0] < cut);
  }
  return keep;
}

// ---------- anthropometry (ANSUR II, conditional on sex, stature and the body's measured skeletal measures)
const known = Object.fromEntries(Object.entries(A.measuresOf(body, sex)).filter(([m]) => A.MEASURES[m]?.kind === "skeletal"));
const cond = A.ANSUR2.conditional(sex, known);
const m = {};
const where = {};
// Waist at the navel: ANSUR's own omphalion height for this body (sourced; the template's navel is not placed yet).
const yWaist = cond.mean.waistheightomphalion; where.waist = "ANSUR conditional omphalion height";
// Chest at the nipples: mesosternale (4th costal level) height. AUTHORED proxy: no skeletal nipple landmark exists until the template's thelion is fitted.
const yChest = L.mesosternale[1]; where.chest = "mesosternale height (authored proxy for thelion)";
{
  const r0 = trunkAt(yChest, L.mesosternale[2] - 0.05), r = r0 && clipArms(r0, yChest);
  if (r && r.length > 10) { m.chestcircumference = hullPerimeter(r, UP); const [x0, x1] = extent(r, 0), [z0, z1] = extent(r, 2); m.chestbreadth = x1 - x0; m.chestdepth = z1 - z0; }
}
{
  const r0 = trunkAt(yWaist, 0.0), r = r0 && clipArms(r0, yWaist);
  if (r && r.length > 10) { m.waistcircumference = hullPerimeter(r, UP); const [x0, x1] = extent(r, 0), [z0, z1] = extent(r, 2); m.waistbreadth = x1 - x0; m.waistdepth = z1 - z0; }
}
// Neck at its base: the plane through cervicale and the sternal notch (ANSUR definition: neck base).
{
  // Perpendicular to the neck axis (base midpoint to the tragion midpoint), at the lowest station whose ring is the neck alone
  // (its breadth no more than the bitragion breadth). AUTHORED rule: ANSUR's base-of-neck tape follows the neck–shoulder junction.
  const base = mid(L.cervicale, L.sternalNotch), top = mid(L.tragionL, L.tragionR), n = nrm(sub(top, base));
  let narrowest = null;
  for (let t = 0; t <= 0.1; t += 0.002) {
    const c = [base[0] + n[0] * t, base[1] + n[1] * t, base[2] + n[2] * t], r = ringAround(c, c, n);
    if (!r) continue;
    const [x0, x1] = extent(r, 0);
    if (!narrowest || x1 - x0 < narrowest.w) narrowest = { w: x1 - x0, t };
    if (x1 - x0 <= L.tragionL[0] - L.tragionR[0]) { m.neckcircumferencebase = hullPerimeter(r, n); where.neck = `${(t * 100).toFixed(1)} cm up the neck axis`; break; }
  }
  if (m.neckcircumferencebase === undefined && narrowest) where.neck = `no neck-only ring within 10 cm; narrowest breadth ${(narrowest.w * 100).toFixed(1)} cm at ${(narrowest.t * 100).toFixed(1)} cm (bitragion ${((L.tragionL[0] - L.tragionR[0]) * 100).toFixed(1)} cm)`;
}
// Crotch: the lowest skin point on the midline between the hip joints.
{
  const pts = ringsAt([0, 0, 0], [1, 0, 0]).flat().map(({ p }) => p).filter((p) => p[1] > L.patellaL[1] + 0.1 && p[1] < L.pubicSymphysis[1] + 0.02 && Math.abs(p[2] - L.hipCentreL[2]) < 0.1);
  if (pts.length) m.crotchheight = Math.min(...pts.map((p) => p[1]));
}
// Buttocks: the height of greatest posterior protrusion between trochanter and crotch; circumference round both legs (hull), arms excluded.
{
  let best = null;
  const yTop = L.greaterTrochanterL[1] + 0.03, yBot = (m.crotchheight ?? L.greaterTrochanterL[1] - 0.12) + 0.01;
  for (let y = yBot; y <= yTop; y += 0.005) {
    const pts = clipArms(ringsAt([0, y, 0]).filter((r) => S.encloses(r, [0, y, 0], UP) || S.encloses(r, [L.hipCentreL[0], y, L.hipCentreL[2]], UP) || S.encloses(r, [L.hipCentreR[0], y, L.hipCentreR[2]], UP)).flat(), y);
    if (!pts.length) continue;
    const back = Math.min(...pts.map(({ p }) => p[2]));
    if (!best || back < best.back) best = { y, back, pts };
  }
  if (best) {
    m.buttockcircumference = hullPerimeter(best.pts, UP);
    const [z0, z1] = extent(best.pts, 2); m.buttockdepth = z1 - z0; where.buttock = `y=${best.y.toFixed(3)}`;
  }
}
// Hip breadth: greatest breadth between the iliac crest and the crotch, arms excluded.
{
  let w = 0;
  for (let y = (m.crotchheight ?? 0.8); y <= L.iliacCrestL[1]; y += 0.005)
    for (const { p } of clipArms(ringsAt([0, y, 0]).filter((r) => S.encloses(r, [0, y, 0], UP) || S.encloses(r, [L.hipCentreL[0], y, L.hipCentreL[2]], UP) || S.encloses(r, [L.hipCentreR[0], y, L.hipCentreR[2]], UP)).flat(), y)) w = Math.max(w, Math.abs(p[0]));
  if (w) m.hipbreadth = 2 * w;
}
// Thigh just below the gluteal fold: 2 cm below the crotch (AUTHORED offset; the audit used 1–4 cm). Left thigh.
const limb = (y, inside) => { const r = ringAround([0, y, 0], inside); return r ? hullPerimeter(r, UP) : undefined; };
if (m.crotchheight) m.thighcircumference = limb(m.crotchheight - 0.02, [L.hipCentreL[0] + 0.01, m.crotchheight - 0.02, L.hipCentreL[2]]);
m.lowerthighcircumference = limb(L.patellaSuperiorL[1] + 0.02, [L.patellaSuperiorL[0], L.patellaSuperiorL[1] + 0.02, L.patellaSuperiorL[2] - 0.05]);
// Calf: greatest circumference between knee and ankle; ankle: least above the malleoli.
{
  let calf = 0, ankle = Infinity;
  const ax = (y) => { const t = (y - L.lateralMalleolusL[1]) / (L.patellaL[1] - L.lateralMalleolusL[1]); const a = mid(L.lateralMalleolusL, L.medialMalleolusL); return [a[0] + (L.patellaL[0] - a[0]) * t, y, a[2] + (L.patellaL[2] - 0.05 - a[2]) * t]; };
  for (let y = L.lateralMalleolusL[1] + 0.03; y < L.patellaL[1] - 0.08; y += 0.005) {
    const g = limb(y, ax(y)); if (!g) continue;
    calf = Math.max(calf, g); if (y < L.lateralMalleolusL[1] + 0.15) ankle = Math.min(ankle, g);
  }
  if (calf) m.calfcircumference = calf; if (ankle < Infinity) m.anklecircumference = ankle;
}
// Wrist over the styloids, perpendicular to the forearm.
{
  const c = mid(L.radialStyloidL, L.ulnarStyloidL), n = nrm(sub(c, L.elbowCentreL ?? L.lateralEpicondyleL));
  // A wrist-only ring (tape ≤ 40 cm, AUTHORED sanity bound); a wrist fused to the hip or thigh gives none, and is reported, not measured.
  const r = ringAround(c, c, n), g = r ? hullPerimeter(r, n) : null;
  if (g !== null && g <= 0.4) m.wristcircumference = g; else where.wrist = g === null ? "no ring round the wrist" : `wrist fused to another part (smallest ring ${(g * 100).toFixed(0)} cm)`;
}
// Bideltoid breadth: greatest breadth of the body between acromion and 15 cm below it.
{
  let w = 0;
  for (let y = L.acromionL[1] - 0.1; y <= L.acromionL[1]; y += 0.005) for (const { p } of ringsAt([0, y, 0]).flat()) w = Math.max(w, Math.abs(p[0]));
  m.bideltoidbreadth = 2 * w;
}
const z = {};
for (const [k, val] of Object.entries(m)) if (val !== undefined && cond.mean[k] !== undefined) z[k] = (val - cond.mean[k]) / cond.sd[k];

// ---------- profiles and roughness
// Points of the sagittal (x = c) or coronal (z = c) section, binned by height; pick per bin.
function profile(axis, c, y0, y1, pick, keep = () => true) {
  const n = axis === "x" ? [1, 0, 0] : [0, 0, 1];
  const o = axis === "x" ? [c, 0, 0] : [0, 0, c];
  const bins = new Map();
  for (const { p } of ringsAt(o, n).flat()) {
    if (p[1] < y0 || p[1] > y1 || !keep(p)) continue;
    const b = Math.round(p[1] / 0.002);
    const cur = bins.get(b);
    if (cur === undefined || pick(p, cur)) bins.set(b, p);
  }
  return [...bins.entries()].sort((a, b) => a[0] - b[0]).map(([, p]) => p);
}
const smooth = (arr, half) => arr.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - half); j <= Math.min(arr.length - 1, i + half); j++) { s += arr[j]; n++; } return s / n; });
// Dihedral roughness: angle between neighbouring triangles' normals, over triangles whose centroid passes `inRegion`.
const triN = new Float32Array(NT * 3), triC = new Float32Array(NT * 3);
for (let f = 0; f < NT; f++) {
  const a = v(F[3 * f]), b = v(F[3 * f + 1]), c = v(F[3 * f + 2]);
  const u = sub(b, a), w = sub(c, a), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
  for (let k = 0; k < 3; k++) { triN[3 * f + k] = n[k] / l; triC[3 * f + k] = (a[k] + b[k] + c[k]) / 3; }
}
const edgeTri = new Map();
for (let f = 0; f < NT; f++) for (let e = 0; e < 3; e++) {
  const a = F[3 * f + e], b = F[3 * f + ((e + 1) % 3)], k = a < b ? a * NV + b : b * NV + a;
  const t = edgeTri.get(k); t ? t.push(f) : edgeTri.set(k, [f]);
}
function roughness(inRegion) {
  const ang = [];
  for (const t of edgeTri.values()) {
    if (t.length !== 2) continue;
    const [f, g] = t;
    if (!inRegion([triC[3 * f], triC[3 * f + 1], triC[3 * f + 2]])) continue;
    const d = triN[3 * f] * triN[3 * g] + triN[3 * f + 1] * triN[3 * g + 1] + triN[3 * f + 2] * triN[3 * g + 2];
    ang.push((Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI);
  }
  ang.sort((a, b) => a - b);
  return { n: ang.length, p95: ang[Math.floor(0.95 * (ang.length - 1))] ?? null, p99: ang[Math.floor(0.99 * (ang.length - 1))] ?? null };
}

// ---------- K checks
const checks = [];
const check = (k, name, value, pass, rule, label) => checks.push({ k, name, value: typeof value === "number" ? +value.toFixed(4) : value, pass, rule, label });
const visual = (k, name) => checks.push({ k, name, value: null, pass: null, rule: "render-sheet review", label: "VISUAL" });
const inZ = (id) => (z[id] === undefined ? false : Math.abs(z[id]) <= 1);

// K1 trunk shape
if (m.chestbreadth && m.chestdepth) {
  const ratio = m.chestbreadth / m.chestdepth, want = cond.mean.chestbreadth / cond.mean.chestdepth;
  check("K1", "chest breadth/depth ratio", ratio, Math.abs(ratio - want) <= 0.1, `|ratio − ANSUR ${want.toFixed(3)}| ≤ 0.10`, "ANSUR mean ratio; 0.10 tolerance AUTHORED (≈ ratio spread from ±1 SD breadth and depth)");
}
check("K1", "chest breadth z", z.chestbreadth ?? null, inZ("chestbreadth"), "|z| ≤ 1", "ANSUR");
check("K1", "chest depth z", z.chestdepth ?? null, inZ("chestdepth"), "|z| ≤ 1", "ANSUR");
{
  // Rib-cage taper into the waist: the waist must be narrower than the chest by at least ANSUR's mean difference − 1 SD of waist breadth.
  const want = cond.mean.chestbreadth - cond.mean.waistbreadth - cond.sd.waistbreadth;
  const got = m.chestbreadth && m.waistbreadth ? m.chestbreadth - m.waistbreadth : null;
  check("K1", "chest − waist breadth (taper), m", got, got !== null && got >= want, `≥ ${want.toFixed(3)} (ANSUR mean difference − 1 SD waist breadth)`, "ANSUR");
}
{
  // Navel: the front midline at the waist height is set back from 3 cm above and below by ≥ 3 mm.
  const pr = profile("x", 0, yWaist - 0.04, yWaist + 0.04, (p, c) => p[2] > c[2]);
  const at = (y) => pr.reduce((a, b) => (Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a), pr[0]);
  const pit = pr.length ? (at(yWaist - 0.03)[2] + at(yWaist + 0.03)[2]) / 2 - Math.min(...pr.filter((p) => Math.abs(p[1] - yWaist) < 0.015).map((p) => p[2])) : null;
  check("K1", "navel pit depth, m", pit, pit !== null && pit >= 0.003, "≥ 0.003", "AUTHORED (a visible umbilicus; no source used)");
}
{
  // Inferior pectoral line: on the mid-clavicular line, the front profile drops ≥ 3 mm within 3 cm below the chest's most anterior point.
  const x = L.clavicleMidL ? L.clavicleMidL[0] : 0.09;
  const pr = profile("x", x, yChest - 0.12, yChest + 0.06, (p, c) => p[2] > c[2], (p) => p[2] > 0);
  let drop = null;
  if (pr.length > 10) {
    // The pectoral bulge: the most anterior point between 4 cm below and 6 cm above the chest line; none (max at the lower edge) reads 0.
    const win = pr.map((p, i) => [p, i]).filter(([p]) => p[1] >= yChest - 0.04);
    const iMax = win.reduce((bi, [p, i]) => (p[2] > pr[bi][2] ? i : bi), win[0][1]);
    const below = pr.slice(0, iMax).filter((p) => pr[iMax][1] - p[1] <= 0.04);
    drop = 0;
    if (below.length && pr[iMax][1] > yChest - 0.035) {
      // Largest step over 1 cm below the pectoral bulge.
      drop = 0;
      for (let i = 0; i < below.length; i++) for (let j = i; j < below.length; j++) if (below[j][1] - below[i][1] <= 0.01) drop = Math.max(drop, below[j][2] - below[i][2]);
    }
  }
  check("K1", "inferior pectoral line step, m", drop, drop !== null && drop >= 0.003, "≥ 0.003 over 1 cm", "AUTHORED (a readable lower pectoral border on the reference body)");
}
visual("K1", "pectoral mass and axillary folds read");

// K2 face
{
  const r = roughness((p) => p[1] > L.menton[1] - 0.005 && p[1] < L.glabella[1] + 0.02 && p[2] > L.tragionL[2] + 0.02 && Math.abs(p[0]) < L.tragionL[0]);
  check("K2", "face dihedral p95, deg", r.p95, r.p95 !== null && r.p95 <= 15, "≤ 15°", "AUTHORED (smooth surface: no voxel steps; p95 of neighbour-normal angle)");
  check("K2", "face dihedral p99, deg", r.p99, r.p99 !== null && r.p99 <= 30, "≤ 30°", "AUTHORED");
}
visual("K2", "eyelids, lips, ears, under-chin shadow");

// K3 neck
check("K3", "neck circumference base z", z.neckcircumferencebase ?? null, inZ("neckcircumferencebase"), "|z| ≤ 1", "ANSUR");

// K4 crotch
check("K4", "crotch height z", z.crotchheight ?? null, inZ("crotchheight"), "|z| ≤ 1", "ANSUR");
{
  const gap = m.crotchheight ? L.greaterTrochanterL[1] - m.crotchheight : null, want = cond.mean.trochanterionheight - cond.mean.crotchheight;
  check("K4", "trochanter − crotch, m", gap, gap !== null && Math.abs(gap - want) <= 0.02, `|gap − ANSUR ${want.toFixed(3)}| ≤ 0.02`, "ANSUR difference of means; 0.02 AUTHORED");
}
visual("K4", "groin and pubic region smooth, no pits");

// K5 buttocks
{
  // The gluteal fold: on the sagittal line through the hip centre, the back profile's sharpest turn over 2 cm below the buttock's protrusion.
  const x = L.hipCentreL[0];
  const pr = profile("x", x, L.midThighL[1], L.iliacCrestL[1], (p, c) => p[2] < c[2], (p) => p[2] < L.hipCentreL[2]);
  let turn = null;
  if (pr.length > 20) {
    turn = 0;
    const step = 5; // 1 cm on 2 mm bins
    for (let i = step; i + step < pr.length; i++) {
      const a = nrm(sub(pr[i], pr[i - step])), b = nrm(sub(pr[i + step], pr[i]));
      turn = Math.max(turn, (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI);
    }
  }
  check("K5", "gluteal fold sharpest turn over 2 cm, deg", turn, turn !== null && turn <= 60, "≤ 60°", "AUTHORED (a rounded fold, not a shelf)");
  // Outer hip: the lateral profile from the iliac crest to mid-thigh has one prominence (the trochanter region), others < 3 mm.
  const fore = [L.lateralEpicondyleL, L.ulnarStyloidL];
  const segD = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2))); return Math.hypot(...sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])); };
  const lat = profile("z", L.greaterTrochanterL[2], L.midThighL[1], L.iliacCrestL[1], (p, c) => p[0] > c[0], (p) => p[0] > 0 && p[0] < L.greaterTrochanterL[0] + 0.06 && !onArm(p));
  let bumps = null;
  if (lat.length > 20) {
    const xs = smooth(lat.map((p) => p[0]), 2);
    const peaks = [];
    for (let i = 1; i + 1 < xs.length; i++) if (xs[i] >= xs[i - 1] && xs[i] > xs[i + 1]) {
      let lo1 = xs[i], lo2 = xs[i];
      for (let j = i; j >= 0 && xs[j] <= xs[i]; j--) lo1 = Math.min(lo1, xs[j]);
      for (let j = i; j < xs.length && xs[j] <= xs[i]; j++) lo2 = Math.min(lo2, xs[j]);
      const prom = xs[i] - Math.max(lo1, lo2); if (prom >= 0.003) peaks.push(prom);
    }
    bumps = peaks.length;
  }
  check("K5", "outer-hip prominences ≥ 3 mm", bumps, bumps !== null && bumps <= 1, "≤ 1", "AUTHORED (trochanteric contour only)");
}

// K6 back and flank ripple
{
  const res = [];
  for (const x of [0.06, 0.12, -0.06, -0.12]) {
    const pr = profile("x", x, L.iliacCrestL[1] + 0.02, L.t7[1], (p, c) => p[2] < c[2], (p) => p[2] < 0);
    if (pr.length < 30) continue;
    const zs = pr.map((p) => p[2]), sm = smooth(zs, 12); // 5 cm window on 2 mm bins
    const d = zs.map((q, i) => q - sm[i]);
    res.push({ x, rms: Math.sqrt(d.reduce((s, q) => s + q * q, 0) / d.length), max: Math.max(...d.map(Math.abs)) });
  }
  const rms = res.length ? Math.max(...res.map((r) => r.rms)) : null, mx = res.length ? Math.max(...res.map((r) => r.max)) : null;
  check("K6", "back ripple RMS (5 cm detrend), m", rms, rms !== null && rms <= 0.0007, "≤ 0.0007", "AUTHORED");
  check("K6", "back ripple max, m", mx, mx !== null && mx <= 0.002, "≤ 0.002", "AUTHORED");
}

// K7 knee
{
  const pr = profile("x", L.patellaL[0], L.patellaL[1] - 0.06, L.patellaL[1] + 0.1, (p, c) => p[2] > c[2], (p) => p[2] > L.kneeCentreL[2]);
  let prom = null, pit = null;
  if (pr.length > 20) {
    const at = (y) => pr.reduce((a, b) => (Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a), pr[0])[2];
    prom = at(L.patellaL[1]) - Math.max(at(L.patellaL[1] - 0.04), at(L.patellaL[1] + 0.04));
    const above = pr.filter((p) => p[1] > L.patellaSuperiorL[1] && p[1] < L.patellaSuperiorL[1] + 0.08).map((p) => p[2]);
    pit = 0; for (let i = 1; i + 1 < above.length; i++) { const lo = above[i], l1 = Math.max(...above.slice(0, i)), l2 = Math.max(...above.slice(i + 1)); pit = Math.max(pit, Math.min(l1, l2) - lo); }
  }
  check("K7", "patella prominence, m", prom, prom !== null && prom >= 0.002, "≥ 0.002", "AUTHORED (the patella reads)");
  check("K7", "suprapatellar pit depth, m", pit, pit !== null && pit <= 0.002, "≤ 0.002", "AUTHORED");
}
visual("K7", "no lumps at the sides of the knee");

// K8 hands
check("K8", "wrist circumference z", z.wristcircumference ?? null, inZ("wristcircumference"), "|z| ≤ 1", "ANSUR");
{
  const c = mid(L.radialStyloidL, L.ulnarStyloidL), d = nrm(sub(c, L.lateralEpicondyleL));
  const r = roughness((p) => { const q = sub(p, c); return q[0] * d[0] + q[1] * d[1] + q[2] * d[2] > 0.01 && Math.hypot(...q) < 0.25 && p[0] > 0; });
  check("K8", "hand dihedral p95, deg", r.p95, r.p95 !== null && r.p95 <= 20, "≤ 20°", "AUTHORED");
}
visual("K8", "thenar and hypothenar eminences, knuckles, finger shape");

// K9 feet
{
  const r = roughness((p) => p[0] > 0 && p[1] < 0.04 && p[2] > L.firstMetatarsalHeadL[2] - 0.01);
  check("K9", "toe dihedral p95, deg", r.p95, r.p95 !== null && r.p95 <= 20, "≤ 20°", "AUTHORED");
  // Arch: under the navicular, the sole's lowest point is ≥ 5 mm above the floor (the floor = the lowest skin point of the foot).
  const foot = ringsAt([L.navicularTuberosityL[0] + 0.015, 0, 0], [1, 0, 0]).flat().map(({ p }) => p).filter((p) => p[1] < 0.08 && Math.abs(p[2] - L.navicularTuberosityL[2]) < 0.01);
  let floor = Infinity; for (let i = 0; i < NV; i++) if (P[3 * i] > 0 && P[3 * i + 1] < floor) floor = P[3 * i + 1];
  const arch = foot.length ? Math.min(...foot.map((p) => p[1])) - floor : null;
  // Recorded for information only: on today's skin this reads ~20 mm under a sole the audit judged flat, so the number does not
  // capture the defect. The arch is judged on the render sheets (ruling, 2026-12-18).
  checks.push({ k: "K9", name: "medial arch height under navicular, m (info only)", value: arch === null ? null : +arch.toFixed(4), pass: null, rule: "render-sheet review", label: "VISUAL (measured value is information only)" });
  visual("K9", "sole has a medial arch; toes separate and rounded");
}

// ---------- anthropometry gate (±1 SD for every soft/mixed measure taken)
const anth = Object.entries(z).map(([k, val]) => ({ id: k, value: +m[k].toFixed(4), mean: +cond.mean[k].toFixed(4), sd: +cond.sd[k].toFixed(4), z: +val.toFixed(2), pass: Math.abs(val) <= 1 }));

const result = {
  body: which, sex, stature: body.height, skin: skinMod ?? "envelopeOf",
  mesh: { vertices: NV, triangles: NT, openEdges: open, nonManifoldEdges: nonManifold, components: comps.size, cpuSkin: +((ct.user + ct.system) / 1e6).toFixed(2) },
  where, anthropometry: anth, checks,
  summary: {
    anthropometryPass: anth.filter((a) => a.pass).length, anthropometryTotal: anth.length,
    kPass: checks.filter((c) => c.pass === true).length, kFail: checks.filter((c) => c.pass === false).length, visual: checks.filter((c) => c.pass === null).length,
  },
};
if (out) writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`skin ${result.skin} body ${which}: ${NV} verts, open ${open}, nonmanifold ${nonManifold}, components ${comps.size}, cpu ${result.mesh.cpuSkin}s`);
for (const a of anth) console.log(`  ${a.pass ? "ok  " : "FAIL"} ${a.id.padEnd(26)} ${(a.value * 100).toFixed(1).padStart(6)} cm  ANSUR ${(a.mean * 100).toFixed(1)} ± ${(a.sd * 100).toFixed(1)}  z ${a.z}`);
for (const c of checks) console.log(`  ${c.pass === null ? "VIS " : c.pass ? "ok  " : "FAIL"} ${c.k} ${c.name}: ${c.value} (${c.rule}) [${c.label}]`);
console.log(JSON.stringify(result.summary));
