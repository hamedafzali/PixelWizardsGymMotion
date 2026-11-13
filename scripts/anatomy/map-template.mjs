// Proposes the template map (DESIGN.md §6.1): landmark vertices, measurement
// loops, region masks, left/right pairs and contact surfaces on hm08, written
// to assets/anatomy/hm08-map.json for review in the viewer.
//
//   npm run build && node scripts/anatomy/map-template.mjs
//   node scripts/anatomy/map-template.mjs --review   # the landmark review's evidence; the map is left as it is
//
// Proposals, not truth: landmark vertices come from our reference figure's
// landmarks carried onto the template bone by bone (each limb landmark keeps
// its place along and around its bone; the trunk is scaled by height), then
// snapped to the nearest vertex facing the same way. Features without a bone
// (nose tip, navel, nipples…) are found from the template's own shape. Any
// landmark listed in the existing map's `reviewed` is kept as it is.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bindPose, boneFrames } from "../../dist/frames.js";
import { bodyOf, solve } from "../../dist/index.js";
import { boneIndex } from "../../dist/anatomy/layer.js";
import { LANDMARKS, landmarkPositions } from "../../dist/anatomy/reference/landmarks.js";
import { parseTemplate, quadNormals } from "../../dist/anatomy/template.js";
import { ANSUR2 } from "../../dist/anatomy/reference/populations/ansur2.js";
import { encloses, perimeter, section } from "../../dist/anatomy/validate/section.js";
import { envelopeOf } from "../../dist/anatomy/envelope.js";

const BIN = new URL("../../assets/anatomy/hm08-body.bin", import.meta.url);
const OUT = new URL("../../assets/anatomy/hm08-map.json", import.meta.url);
const bytes = readFileSync(BIN);
const T = parseTemplate(bytes);
const P = T.positions, N = quadNormals(P, T.quads), NV = T.header.vertices, J = T.header.joints;
const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;

// ---- small vector helpers
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const pos = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
const nrm = (i) => [N[3 * i], N[3 * i + 1], N[3 * i + 2]];
const ALL = Array.from({ length: NV }, (_, i) => i);
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const segDist = (p, a, b) => { const ab = sub(b, a); const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return len(sub(p, add(a, mul(ab, t)))); };
const sideJ = (name, side) => J[name.replace("l-", side ? "r-" : "l-")];

// ---- our reference figure
const body = bodyOf({});
const sk = solve(bindPose(body), body);
const F = boneFrames(sk);
const at = landmarkPositions(sk, body);
const O = (bone, side = 0) => F[boneIndex(bone, side)].o;
const top = Math.max(...ALL.map((i) => P[3 * i + 1]));
const ourTop = at.vertexSkin[1];

// hm08's
// toe-N-1 joints are the metatarsophalangeal joints (its foot-2 lies past the
// toe tips, a helper, not a joint).
// Our rig's hand frame sits at the grip, ~8 cm past the wrist; the wrist here is anatomical: midway between the styloids.
const wristOf = (s) => mix(at[`radialStyloid${s ? "R" : "L"}`], at[`ulnarStyloid${s ? "R" : "L"}`], 0.5);
// Limb segments: ours (from, to, roll at from, roll at to) ↔ the template's, per side. The roll is
// a direction across the bone that both bodies define the same way, so a landmark keeps its place
// around the bone, not only along it (F31): the elbow's hinge axis (square to upper arm and forearm,
// both bent 35–47°), the wrist's radial axis (ours: ulnar to radial styloid; hm08: little to index
// knuckle), and the leg's medial–lateral axis (square to the shin and the foot's forward line).
// The forearm turns from its proximal roll to its distal one along its length (pronation).
const perpTo = (v, d) => sub(v, mul(d, dot(v, d)));
const ourHinge = (s) => norm(cross(norm(sub(O("fore", s), O("upper", s))), norm(sub(wristOf(s), O("fore", s)))));
const hmHinge = (s) => norm(cross(norm(sub(sideJ("l-elbow", s), sideJ("l-shoulder", s))), norm(sub(sideJ("l-hand", s), sideJ("l-elbow", s)))));
const ourRadial = (s) => sub(at[`radialStyloid${s ? "R" : "L"}`], at[`ulnarStyloid${s ? "R" : "L"}`]);
const hmRadial = (s) => sub(sideJ("l-finger-2-1", s), sideJ("l-finger-5-1", s));
const ourToes = (s) => mix(at[`firstMetatarsalHead${s ? "R" : "L"}`], at[`fifthMetatarsalHead${s ? "R" : "L"}`], 0.5);
const hmToes = (s) => mix(sideJ("l-toe-1-1", s), sideJ("l-toe-5-1", s), 0.5);
const ourLegAxis = (s) => norm(cross(norm(sub(O("foot", s), O("shin", s))), sub(ourToes(s), O("foot", s))));
const hmLegAxis = (s) => norm(cross(norm(sub(sideJ("l-ankle", s), sideJ("l-knee", s))), sub(hmToes(s), sideJ("l-ankle", s))));
const LIMB = {
  upper: (s) => [[O("upper", s), O("fore", s), ourHinge(s)], [sideJ("l-shoulder", s), sideJ("l-elbow", s), hmHinge(s)]],
  fore: (s) => [[O("fore", s), wristOf(s), ourHinge(s), ourRadial(s)], [sideJ("l-elbow", s), sideJ("l-hand", s), hmHinge(s), hmRadial(s)]],
  hand: (s) => [[wristOf(s), at[`metacarpalHead3${s ? "R" : "L"}`], ourRadial(s)], [sideJ("l-hand", s), sideJ("l-finger-3-1", s), hmRadial(s)]],
  thigh: (s) => [[O("thigh", s), O("shin", s), ourLegAxis(s)], [sideJ("l-upper-leg", s), sideJ("l-knee", s), hmLegAxis(s)]],
  shin: (s) => [[O("shin", s), O("foot", s), ourLegAxis(s)], [sideJ("l-knee", s), sideJ("l-ankle", s), hmLegAxis(s)]],
  foot: (s) => [[O("foot", s), ourToes(s), ourLegAxis(s)], [sideJ("l-ankle", s), hmToes(s), hmLegAxis(s)]],
};
/** Rotation of v by `ang` about the unit axis (Rodrigues). */
const rotAbout = (axis, ang, v) => { const c = Math.cos(ang), sn = Math.sin(ang); return add(add(mul(v, c), mul(cross(axis, v), sn)), mul(axis, dot(axis, v) * (1 - c))); };
/** A limb segment's carry: along its bone scaled by length, around it by the matched roll frames, twisting between the ends. */
const limbXf = (bone, side) => {
  const [[a, b, r0, r1 = r0], [ta, tb, q0, q1 = q0]] = LIMB[bone](side);
  const d = norm(sub(b, a)), td = norm(sub(tb, ta));
  const x0 = norm(perpTo(r0, d)), z0 = cross(x0, d), tx0 = norm(perpTo(q0, td)), tz0 = cross(tx0, td);
  const R = (v) => add(add(mul(tx0, dot(v, x0)), mul(td, dot(v, d))), mul(tz0, dot(v, z0)));
  const rx1 = R(norm(perpTo(r1, d))), tx1 = norm(perpTo(q1, td));
  const twist = Math.atan2(dot(cross(rx1, tx1), td), dot(rx1, tx1));
  return { a, d, L: len(sub(b, a)), ta, td, s: len(sub(tb, ta)) / len(sub(b, a)), R, twist };
};
// The trunk and head: heights matched piecewise (floor, hip joints, shoulder joints, top of head); breadth and depth graded between the hips' and shoulders' ratios.
const ys = [[0, 0], [O("thigh")[1], J["l-upper-leg"][1]], [O("upper")[1], J["l-shoulder"][1]], [ourTop, top]];
const wHip = J["l-upper-leg"][0] / O("thigh")[0], wSh = J["l-shoulder"][0] / O("upper")[0], k = top / ourTop;
// Depth (F35): front to back, each body's own. A trunk point keeps its fraction of the way from the
// back skin to the front skin, both measured on a line through it along Z (ours on our figure's skin,
// the template's on hm08 at the mapped place). Scaling depth by stature alone left points 50–90 mm
// inside or outside hm08's slimmer, further-forward trunk.
const ourSkin = envelopeOf(sk, { h: 0.01 }).position;
const TRUNKISH = (Q, x, y, i) => Math.abs(Q[3 * i] - x) < 0.015 && Math.abs(Q[3 * i + 1] - y) < 0.012;
function zExtent(Q, x, y) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < Q.length / 3; i++) if (TRUNKISH(Q, x, y, i)) { lo = Math.min(lo, Q[3 * i + 2]); hi = Math.max(hi, Q[3 * i + 2]); }
  if (!(hi - lo > 0.03)) throw new Error(`no trunk depth at x ${x.toFixed(3)}, y ${y.toFixed(3)}`);
  return [lo, hi];
}
function trunkXf(p) {
  let y = p[1], i = 0;
  while (i < ys.length - 2 && y > ys[i + 1][0]) i++;
  const [[a0, b0], [a1, b1]] = [ys[i], ys[i + 1]];
  const t = (y - a0) / (a1 - a0), sy = (b1 - b0) / (a1 - a0);
  const w = y <= ys[1][0] ? wHip : y >= ys[2][0] ? (y > ys[2][0] + 0.06 ? k : wSh) : wHip + (wSh - wHip) * ((y - ys[1][0]) / (ys[2][0] - ys[1][0]));
  const tx = p[0] * w, ty = b0 + t * (b1 - b0);
  const [zb, zf] = zExtent(ourSkin, p[0], p[1]), [tzb, tzf] = zExtent(P, tx, ty);
  const sz = (tzf - tzb) / (zf - zb);
  return { p: [tx, ty, tzb + (p[2] - zb) * sz], scale: [w, sy, sz] };
}
function limbMap(bone, side, p) {
  const X = limbXf(bone, side), rel = sub(p, X.a), along = dot(rel, X.d), across = sub(rel, mul(X.d, along));
  const tw = X.twist * Math.max(0, Math.min(1, along / X.L));
  return add(add(X.ta, mul(X.td, along * X.s)), rotAbout(X.td, tw, X.R(mul(across, k))));
}
const mapPoint = (bone, side, p) => (LIMB[bone] ? limbMap(bone, side, p) : trunkXf(p).p);
/** A direction at p carried as the point is: turned with the limb, or through the trunk's scaling (normals take the inverse scale). */
function mapDir(bone, side, n, p) {
  if (!LIMB[bone]) { const sc = trunkXf(p).scale; return norm(n.map((v, i) => v / sc[i])); }
  const X = limbXf(bone, side), tw = X.twist * Math.max(0, Math.min(1, dot(sub(p, X.a), X.d) / X.L));
  return norm(rotAbout(X.td, tw, X.R(n)));
}

