// Trapezius layouts compared, bones only, 4 bodies: one chart vs per part (planes on/off). Raw and settled.
// Per part: crossing triangles (by nearest node's path), fibre direction (station tangents against the part's own
// origin→insertion direction: backward steps and worst angle); interfaces: normal turn across each shared path.
const R = process.env.ROOT ?? "";
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Sh = await import(R + "dist/anatomy/muscle/sheet.js");
const Fo = await import(R + "dist/anatomy/validate/folds.js");
const BODIES = { ref: () => bodyOf({}), male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body, female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body };
const rec = A.MUSCLE_LIST.find((r) => r.id === "trapezius");
const VARIANTS = JSON.parse(process.env.VARIANTS ?? '{"one chart":{"perPart":false},"per part":{"perPart":true},"per part, no planes":{"perPart":true,"planes":false}}');
const deg = (x) => (x * 180) / Math.PI;
const v3 = (a, i) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
function analyse(f, bounds, sk, skel, bones) {
  const n1 = f.ns + 1, m = A.meshOf(f, false), rep = A.muscleReport(f, rec, sk, bones, { builder: "sheet", names: skel, mesh: m });
  const partOf = (j) => f.spans.findIndex((s, k) => A.U ? false : false);
  const U = Array.from({ length: f.nu }, (_, j) => j); void U; void partOf;
  // part of a path: from the spans by the path's U (fascicles exports U)
  const spanAt = (j) => f.spans.findIndex((s, k) => F.U[j] <= s.u1 || k === f.spans.length - 1);
  const pairs = Fo.selfIntersections(m), P = m.position, perPart = f.spans.map(() => 0); let atBound = 0;
  for (const [ta, tb] of pairs) for (const t of [ta, tb]) {
    const c = [0, 0, 0]; for (let k = 0; k < 3; k++) { const v = m.index[3 * t + k]; for (let q = 0; q < 3; q++) c[q] += P[3 * v + q] / 3; }
    let best = 1e9, bn = 0; for (let v = 0; v < f.nu * n1; v++) { const d = Math.hypot(...sub(v3(f.mid, v), c)); if (d < best) { best = d; bn = v; } }
    const j = Math.floor(bn / n1); perPart[spanAt(j)]++; if (bounds.includes(j)) atBound++;
  }
  // fibre direction per part
  const fib = f.spans.map((sp, k) => {
    const js = Array.from({ length: f.nu }, (_, j) => j).filter((j) => spanAt(j) === k && j > 0 && j < f.nu - 1);
    const o = [0, 0, 0], i = [0, 0, 0]; for (const j of js) for (let q = 0; q < 3; q++) { o[q] += f.mid[(j * n1) * 3 + q] / js.length; i[q] += f.mid[(j * n1 + f.ns) * 3 + q] / js.length; }
    const dir = nrm(sub(i, o)); let back = 0, worst = 0;
    for (const j of js) for (let s = 0; s < f.ns; s++) { const t = nrm(sub(v3(f.mid, j * n1 + s + 1), v3(f.mid, j * n1 + s))), a = deg(Math.acos(Math.max(-1, Math.min(1, dot(t, dir))))); if (a > 90) back++; worst = Math.max(worst, a); }
    return `${sp.part} back ${back} worst ${worst.toFixed(0)}°`;
  });
  // interface: normal turn across each shared path vs the median turn between neighbouring paths elsewhere
  const turn = (j1, j2, s) => deg(Math.acos(Math.max(-1, Math.min(1, dot(v3(f.normal, j1 * n1 + s), v3(f.normal, j2 * n1 + s))))));
  const inter = bounds.map((b) => { let w = 0; for (let s = 1; s < f.ns; s++) w = Math.max(w, turn(b - 1, b + 1, s)); return `j${b} ${w.toFixed(0)}°`; });
  const all = []; for (let j = 1; j + 2 < f.nu; j++) for (let s = 1; s < f.ns; s++) all.push(turn(j, j + 2, s)); all.sort((a, b) => a - b);
  return { selfX: rep.selfX, crossed: rep.crossed, inverted: rep.inverted, twist: +rep.twist.toFixed(0), backward: rep.backward, reachMm: +(rep.reach * 1000).toFixed(1), ratio: +rep.ratio.toFixed(3), boneMm: +(rep.bone * 1000).toFixed(1),
    fails: rep.fails.join(","), perPart: perPart.join("/"), atBound, fib: fib.join("; "), inter: inter.join(" ") || "—", turnP90: all[Math.floor(0.9 * all.length)].toFixed(0) };
}
const which = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BODIES);
for (const b of which) {
  const body = BODIES[b](), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk), bones = new A.Obstacles(skel.prims);
  for (const [name, ov] of Object.entries(VARIANTS)) {
    for (const k of Object.keys(Sh.sheetOverride)) delete Sh.sheetOverride[k];
    Object.assign(Sh.sheetOverride, ov);
    Sh.sheetDiag.length = 0;
    const raws = [], t0 = process.cpuUsage();
    const [st] = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(f) });
    const cpu = process.cpuUsage(t0), bounds = Sh.sheetDiag.at(-1)?.boundaries ?? [];
    const r = analyse(raws[0], bounds, sk, skel, bones), s = analyse(st, bounds, sk, skel, bones);
    console.log(`${b} | ${name} | bounds ${bounds.join(",") || "—"} | cpu ${((cpu.user + cpu.system) / 1e6).toFixed(1)} s`);
    for (const [lab, x] of [["raw", r], ["settled", s]]) console.log(`   ${lab.padEnd(8)} selfX ${x.selfX} (parts ${x.perPart}, on shared ${x.atBound}) cr ${x.crossed} inv ${x.inverted} twist ${x.twist} bk ${x.backward} reach ${x.reachMm} vol ${x.ratio} bone ${x.boneMm} | interfaces ${x.inter} (p90 elsewhere ${x.turnP90}°) | ${x.fib} | fails ${x.fails}`);
  }
}
