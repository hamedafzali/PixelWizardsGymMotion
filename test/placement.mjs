// Placement checks for the template's landmark vertices (F37): is each landmark on the right part of
// the body, beside the right neighbours, and not on the region next door? These are anatomical relations
// in each joint's own frame and region memberships, not distances to an expected point, so they hold on
// any template and catch the misplacements the Phase 2 review found by eye (gonion on the neck, zygion on
// the ear, metacarpalHead3 on the palm, the epicondyles on the elbow's front and back, the acromion on the
// deltoid, the patella above the knee). A helper, not a test file: test/placement.test.mjs runs it.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const perp = (v, d) => norm(sub(v, mul(d, dot(v, d))));
const deg = (a, b) => (Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180) / Math.PI;

/** hm08's body regions from its own skeleton: each vertex takes the region of its nearest bone. */
const BONES = [
  ["cranium", "head", "head-2"],
  ["face", "head", "jaw"],
  ["neck", "neck", "head"],
  ["trunk", "pelvis", "spine-4"], ["trunk", "spine-4", "spine-3"], ["trunk", "spine-3", "spine-2"], ["trunk", "spine-2", "spine-1"], ["trunk", "spine-1", "neck"],
  ["trunk", "neck", "l-clavicle"], ["trunk", "l-clavicle", "l-shoulder"], ["trunk", "l-scapula", "l-shoulder"], ["trunk", "pelvis", "l-upper-leg"],
  ["upperArm", "l-shoulder", "l-elbow"],
  ["forearm", "l-elbow", "l-hand"],
  ["hand", "l-hand", "l-finger-1-1"], ["hand", "l-hand", "l-finger-2-1"], ["hand", "l-hand", "l-finger-3-1"], ["hand", "l-hand", "l-finger-4-1"], ["hand", "l-hand", "l-finger-5-1"],
  ["thigh", "l-upper-leg", "l-knee"],
  ["shin", "l-knee", "l-ankle"],
  ["foot", "l-ankle", "l-foot-1"], ["foot", "l-foot-1", "l-foot-2"], ["foot", "l-ankle", "l-toe-1-1"], ["foot", "l-ankle", "l-toe-5-1"],
];
/** Where each landmark's `region` may lie among those bones: its own segment, or the one across the joint it sits at. */
export const ALLOWED = {
  head: ["cranium", "face"], neck: ["neck", "trunk"], chest: ["trunk"], back: ["trunk"], abdomen: ["trunk"], pelvis: ["trunk"],
  shoulder: ["trunk", "upperArm"], arm: ["upperArm", "forearm"], forearm: ["forearm", "upperArm", "hand"], hand: ["hand"],
  hip: ["trunk", "thigh"], knee: ["thigh", "shin"], leg: ["shin", "thigh", "foot"], foot: ["foot"],
};