/** The vertex nearest p among those whose normal faces within ~70° of n. */
function snap(p, n, among = ALL) {
  let best = -1, bd = Infinity;
  for (const i of among) {
    if (n && dot(nrm(i), n) < 0.35) continue;
    const d = len(sub(pos(i), p));
    if (d < bd) { bd = d; best = i; }
  }
  return [best, bd];
}

/** The vertex facing n nearest the ray from o along n: where a bony landmark's normal leaves the skin. */
function cast(o, n) {
  let best = -1, bd = Infinity, bs = Infinity;
  for (const i of ALL) {
    if (dot(nrm(i), n) < 0.35) continue;
    const r = sub(pos(i), o), along = dot(r, n);
    if (along < -0.06 || along > 0.12) continue; // a line, not a ray: a mapped point can land just outside the skin
    const d = len(sub(r, mul(n, along)));
    // Behind the carried point is allowed (it can land outside the skin), but a surface ahead of it is
    // preferred: else a line leaving the foot's medial side would take the toe web behind it.
    const score = d + 0.5 * Math.max(0, -along - 0.005);
    if (score < bs) { bs = score; bd = d; best = i; }
  }
  return [best, bd];
}
/** The quad the line from o along n crosses (facing along n, nearest o), as its four corners, or null. */
function crossedQuad(o, n) {
  const Q = T.quads;
  let best = null, bt = Infinity;
  for (let q = 0; q < Q.length; q += 4) {
    for (const [a, b, c] of [[Q[q], Q[q + 1], Q[q + 2]], [Q[q], Q[q + 2], Q[q + 3]]]) {
      const A = pos(a), e1 = sub(pos(b), A), e2 = sub(pos(c), A);
      if (dot(cross(e1, e2), n) <= 0) continue; // facing away
      const pv = cross(n, e2), det = dot(e1, pv);
      if (Math.abs(det) < 1e-12) continue;
      const tv = sub(o, A), u = dot(tv, pv) / det;
      if (u < 0 || u > 1) continue;
      const qv = cross(tv, e1), w = dot(n, qv) / det;
      if (w < 0 || u + w > 1) continue;
      const t = dot(e2, qv) / det;
      if (t < -0.06 || t > 0.12 || Math.abs(t) >= bt) continue;
      bt = Math.abs(t); best = [Q[q], Q[q + 1], Q[q + 2], Q[q + 3]];
    }
  }
  return best;
}

// ---- left/right pairs
const mirror = new Int32Array(NV).fill(-1);
let worstMirror = 0;
{
  const cell = 0.01, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (const i of ALL) { const kk = key(...pos(i)); (grid.get(kk) ?? grid.set(kk, []).get(kk)).push(i); }
  for (const i of ALL) {
    const q = pos(i); q[0] = -q[0];
    let best = -1, bd = Infinity;
    const [cx, cy, cz] = q.map((x) => Math.floor(x / cell));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++)
      for (const j of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) { const d = len(sub(pos(j), q)); if (d < bd) { bd = d; best = j; } }
    mirror[i] = best; worstMirror = Math.max(worstMirror, bd);
  }
}
const sideOfV = (i) => (P[3 * i] >= 0 ? 0 : 1);
const mirrorSet = (ids) => ids.map((i) => mirror[i]);

// ---- body parts: each vertex to its nearest bone segment (for masks and contacts)
const SEG = { trunk: [J.pelvis, J.neck], head: [J.neck, [0, top, 0]] };
for (const s of [0, 1]) {
  const t = s ? "R" : "L";
  SEG[`upper${t}`] = [sideJ("l-shoulder", s), sideJ("l-elbow", s)];
  SEG[`fore${t}`] = [sideJ("l-elbow", s), sideJ("l-hand", s)];
  SEG[`thigh${t}`] = [sideJ("l-upper-leg", s), sideJ("l-knee", s)];
  SEG[`shin${t}`] = [sideJ("l-knee", s), sideJ("l-ankle", s)];
  SEG[`clav${t}`] = [J.neck, sideJ("l-shoulder", s)];
  SEG[`hip${t}`] = [J.pelvis, sideJ("l-upper-leg", s)];
}
const RADIUS = { trunk: 0.13, head: 0.08, clav: 0.06, hip: 0.1, upper: 0.045, fore: 0.035, thigh: 0.075, shin: 0.05 };
const part = ALL.map((i) => {
  // Above the neck joint, near the midline, is head: the face juts far enough forward to be nearer the trunk's segment.
  if (P[3 * i + 1] > J.neck[1] && Math.abs(P[3 * i]) < 0.12) return "head";
  let best = "", bd = Infinity;
  for (const [name, [a, b]] of Object.entries(SEG)) { const d = segDist(pos(i), a, b) / RADIUS[name.replace(/[LR]$/, "")]; if (d < bd) { bd = d; best = name; } }
  return best.replace(/^clav/, "trunk").replace(/^hip(?=[LR])/, "trunk").replace(/^trunk[LR]$/, "trunk");
});
const partIs = (name) => ALL.filter((i) => part[i] === name);

// Hands and feet: beyond the wrist along the forearm, below the ankle.
const masks = {};
for (const s of [0, 1]) {
  const t = s ? "R" : "L", sg = s ? -1 : 1;
  const wrist = sideJ("l-hand", s), fdir = norm(sub(wrist, sideJ("l-elbow", s)));
  masks[`hand${t}`] = ALL.filter((i) => Math.sign(P[3 * i]) === sg && dot(sub(pos(i), wrist), fdir) > 0.005 && len(sub(pos(i), wrist)) < 0.25);
  const ankle = sideJ("l-ankle", s);
  masks[`foot${t}`] = ALL.filter((i) => Math.sign(P[3 * i]) === sg && P[3 * i + 1] < ankle[1] - 0.005 && Math.abs(P[3 * i] - ankle[0]) < 0.09);
  // Palm: the side of the hand the fingers' bases face from, toward the thumb's root.
  const k1 = sideJ("l-finger-2-1", s), k5 = sideJ("l-finger-5-1", s), mc = sideJ("l-finger-3-1", s);
  let palmN = norm(cross(sub(mc, wrist), sub(k5, k1)));
  const thumb = sideJ("l-finger-1-2", s);
  if (dot(sub(thumb, mix(wrist, mc, 0.5)), palmN) < 0) palmN = mul(palmN, -1);
  masks[`palm${t}`] = masks[`hand${t}`].filter((i) => dot(nrm(i), palmN) > 0.55 && dot(sub(pos(i), wrist), fdir) < len(sub(mc, wrist)) * 1.05);
  masks[`sole${t}`] = masks[`foot${t}`].filter((i) => nrm(i)[1] < -0.6);
}
for (const s of [0, 1]) { const t = s ? "R" : "L"; for (const i of [...masks[`hand${t}`]]) part[i] = `hand${t}`; for (const i of masks[`foot${t}`]) part[i] = `foot${t}`; }