export function placement(T, N, map, LANDMARKS) {
  const P = T.positions, J = T.header.joints;
  const pos = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
  const nrm = (i) => [N[3 * i], N[3 * i + 1], N[3 * i + 2]];
  const sideJ = (name, s) => (name.startsWith("l-") && s ? J["r-" + name.slice(2)] : J[name]);
  const segDist = (p, a, b) => { const ab = sub(b, a); const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return len(sub(p, add(a, mul(ab, t)))); };
  const regionOf = (i) => {
    const p = pos(i), s = p[0] < 0 ? 1 : 0;
    let best = null, bd = Infinity;
    for (const [r, a, b] of BONES) { const d = segDist(p, sideJ(a, s), sideJ(b, s)); if (d < bd) { bd = d; best = r; } }
    return best;
  };
  const L = map.landmarks, at = (n) => pos(L[n]), nm = (n) => nrm(L[n]);
  const inMask = (n, m) => map.masks[m]?.includes(L[n]) ?? false;
  const problems = [];
  const check = (kind, on, ok, ask) => { if (!ok) problems.push({ kind, on, ask }); };

  // 1. Region: each landmark on its own part of the body.
  for (const [name, v] of Object.entries(L)) {
    const l = LANDMARKS[name] ?? LANDMARKS[name.replace(/[LR]$/, "")];
    const allowed = ALLOWED[l.region];
    if (!allowed) throw new Error(`no allowed regions for ${l.region}`);
    const r = regionOf(v);
    check("region", [name], allowed.includes(r), `${name} (${l.region}) lies on hm08's ${r}, not ${allowed.join(" or ")}`);
  }

  // The ear: lateral head vertices facing medially (the back of the auricle and its groove); no landmark marks it.
  for (const [s, t] of [[0, "L"], [1, "R"]]) {
    const sg = s ? -1 : 1, n = (id) => `${id}Skin${t}`, lat = [sg, 0, 0];
    const ear = [];
    for (let i = 0; i < P.length / 3; i++) if (P[3 * i] * sg > 0.05 && P[3 * i + 1] > J.jaw[1] && P[3 * i + 1] < sideJ("l-eye", s)[1] + 0.05 && N[3 * i] * sg < -0.2) ear.push(i);
    const earZ = ear.map((i) => P[3 * i + 2]), earY = ear.map((i) => P[3 * i + 1]);
    const earFront = Math.max(...earZ), earBack = Math.min(...earZ), earLow = Math.min(...earY);

    // 2. Adjacency: each landmark against its neighbours, in the local anatomical frame.
    // Head: zygion on the cheekbone in front of the ear; gonion at the jaw's angle below the ear and behind the mouth.
    check("adjacency", [n("zygion")], at(n("zygion"))[2] > earFront, `${n("zygion")} lies in front of the ear`);
    check("adjacency", [n("zygion"), `cheilion${t}`], at(n("zygion"))[1] > at(`cheilion${t}`)[1] && at(n("zygion"))[1] < sideJ("l-eye", s)[1] + 0.02, `${n("zygion")} lies between the mouth's corner and the eye in height`);
    check("adjacency", [n("zygion"), n("gonion")], at(n("zygion"))[0] * sg > at(n("gonion"))[0] * sg, `bizygomatic breadth exceeds bigonial (${n("zygion")} lateral of ${n("gonion")})`);
    check("adjacency", [n("gonion")], at(n("gonion"))[1] < earLow && at(n("gonion"))[2] > earBack, `${n("gonion")} lies below the ear and in front of its back edge`);
    check("adjacency", [n("gonion"), `cheilion${t}`, "mentonSkin"], at(n("gonion"))[2] < at(`cheilion${t}`)[2] && at(n("gonion"))[1] > at("mentonSkin")[1], `${n("gonion")} lies behind the mouth's corner and above menton`);
    check("adjacency", [n("gonion")], dot(nm(n("gonion")), lat) > 0.3, `${n("gonion")} faces outward, off the side of the jaw`);

    // Shoulder: the acromion sits over the joint (within 45° of vertical from it) on the shoulder's top, not on the deltoid's side.
    const sh = sideJ("l-shoulder", s), ac = sub(at(n("acromion")), sh);
    check("adjacency", [n("acromion")], ac[1] > 0 && Math.atan2(ac[0] * sg, ac[1]) < Math.PI / 4 && ac[0] * sg > 0, `${n("acromion")} lies above the shoulder joint and lateral of it, within 45° of vertical`);
    check("adjacency", [n("acromion")], nm(n("acromion"))[1] > Math.abs(nm(n("acromion"))[0]), `${n("acromion")} faces up more than out (the top of the shoulder, not the deltoid)`);

    // Elbow: in its hinge frame.
    const el = sideJ("l-elbow", s), u = norm(sub(el, sh)), f = norm(sub(sideJ("l-hand", s), el));
    const hinge = norm(cross(f, u)), lateral = mul(hinge, sg), anterior = perp(f, u);
    const le = at(n("lateralEpicondyle")), me = at(n("medialEpicondyle"));
    check("adjacency", [n("lateralEpicondyle"), n("medialEpicondyle")], deg(perp(sub(le, me), u), lateral) < 30, `the epicondyles lie along the elbow's hinge axis, lateral one outward (within 30°)`);
    check("adjacency", [n("olecranon")], dot(sub(at(n("olecranon")), el), anterior) < 0, `${n("olecranon")} lies behind the elbow`);
    check("adjacency", [n("radiale"), n("lateralEpicondyle")], dot(sub(at(n("radiale")), le), f) > 0, `${n("radiale")} lies distal of the lateral epicondyle along the forearm`);

    // Hand: metacarpalHead3 on the back of the hand, distal of the wrist.
    const palm = map.masks[`palm${t}`], palmN = norm(palm.reduce((a, i) => add(a, nrm(i)), [0, 0, 0]));
    check("adjacency", [n("metacarpalHead3")], dot(nm(n("metacarpalHead3")), palmN) < 0, `${n("metacarpalHead3")} faces away from the palm (the knuckle, on the back of the hand)`);
    check("adjacency", [n("metacarpalHead3")], dot(sub(at(n("metacarpalHead3")), sideJ("l-hand", s)), sub(sideJ("l-finger-3-1", s), sideJ("l-hand", s))) > 0, `${n("metacarpalHead3")} lies distal of the wrist`);

    // Knee and ankle: along the shin, in the leg's frame (hm08's shins tilt out in its A-pose).
    const kn = sideJ("l-knee", s), up = norm(sub(kn, sideJ("l-ankle", s)));
    const toes = mix(sideJ("l-toe-1-1", s), sideJ("l-toe-5-1", s), 0.5), ant = perp(sub(toes, sideJ("l-ankle", s)), up), legLat = mul(cross(up, ant), sg);
    const along = (name) => dot(at(name), up);
    check("adjacency", [n("patella")], dot(sub(at(n("patella")), kn), ant) > 0 && dot(nm(n("patella")), ant) > 0.7, `${n("patella")} lies on the front of the knee, facing forward`);
    check("adjacency", [n("patella"), n("tibialeMediale"), n("tibialTuberosity")], along(n("patella")) > along(n("tibialeMediale")) && along(n("tibialeMediale")) > along(n("tibialTuberosity")), `along the shin: mid-patella, then tibiale, then the tibial tuberosity`);
    // Standing, mid-patella sits about level with the femoral condyles' centre (hm08's knee joint): above tibiale
    // by less than twice the joint's own height over tibiale. Scale-free: it is the knee's own proportion.
    check("adjacency", [n("patella"), n("tibialeMediale")], along(n("patella")) - along(n("tibialeMediale")) < 2 * (dot(kn, up) - along(n("tibialeMediale"))), `${n("patella")} lies at the knee joint's level, not up on the thigh`);
    check("adjacency", [n("fibularHead"), n("tibialeMediale")], along(n("fibularHead")) < along(n("tibialeMediale")), `${n("fibularHead")} lies below tibiale along the shin`);
    check("adjacency", [n("fibularHead"), n("tibialTuberosity")], dot(sub(at(n("fibularHead")), at(n("tibialTuberosity"))), legLat) > 0 && dot(sub(at(n("fibularHead")), at(n("tibialTuberosity"))), ant) < 0, `${n("fibularHead")} lies lateral of and behind the tibial tuberosity`);
    check("adjacency", [n("tibialeMediale")], dot(sub(at(n("tibialeMediale")), kn), legLat) < 0, `${n("tibialeMediale")} lies on the knee's medial side`);
    check("adjacency", [n("medialMalleolus"), n("lateralMalleolus")], along(n("medialMalleolus")) > along(n("lateralMalleolus")) && dot(sub(at(n("lateralMalleolus")), at(n("medialMalleolus"))), legLat) > 0, `the medial malleolus lies higher along the shin than the lateral, and medial of it`);

    // Foot: the heel on the back of the heel, between the malleoli across the leg, not on its flank; the first
    // metatarsal head on the foot's medial side, in front of the ankle.
    const back = mul(perp(sub(toes, sideJ("l-ankle", s)), up), -1), across = (name) => dot(at(name), legLat);
    check("adjacency", [n("heel")], dot(norm(perp(nm(n("heel")), up)), back) > 0.9, `${n("heel")} faces straight back, not off the heel's side`);
    check("adjacency", [n("heel"), n("medialMalleolus"), n("lateralMalleolus")], across(n("heel")) > across(n("medialMalleolus")) && across(n("heel")) < across(n("lateralMalleolus")), `${n("heel")} lies between the malleoli across the leg`);
    check("adjacency", [n("firstMetatarsalHead")], dot(nm(n("firstMetatarsalHead")), legLat) < 0 && dot(sub(at(n("firstMetatarsalHead")), sideJ("l-ankle", s)), ant) > 0, `${n("firstMetatarsalHead")} lies on the foot's medial side, in front of the ankle`);

    // 3. Adjacent regions: not on the part next door (masks of the map's own creases, palm and sole).
    for (const id of ["lateralEpicondyle", "medialEpicondyle", "olecranon", "radiale"]) check("adjacent", [n(id)], !inMask(n(id), `creaseElbow${t}`), `${n(id)} is not in the elbow's crease`);
    for (const id of ["patella", "fibularHead", "tibialeMediale", "tibialTuberosity"]) check("adjacent", [n(id)], !inMask(n(id), `creaseKnee${t}`), `${n(id)} is not in the back of the knee`);
    check("adjacent", [n("metacarpalHead3")], !inMask(n("metacarpalHead3"), `palm${t}`), `${n("metacarpalHead3")} is not on the palm`);
    for (const id of ["medialMalleolus", "lateralMalleolus", "firstMetatarsalHead"]) check("adjacent", [n(id)], !inMask(n(id), `sole${t}`), `${n(id)} is not on the sole`);
    check("adjacent", [n("acromion")], !inMask(n("acromion"), `creaseAxilla${t}`), `${n("acromion")} is not in the armpit`);
    check("adjacent", [n("gonion")], regionOf(L[n("gonion")]) !== "neck", `${n("gonion")} is on the jaw, not the neck`);
    check("adjacent", [n("zygion")], !ear.includes(L[n("zygion")]), `${n("zygion")} is not on the ear`);
  }
  // Trunk: front landmarks face forward, back landmarks back.
  for (const name of ["sternalAngleSkin", "xiphisternaleSkin", "pubicSymphysisSkin", "asisSkinL", "asisSkinR"]) check("adjacency", [name], nm(name)[2] > 0.3, `${name} lies on the front of the trunk`);
  for (const name of ["cervicaleSkin", "scapulaInferiorAngleSkinL", "scapulaInferiorAngleSkinR", "psisSkinL", "psisSkinR"]) check("adjacency", [name], nm(name)[2] < -0.3, `${name} lies on the back of the trunk`);
  return { problems, regionOf };
}