// ---- features from the template's own shape
const midline = ALL.filter((i) => Math.abs(P[3 * i]) < 0.0015);
const head = J.head;
// The front envelope only: the body group includes the inside of the mouth.
const front = midline.filter((i) => P[3 * i + 2] > head[2] + 0.02 && P[3 * i + 1] > J.neck[1] - 0.03);
const profile = front.filter((i) => !front.some((j) => Math.abs(P[3 * j + 1] - P[3 * i + 1]) < 0.003 && P[3 * j + 2] > P[3 * i + 2] + 0.004)).sort((a, b) => P[3 * a + 1] - P[3 * b + 1]);
const pronasale = profile.reduce((a, b) => (P[3 * b + 2] > P[3 * a + 2] ? b : a));
const pz = (i) => P[3 * i + 2], py = (i) => P[3 * i + 1];
const below = (y0, y1) => profile.filter((i) => py(i) < y0 && py(i) > y1);
const minBy = (ids, f) => ids.reduce((a, b) => (f(b) < f(a) ? b : a));
const maxBy = (ids, f) => ids.reduce((a, b) => (f(b) > f(a) ? b : a));
const subnasale = minBy(below(py(pronasale) - 0.008, py(pronasale) - 0.03), pz);
const upperLip = maxBy(below(py(subnasale) - 0.004, py(subnasale) - 0.025), pz);
const lowerLip = maxBy(below(py(upperLip) - 0.008, py(upperLip) - 0.03), pz);
const stomion = minBy(below(py(upperLip) - 0.002, py(lowerLip) + 0.002), pz);
const chestBand = ALL.filter((i) => P[3 * i] > 0.05 && P[3 * i] < 0.14 && py(i) < J["l-shoulder"][1] - 0.08 && py(i) > J["l-shoulder"][1] - 0.22 && part[i] === "trunk");
const thelionL = maxBy(chestBand, pz);
const belly = midline.filter((i) => pz(i) > 0 && py(i) > J.pelvis[1] + 0.03 && py(i) < J.pelvis[1] + 0.2).sort((a, b) => py(a) - py(b));
// The navel: the deepest pit in the belly's profile, against its neighbours 2 cm above and below.
const pit = (i) => { const near = belly.filter((j) => Math.abs(py(j) - py(i)) < 0.02); return pz(i) - Math.max(...near.map(pz)); };
const omphalion = minBy(belly, pit);
const cheilionL = snap([0.024, py(stomion), pz(stomion) - 0.012], [0.3, 0, 0.9])[0];
// The midline of the face and skull, from the profile rather than from our
// (generic) skull carried over: the face's proportions are the template's own.
const lowerLipF = maxBy(profile.filter((i) => py(i) < py(stomion) - 0.002 && py(i) > py(stomion) - 0.025), pz);
const supramentale = minBy(profile.filter((i) => py(i) < py(lowerLipF) - 0.003 && py(i) > py(lowerLipF) - 0.03), pz);
const pogonionF = maxBy(profile.filter((i) => py(i) < py(supramentale) - 0.003 && py(i) > py(supramentale) - 0.04), pz);
// Menton: the lowest point of the chin, on its underside (facing down) within 3.5 cm behind pogonion.
const mentonF = minBy(midline.filter((i) => py(i) < py(pogonionF) && py(i) > py(pogonionF) - 0.04 && pz(i) > pz(pogonionF) - 0.035 && nrm(i)[1] < -0.3), py);
const menton = mentonF;
const nasionF = minBy(profile.filter((i) => py(i) > py(pronasale) + 0.03 && py(i) < py(pronasale) + 0.08), pz);
const glabellaF = maxBy(profile.filter((i) => py(i) > py(nasionF) + 0.004 && py(i) < py(nasionF) + 0.035), pz);
// Rhinion, where the nasal bones end: not visible in the profile; put at 55% of the way from nasion to pronasale (approximate, to review).
const rhinionF = minBy(profile.filter((i) => py(i) < py(nasionF) && py(i) > py(pronasale)), (i) => Math.abs(py(i) - (py(nasionF) + 0.55 * (py(pronasale) - py(nasionF)))));
const skullMid = midline.filter((i) => py(i) > py(nasionF) - 0.02);
const vertexF = maxBy(skullMid, py);
const opisthocranionF = minBy(skullMid, pz);
// Acromion (F36): the lateral edge of the bone, felt where the shoulder's flat top turns down into the deltoid.
// Carried along its normal, the line lands on the deltoid's curve, past the bone's edge. Of the top-facing
// vertices (normal at least 0.8 up) above and lateral of the shoulder joint, within 2 cm of its coronal plane,
// the most lateral.
const shoulderJ = J["l-shoulder"];
const acromionF = maxBy(ALL.filter((i) => nrm(i)[1] >= 0.8 && P[3 * i] > shoulderJ[0] && py(i) > shoulderJ[1] + 0.02 && Math.abs(pz(i) - shoulderJ[2]) < 0.02), (i) => P[3 * i]);
// Heel (pternion): by definition the most posterior point of the heel. Carried along the foot's bones, the line
// lands on the heel's lateral flank (normal 0.47 outward), since hm08's heel is narrower than ours. Of the left
// foot's vertices below the ankle joint, the most posterior.
const ankleJ = J["l-ankle"];
const heelF = minBy(ALL.filter((i) => P[3 * i] > 0.05 && py(i) < ankleJ[1]), pz);
const FROM_SHAPE = { heelSkinL: heelF, heelSkinR: mirror[heelF], acromionSkinL: acromionF, acromionSkinR: mirror[acromionF], vertexSkin: vertexF, glabellaSkin: glabellaF, nasionSkin: nasionF, rhinionSkin: rhinionF, pogonionSkin: pogonionF, mentonSkin: mentonF, opisthocranionSkin: opisthocranionF };
const FEATURE = { pronasale, subnasale, stomion, thelionL, thelionR: mirror[thelionL], omphalion, cheilionL, cheilionR: mirror[cheilionL] };

// ---- landmark vertices
const reviewed = new Set(old?.reviewed ?? []);
const landmarks = {}, residual = {}, depth = {}, spacing = {}, fromShape = [];
for (const l of Object.values(LANDMARKS)) {
  if (l.type !== "surface") continue;
  for (const s of l.sided ? [0, 1] : [0]) {
    const name = l.sided ? `${l.id}${s ? "R" : "L"}` : l.id;
    if (l.template) {
      const v = FEATURE[name] ?? FEATURE[l.id];
      if (v === undefined) throw new Error(`no rule for template feature ${name}`);
      landmarks[name] = v;
      continue;
    }
    if (FROM_SHAPE[name] !== undefined) { landmarks[name] = FROM_SHAPE[name]; fromShape.push(name); continue; }
    const b = LANDMARKS[l.of];
    const bony = at[b.sided ? `${b.id}${s ? "R" : "L"}` : b.id];
    const n = mapDir(b.bone, s, norm(sub(at[name], bony)), bony);
    const [v, d] = cast(mapPoint(b.bone, s, bony), n);
    landmarks[name] = v;
    // How far the ray passed from the vertex, and how the skin depth there compares with our figure's.
    residual[name] = r4(d);
    // Over 12 mm off but a corner of the quad the line crosses: the miss is hm08's vertex spacing there, not the placement.
    if (d > 0.012 && crossedQuad(mapPoint(b.bone, s, bony), n)?.includes(v)) spacing[name] = true;
    depth[name] = [r4(len(sub(at[name], bony))), r4(dot(sub(pos(v), mapPoint(b.bone, s, bony)), n))];
  }
}
// For review: where the skeleton carry would have put the landmarks found from the template's profile.
const carried = {};
for (const name of fromShape) {
  const l = LANDMARKS[name] ?? LANDMARKS[name.replace(/[LR]$/, "")], b = LANDMARKS[l.of], side = name.endsWith("R") && l.sided ? 1 : 0;
  const bony = at[b.sided ? `${b.id}${side ? "R" : "L"}` : b.id];
  const n = mapDir(b.bone, side, norm(sub(at[name], bony)), bony);
  const [v, d] = cast(mapPoint(b.bone, side, bony), n);
  carried[name] = { vertex: v, residual: r4(d), apart: r4(len(sub(pos(v), pos(FROM_SHAPE[name])))) };
}
// The knee on hm08's own knee (F34). Carried from our skeleton, mid-patella lands 67 mm above tibiale (ours
// is as high, F6) and the fibular head level with it. Both are moved along hm08's shin axis to a level set
// from tibiale, keeping the carried point's place across the leg and its line's direction, and cast again.
// Heights at the knee and ankle are taken along the shin, not the world: hm08's A-pose tilts its shins 9.4°
// out, which lowers a medial point against a lateral one by about 16% of their separation.
const shinUp = (s) => norm(sub(sideJ("l-knee", s), sideJ("l-ankle", s)));
const KNEE_RULES = {
  patellaSkin: [0.016, "mid-patella 16 mm above tibiale (ANSUR II, mid-patella against tibial height: 12–20 mm)"],
  fibularHeadSkin: [-0.015, "the fibular head's lateral point 15 mm below tibiale (Gray's: the head lies just below the lateral condyle's level)"],
};
const ruled = {};
for (const [id, [off, why]] of Object.entries(KNEE_RULES)) {
  const name = `${id}L`, b = LANDMARKS[LANDMARKS[id].of], bony = at[`${b.id}L`], up = shinUp(0);
  const n = mapDir(b.bone, 0, norm(sub(at[name], bony)), bony);
  let o = mapPoint(b.bone, 0, bony), v, d;
  const level = dot(pos(landmarks.tibialeMedialeSkinL), up) + off;
  o = add(o, mul(up, level - dot(o, up)));
  // The line at that level crosses a quad; hm08's rows are ~17 mm apart here, so of its corners take the one
  // nearest the level, and of those level with each other, the one nearest the line.
  const q = crossedQuad(o, n);
  if (!q) throw new Error(`${name}: the line at the rule's level misses hm08's skin`);
  const offLine = (i) => { const r = sub(pos(i), o); return len(sub(r, mul(n, dot(r, n)))); };
  v = minBy(q, (i) => Math.abs(dot(pos(i), up) - level) + offLine(i));
  const r = sub(pos(v), o);
  d = len(sub(r, mul(n, dot(r, n))));
  landmarks[name] = v; residual[name] = r4(d); depth[name] = [depth[name][0], r4(dot(r, n))];
  ruled[name] = ruled[`${id}R`] = why;
}
for (const name of Object.keys(landmarks)) if (name.endsWith("L") && landmarks[name.slice(0, -1) + "R"] !== undefined) landmarks[name.slice(0, -1) + "R"] = mirror[landmarks[name]];
// A reviewed landmark keeps its reviewed vertex. The rules above still run for it, so its record (how, residual,
// depth) is the rules' own; where the rules now propose another vertex, say so: the review or the rule is stale.
for (const name of Object.keys(landmarks)) {
  if (!reviewed.has(name) || old.landmarks[name] === undefined) continue;
  if (old.landmarks[name] !== landmarks[name]) console.warn(`reviewed ${name} kept at vertex ${old.landmarks[name]}; the rules now propose ${landmarks[name]}`);
  landmarks[name] = old.landmarks[name];
}

// ---- measurement loops: plane sections of the mesh (the validation library's), as vertex rings
function loopAt(origin, n, inside = origin) {
  const rings = section(P, T.quads, 4, origin, n).filter((r) => r.length > 8 && encloses(r, inside, n));
  if (!rings.length) return null;
  const ring = rings.reduce((a, b) => (perimeter(b) < perimeter(a) ? b : a));
  // Each crossing as its edge's vertex nearer the plane, repeats dropped.
  const ids = ring.map(({ a, b, t }) => (t < 0.5 ? a : b)).filter((v, i, a) => v !== a[(i + a.length - 1) % a.length]);
  return { ids, length: perimeter(ring) };
}
const UP = [0, 1, 0];
const loops = {}, girth = {};
const put = (name, l) => { if (!l) throw new Error(`no loop for ${name}`); loops[name] = l.ids; girth[name] = r4(l.length); };
// The jugular notch: the deepest point of the front midline about the shoulders' height.
const jugular = minBy(midline.filter((i) => pz(i) > 0 && py(i) > J["l-shoulder"][1] - 0.02 && py(i) < J["l-shoulder"][1] + 0.06), pz);
{
  // Neck circumference at the base, as ANSUR II takes it (neckcircumferencebase): the plane through cervicale and the jugular notch.
  const c7 = pos(landmarks.cervicaleSkin), f = pos(jugular);
  const d = sub(f, c7), n = norm([0, d[2], -d[1]]);
  put("neck", loopAt(mix(f, c7, 0.5), n[1] < 0 ? mul(n, -1) : n));
}
put("chest", loopAt([0, py(thelionL), 0], UP));
put("waist", loopAt([0, py(omphalion), 0], UP));
// The crotch: the lowest height the trunk still closes around the midline; the buttocks: the widest trunk section between it and the hip joints' level + 5 cm.
let crotch = J.pelvis[1];
for (let y = J.pelvis[1]; y > J["l-knee"][1]; y -= 0.0025) { if (!loopAt([0, y, 0], UP)) { crotch = y + 0.0025; break; } }
// Buttock (hip) circumference as ANSUR takes it: horizontal, at the buttocks' greatest backward protrusion.
const buttock = minBy(ALL.filter((i) => Math.abs(P[3 * i]) > 0.03 && Math.abs(P[3 * i]) < 0.1 && py(i) > crotch && py(i) < J.pelvis[1] + 0.05), pz);
put("hip", loopAt([0, py(buttock), 0], UP));
for (const s of [0, 1]) {
  const t = s ? "R" : "L";
  const hip = sideJ("l-upper-leg", s), knee = sideJ("l-knee", s), ankle = sideJ("l-ankle", s);
  const thighN = norm(sub(knee, hip)), tAt = (crotch - 0.012 - hip[1]) / (knee[1] - hip[1]);
  put(`thigh${t}`, loopAt(mix(hip, knee, tAt), thighN));
  const shinN = norm(sub(ankle, knee));
  let calf = null, ank = null;
  for (let u = 0.15; u <= 0.55; u += 0.01) { const l = loopAt(mix(knee, ankle, u), shinN); if (l && (!calf || l.length > calf.length)) calf = l; }
  for (let u = 0.7; u <= 0.9; u += 0.01) { const l = loopAt(mix(knee, ankle, u), shinN); if (l && (!ank || l.length < ank.length)) ank = l; }
  put(`calf${t}`, calf); put(`ankle${t}`, ank);
  const sh = sideJ("l-shoulder", s), el = sideJ("l-elbow", s), wr = sideJ("l-hand", s);
  put(`upperArm${t}`, loopAt(mix(sh, el, 0.5), norm(sub(el, sh))));
  // Wrist circumference at the styloids (ANSUR II: at stylion), perpendicular to the forearm.
  put(`wrist${t}`, loopAt(mix(pos(landmarks[`radialStyloidSkin${t}`]), pos(landmarks[`ulnarStyloidSkin${t}`]), 0.5), norm(sub(wr, el)), mix(el, wr, 0.9)));
}

// ---- more masks
const within = (ids, c, r) => ids.filter((i) => len(sub(pos(i), c)) < r);
// The face: menton up to where a hairline would be (bald hm08 has none: taken as 6 cm over nasion, an estimate), in front of the ears.
// Below, the jaw's lower border: seen from the side, the line from menton to gonion.
const jawRise = (py(landmarks.gonionSkinL) - py(menton)) / (pz(menton) - pz(landmarks.gonionSkinL));
masks.face = ALL.filter((i) => part[i] === "head" && py(i) > py(menton) - 0.002 + (pz(menton) - pz(i)) * jawRise && py(i) < py(landmarks.nasionSkin) + 0.06 && pz(i) > head[2] + 0.025);
masks.genital = ALL.filter((i) => Math.abs(P[3 * i]) < 0.06 && py(i) > crotch - 0.02 && py(i) < crotch + 0.09 && nrm(i)[2] > -0.2 && pz(i) > J.pelvis[2] - 0.02);
for (const s of [0, 1]) {
  const t = s ? "R" : "L", th = pos(FEATURE[`thelion${t}`]);
  masks[`nipple${t}`] = within(ALL, th, 0.006);
  masks[`areola${t}`] = within(ALL, th, 0.017);
  const el = sideJ("l-elbow", s), kn = sideJ("l-knee", s), sh = sideJ("l-shoulder", s), hp = sideJ("l-upper-leg", s), sg = s ? -1 : 1;
  masks[`creaseElbow${t}`] = within(ALL, el, 0.05).filter((i) => nrm(i)[2] > 0.4);
  masks[`creaseKnee${t}`] = within(ALL, kn, 0.1).filter((i) => nrm(i)[2] < -0.5 && Math.abs(dot(sub(pos(i), kn), norm(sub(sideJ("l-ankle", s), kn))) + 0.04) < 0.02);
  masks[`creaseAxilla${t}`] = within(ALL, add(sh, [-0.02 * sg, -0.07, 0]), 0.05).filter((i) => nrm(i)[1] < 0.2);
  // The inguinal fold: from beside the anterior superior iliac spine down and in to the crotch, on the front.
  masks[`creaseGroin${t}`] = ALL.filter((i) => Math.sign(P[3 * i]) === sg && segDist([P[3 * i], py(i), 0], [hp[0] + 0.03 * sg, hp[1] + 0.07, 0], [0.025 * sg, crotch + 0.01, 0]) < 0.012 && nrm(i)[2] > 0.3);
}

// ---- contact surfaces of the natural folds: two facing vertex sets each
const contacts = {};
const facing = (ids, dir, min = 0.3) => ids.filter((i) => dot(nrm(i), dir) > min);
for (const s of [0, 1]) {
  const t = s ? "R" : "L", sg = s ? -1 : 1, sh = sideJ("l-shoulder", s), el = sideJ("l-elbow", s), kn = sideJ("l-knee", s);
  contacts[`axilla${t}`] = { a: facing(within(partIs(`upper${t}`), sh, 0.13), [-sg, 0, 0]), b: facing(within(partIs("trunk"), add(sh, [0, -0.1, 0]), 0.1), [sg, 0, 0]) };
  // The folds of the elbow and knee: the flexor surfaces either side of the joint's plane.
  const fold = (prox, joint, dist, dir, r) => {
    const ax = norm(sub(dist, prox)), ids = facing(within(ALL, joint, r), dir, 0.4).filter((i) => segDist(pos(i), prox, dist) < r);
    return { a: ids.filter((i) => dot(sub(pos(i), joint), ax) < 0), b: ids.filter((i) => dot(sub(pos(i), joint), ax) >= 0) };
  };
  contacts[`elbow${t}`] = fold(sh, el, sideJ("l-hand", s), [0, 0, 1], 0.08);
  contacts[`knee${t}`] = fold(sideJ("l-upper-leg", s), kn, sideJ("l-ankle", s), [0, 0, -1], 0.1);
  const th = pos(FEATURE[`thelion${t}`]);
  contacts[`breast${t}`] = { a: within(partIs("trunk"), add(th, [0, -0.04, 0]), 0.05).filter((i) => nrm(i)[1] < -0.15), b: within(partIs("trunk"), add(th, [0, -0.09, -0.01]), 0.04).filter((i) => nrm(i)[2] > 0.6) }; // hm08 has no inframammary fold: the chest wall below the breast, where a fuller one would rest
  // Fingers and toes: each vertex to its nearest digit chain; neighbouring digits' facing sides.
  const digits = (prefix, ids, n) => {
    const chain = (d) => Object.keys(J).filter((j) => j.startsWith(`${prefix.replace("l-", s ? "r-" : "l-")}-${d}-`)).sort().map((j) => J[j]);
    const chains = Array.from({ length: n }, (_, d) => chain(d + 1));
    const own = ids.map((i) => { let best = -1, bd = Infinity; chains.forEach((c, d) => { for (let q = 0; q + 1 < c.length; q++) { const dd = segDist(pos(i), c[q], c[q + 1]); if (dd < bd) { bd = dd; best = d; } } }); return [i, best, bd]; });
    for (let d = 1; d < n - 0; d++) {
      if (d === 1 && prefix.endsWith("finger")) continue; // the thumb faces the palm, not the index finger
      if (d >= n) break;
      const ca = chains[d - 1], cb = chains[d];
      if (!ca.length || !cb.length) continue;
      const ma = ca.reduce((a, b) => add(a, b), [0, 0, 0]).map((x) => x / ca.length), mb = cb.reduce((a, b) => add(a, b), [0, 0, 0]).map((x) => x / cb.length);
      const dir = norm(sub(mb, ma));
      const near = (d0, c) => own.filter(([, dd, r]) => dd === d0 && r < 0.012).map(([i]) => i).filter((i) => segDist(pos(i), c[0], c.at(-1)) < 0.02);
      contacts[`${prefix.slice(2)}${d}${d + 1}${t}`] = { a: facing(near(d - 1, ca), dir, 0.4), b: facing(near(d, cb), mul(dir, -1), 0.4) };
    }
  };
  digits("l-finger", masks[`hand${t}`], 5);
  digits("l-toe", masks[`foot${t}`], 5);
}
{
  const thighs = (t) => within(partIs(`thigh${t}`), [0, crotch, 0.0], 0.16).filter((i) => py(i) < crotch + 0.02);
  contacts.crotch = { a: facing(thighs("L"), [-1, 0, 0]), b: facing(thighs("R"), [1, 0, 0]) };
}

// ---- the template against the population: its girths as z-scores of ANSUR II at its stature
const ANSUR_OF = { neck: "neckcircumferencebase", chest: "chestcircumference", waist: "waistcircumference", hip: "buttockcircumference", thighL: "thighcircumference", calfL: "calfcircumference", ankleL: "anklecircumference", wristL: "wristcircumference" };
const zScores = {};
for (const sex of ["female", "male"]) {
  const c = ANSUR2.conditional(sex, { stature: top });
  zScores[sex] = Object.fromEntries(Object.entries(ANSUR_OF).map(([g, m]) => [g, Math.round(((girth[g] - c.mean[m]) / c.sd[m]) * 100) / 100]));
}

// ---- write
const out = {
  format: 1,
  template: { file: "hm08-body.bin", sha256: createHash("sha256").update(bytes).digest("hex") },
  generated: "scripts/anatomy/map-template.mjs",
  status: Object.keys(landmarks).every((n2) => reviewed.has(n2)) ? "reviewed: every landmark is listed in `reviewed` and is kept on regeneration (Phase 2 gate, docs/anatomy/gates/phase2/landmark-review.md)" : "proposed: to review in examples/anatomy.html (template mode); list reviewed landmarks in `reviewed` to keep them on regeneration",
  reviewed: [...reviewed],
  landmarks,
  // How each landmark was found: "rule" cast at a level set from a neighbouring landmark (the knee, F34); "cast" from our figure's bony landmark along its normal (residual = how far the line passed from the vertex, metres; depth = [our skin depth, the template's along that line]), "shape" from the template's own profile, "feature" a template-only landmark.
  how: Object.fromEntries(Object.keys(landmarks).map((n2) => [n2, fromShape.includes(n2) ? "shape" : ruled[n2] ? "rule" : residual[n2] !== undefined ? "cast" : "feature"])),
  residual,
  // Landmarks whose line misses its vertex by over 12 mm only because hm08's quads there are larger: the vertex is a corner of the quad the line crosses.
  spacing: Object.keys(spacing),
  depth,
  girth,
  // ANSUR II z-scores of the template's girths, conditioned on its stature: how far hm08's shape is from the population's.
  ansur: { stature: r4(top), z: zScores },
  loops,
  masks: Object.fromEntries(Object.entries(masks).map(([k2, v]) => [k2, v.sort((a, b) => a - b)])),
  contacts: Object.fromEntries(Object.entries(contacts).map(([k2, v]) => [k2, { a: v.a.sort((x, y) => x - y), b: v.b.sort((x, y) => x - y) }])),
  mirror: [...mirror],
  heights: { crotch: r4(crotch), top: r4(top) },
};
if (process.argv.includes("--review")) {
  // The landmark review's evidence (docs/anatomy/gates/phase2/landmark-review.md), the map left as it is:
  // per landmark its vertex, method, target, tolerance and offsets, and the template's landmark
  // heights and breadths as ANSUR II z-scores at its stature (a check independent of our skeleton).
  const floor = Math.min(...ALL.map(py));
  const p = (name) => pos(landmarks[name]);
  const h = (name) => p(name)[1] - floor;
  const apart = (a, b) => len(sub(p(a), p(b)));
  const xApart = (a, b) => Math.abs(p(a)[0] - p(b)[0]);
  // Each measure: [value on the template, the landmarks it rests on, how it is taken here].
  const MEASURED = {
    cervicaleheight: [h("cervicaleSkin"), ["cervicaleSkin"], "height"],
    acromialheight: [h("acromionSkinL"), ["acromionSkinL", "acromionSkinR"], "height (A-pose raises it slightly)"],
    biacromialbreadth: [xApart("acromionSkinL", "acromionSkinR"), ["acromionSkinL", "acromionSkinR"], "left–right"],
    iliocristaleheight: [h("iliacCrestSkinL"), ["iliacCrestSkinL", "iliacCrestSkinR"], "height"],
    bicristalbreadth: [xApart("iliacCrestSkinL", "iliacCrestSkinR"), ["iliacCrestSkinL", "iliacCrestSkinR"], "left–right (ANSUR takes the widest crest points)"],
    trochanterionheight: [h("greaterTrochanterSkinL"), ["greaterTrochanterSkinL", "greaterTrochanterSkinR"], "height"],
    kneeheightmidpatella: [h("patellaSkinL"), ["patellaSkinL", "patellaSkinR"], "height"],
    tibialheight: [h("tibialeMedialeSkinL"), ["tibialeMedialeSkinL", "tibialeMedialeSkinR"], "height"],
    lateralmalleolusheight: [h("lateralMalleolusSkinL"), ["lateralMalleolusSkinL", "lateralMalleolusSkinR"], "height"],
    bimalleolarbreadth: [xApart("lateralMalleolusSkinL", "medialMalleolusSkinL"), ["lateralMalleolusSkinL", "medialMalleolusSkinL"], "medial–lateral, one ankle"],
    waistheightomphalion: [h("omphalion"), ["omphalion"], "height"],
    acromionradialelength: [apart("acromionSkinL", "radialeSkinL"), ["acromionSkinL", "radialeSkinL"], "straight line"],
    radialestylionlength: [apart("radialeSkinL", "radialStyloidSkinL"), ["radialeSkinL", "radialStyloidSkinL"], "straight line"],
    headlength: [apart("glabellaSkin", "opisthocranionSkin"), ["glabellaSkin", "opisthocranionSkin"], "straight line"],
    mentonsellionlength: [apart("mentonSkin", "nasionSkin"), ["mentonSkin", "nasionSkin"], "straight line (sellion taken as skin nasion)"],
    bizygomaticbreadth: [xApart("zygionSkinL", "zygionSkinR"), ["zygionSkinL", "zygionSkinR"], "left–right"],
  };
  const pop = {};
  for (const sex of ["female", "male"]) {
    const c = ANSUR2.conditional(sex, { stature: top - floor });
    for (const [m, [v]] of Object.entries(MEASURED)) (pop[m] ??= { value: r4(v) })[sex] = { mean: r4(c.mean[m]), sd: r4(c.sd[m]), z: Math.round(((v - c.mean[m]) / c.sd[m]) * 100) / 100 };
  }
  for (const [m, [, on, taken]] of Object.entries(MEASURED)) Object.assign(pop[m], { on, taken });
  // Anatomical relations between neighbouring landmarks that hold on any adult body, per side:
  // [the landmarks it concerns, holds?, what it asks]. Independent of the population's averages.
  const fore = (s) => norm(sub(sideJ("l-hand", s), sideJ("l-elbow", s))), upper = (s) => norm(sub(sideJ("l-elbow", s), sideJ("l-shoulder", s)));
  const RELATIONS = [];
  for (const [s, t] of [[0, "L"], [1, "R"]]) {
    const n = (id) => `${id}Skin${t}`;
    const sh = (name) => dot(p(name), shinUp(s));
    // The elbow's hinge axis is square to both arm segments; the epicondyles lie along it (lateral on the side away from the trunk).
    const hingeOff = () => {
      const e = sub(p(n("lateralEpicondyle")), p(n("medialEpicondyle"))), u = upper(s);
      const ep = norm(sub(e, mul(u, dot(e, u))));
      const lateral = mul(norm(cross(fore(s), u)), s ? -1 : 1);
      return (Math.acos(Math.max(-1, Math.min(1, dot(ep, lateral)))) * 180) / Math.PI;
    };
    RELATIONS.push(
      [[n("radiale"), n("lateralEpicondyle")], () => dot(sub(p(n("radiale")), p(n("lateralEpicondyle"))), fore(s)) > 0, "radiale lies distal of the lateral epicondyle along the forearm (anatomically 1–2 cm)"],
      [[n("lateralEpicondyle"), n("medialEpicondyle"), n("olecranon"), n("radiale")], () => hingeOff() < 30, "the epicondyles lie along the elbow's hinge axis (within 30°)"],
      // Along the shin axis (hm08's shins tilt 9.4° out in its A-pose).
      [[n("medialMalleolus"), n("lateralMalleolus")], () => sh(n("medialMalleolus")) - sh(n("lateralMalleolus")) > 0.003, "the medial malleolus is higher than the lateral along the shin (about 1 cm)"],
      [[n("patella"), n("tibialeMediale")], () => { const d = sh(n("patella")) - sh(n("tibialeMediale")); return d > 0 && d < 0.03; }, "mid-patella 0–30 mm above tibiale along the shin (ANSUR II: 12–20 mm)"],
      [[n("fibularHead"), n("tibialeMediale")], () => { const d = sh(n("tibialeMediale")) - sh(n("fibularHead")); return d > 0.005 && d < 0.03; }, "the fibular head lies 5–30 mm below tibiale along the shin"],
      [[n("tibialTuberosity"), n("tibialeMediale")], () => { const d = sh(n("tibialeMediale")) - sh(n("tibialTuberosity")); return d > 0.02 && d < 0.05; }, "the tibial tuberosity lies 2–5 cm below tibiale along the shin"],
      [[n("patella"), n("tibialTuberosity")], () => sh(n("patella")) > sh(n("tibialTuberosity")) && p(n("patella"))[2] > p(n("tibialeMediale"))[2], "mid-patella above the tibial tuberosity, and on the front of the knee (in front of tibiale)"],
      [["pubicSymphysisSkin", n("greaterTrochanter")], () => h("pubicSymphysisSkin") - h(n("greaterTrochanter")) < 0.04, "the pubic symphysis lies near the greater trochanters' height (within 4 cm)"],
      [["xiphisternaleSkin", `thelion${t}`], () => h("xiphisternaleSkin") < h(`thelion${t}`), "xiphisternale lies below the nipples"],
    );
  }
  RELATIONS.push(
    [["sternalAngleSkin", "xiphisternaleSkin", "omphalion", "pubicSymphysisSkin"], () => h("sternalAngleSkin") > h("xiphisternaleSkin") && h("xiphisternaleSkin") > h("omphalion") && h("omphalion") > h("pubicSymphysisSkin"), "sternal angle, xiphisternale, navel and pubis in order down the front"],
    [["vertexSkin", "glabellaSkin", "nasionSkin", "rhinionSkin", "pronasale", "subnasale", "stomion", "pogonionSkin", "mentonSkin"], () => ["vertexSkin", "glabellaSkin", "nasionSkin", "rhinionSkin", "pronasale", "subnasale", "stomion", "pogonionSkin", "mentonSkin"].every((a, i, all) => i === 0 || h(all[i - 1]) > h(a)), "the face's midline points in order from the crown down"],
    [["cheilionL", "cheilionR", "stomion"], () => Math.abs(h("cheilionL") - h("stomion")) < 0.008 && p("cheilionL")[2] < p("stomion")[2], "the mouth's corners level with stomion (within 8 mm) and behind it"],
  );
  const flags = Object.fromEntries(Object.keys(landmarks).map((k2) => [k2, []]));
  for (const [name] of Object.entries(landmarks)) {
    const l = LANDMARKS[name] ?? LANDMARKS[name.replace(/[LR]$/, "")];
    if (spacing[name]) flags[name].push(`spacing: the line misses the vertex by ${(residual[name] * 1000).toFixed(1)} mm but crosses hm08's skin in a quad the vertex is a corner of; the quads there are coarser than the tolerance`);
    else if (residual[name] > 0.012) flags[name].push("far: the line misses the vertex by more than 12 mm (magenta in the viewer)");
    else if (residual[name] > l.tolerance) flags[name].push(`tolerance: the line misses the vertex by ${(residual[name] * 1000).toFixed(1)} mm, over the landmark's ${(l.tolerance * 1000).toFixed(0)} mm`);
    if (depth[name] && Math.abs(depth[name][1] - depth[name][0]) > 0.02) flags[name].push(`depth: the carried bony point lies ${(Math.abs(depth[name][1] - depth[name][0]) * 1000).toFixed(0)} mm ${depth[name][1] < depth[name][0] ? "outside" : "inside"} hm08's skin where ours has ${(depth[name][0] * 1000).toFixed(0)} mm of tissue`);
  }
  for (const [m, x] of Object.entries(pop)) {
    if (Math.min(Math.abs(x.female.z), Math.abs(x.male.z)) <= 2) continue;
    for (const name of x.on) flags[name].push(`population: ${m} ${(x.value * 1000).toFixed(0)} mm, z ${x.female.z} (women) / ${x.male.z} (men)`);
  }
  for (const [on, holds, ask] of RELATIONS) if (!holds()) for (const name of on) flags[name]?.push(`relation: fails "${ask}"`);
  for (const k2 of Object.keys(flags)) flags[k2] = [...new Set(flags[k2])];
  const review = {
    format: 1,
    generated: "scripts/anatomy/map-template.mjs --review",
    map: { sha256: createHash("sha256").update(readFileSync(OUT)).digest("hex") },
    stature: r4(top - floor),
    flag: { far: 0.012 },
    landmarks: Object.fromEntries(Object.entries(landmarks).map(([name, v]) => {
      const l = LANDMARKS[name] ?? LANDMARKS[name.replace(/[LR]$/, "")];
      const b = l.of ? LANDMARKS[l.of] : null;
      return [name, {
        vertex: v, how: out.how[name], region: l.region, tolerance: l.tolerance,
        target: b ? b.definition : l.definition, surface: l.definition,
        at: pos(v).map(r4), normal: nrm(v).map(r4),
        residual: residual[name], depth: depth[name], carried: carried[name],
        measures: Object.keys(MEASURED).filter((m) => MEASURED[m][1].includes(name)),
        status: residual[name] > 0.012 && !spacing[name] ? "magenta" : flags[name].length ? "check" : "no flag",
        flags: flags[name],
      }];
    })),
    population: pop,
    relations: RELATIONS.map(([on, holds, ask]) => ({ ask, on, holds: holds() })),
  };
  const file = new URL("../../docs/anatomy/gates/phase2/landmark-review.json", import.meta.url);
  writeFileSync(file, JSON.stringify(review, null, 1) + "\n");
  console.log(`wrote ${file.pathname}; the map is unchanged`);
  process.exit(0);
}
writeFileSync(OUT, JSON.stringify(out) + "\n");
const worst = Object.entries(residual).sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log(`wrote ${OUT.pathname} (${(JSON.stringify(out).length / 1024).toFixed(0)} KB)`);
console.log(`mirror: worst pair ${(worstMirror * 1000).toFixed(2)} mm; ${ALL.filter((i) => mirror[mirror[i]] !== i).length} not mutual`);
console.log(`landmarks: ${Object.keys(landmarks).length}; worst snaps ${worst.map(([n2, d]) => `${n2} ${(d * 1000).toFixed(0)} mm`).join(", ")}`);
console.log(`girths (m): ${Object.entries(girth).map(([n2, g]) => `${n2} ${g.toFixed(3)}`).join(", ")}`);
console.log(`masks: ${Object.entries(masks).map(([n2, v]) => `${n2} ${v.length}`).join(", ")}`);
console.log(`contacts: ${Object.entries(contacts).map(([n2, v]) => `${n2} ${v.a.length}/${v.b.length}`).join(", ")}`);
console.log(`ANSUR II z at stature ${top.toFixed(3)}: ${JSON.stringify(zScores)}`);
console.log(`crotch ${crotch.toFixed(3)} m; features ${JSON.stringify(Object.fromEntries(Object.entries(FEATURE).map(([n2, v]) => [n2, pos(v).map(r4)])))}`);
