// Eleventh pass (GATE.md §0.76–§0.78): trapezius layouts compared, bones only, 4 bodies, raw and settled.
// Per variant: crossings by part and by section (origin third / belly / insertion third of the stations); fibre
// continuity (angle between neighbouring paths' tangents over the belly stations: worst at each part join, worst and
// p90 elsewhere); each part's fibre direction (backward steps, worst angle against the part's own origin→insertion);
// where each path's insertion end lies (distance to its own part's attachment, mm: a path ending off it ends on bare
// bone); the ascending part's tendinous end (spread of its insertion ends, width where its flesh ends, length of the
// aponeurosis from the flesh end to the insertion); volume raw and settled; bone; attachment reach; CPU.
const R = process.env.ROOT ?? new URL("../../../../../", import.meta.url).pathname;
const { bindPose } = await import(R + "dist/frames.js");
const { bodyOf, solve } = await import(R + "dist/index.js");
const A = await import(R + "dist/anatomy/index.js");
const F = await import(R + "dist/anatomy/muscle/fascicles.js");
const Sh = await import(R + "dist/anatomy/muscle/sheet.js");
const Fo = await import(R + "dist/anatomy/validate/folds.js");
const At = await import(R + "dist/anatomy/muscle/attachments.js");
const BODIES = { ref: () => bodyOf({}), male: () => A.fitSkeleton({ sex: "male", stature: 1.756 }).body, female: () => A.fitSkeleton({ sex: "female", stature: 1.63 }).body,
  varied: () => A.fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: -1.5, biacromialbreadth: 1.5, span: 1.5 } }).body };
const rec = A.MUSCLE_LIST.find((r) => r.id === "trapezius");
const VARIANTS = JSON.parse(process.env.VARIANTS ?? JSON.stringify({
  "A one chart": { converge: false },
  "B one chart + converge": { converge: true },
  "C per part + blend": { converge: false, perPart: true, blend: 2 },
  "D per part + converge + blend": { converge: true, perPart: true, blend: 2 },
  "E per part (tenth pass)": { converge: false, perPart: true },
}));
const deg = (x) => (x * 180) / Math.PI;
const v3 = (a, i) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const ang = (a, b) => deg(Math.acos(Math.max(-1, Math.min(1, dot(a, b)))));
const segDist = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1))); return Math.hypot(...sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])); };
const polyDist = (p, pts) => (pts.length === 1 ? Math.hypot(...sub(p, pts[0])) : Math.min(...pts.slice(1).map((q, i) => segDist(p, pts[i], q))));
function analyse(f, sk, skel, bones) {
  const n1 = f.ns + 1, m = A.meshOf(f, false), rep = A.muscleReport(f, rec, sk, bones, { builder: "sheet", names: skel, mesh: m });
  const spanAt = (j) => f.spans.findIndex((s, k) => F.U[j] <= s.u1 || k === f.spans.length - 1);
  const K = f.spans.length, bounds = [];
  for (let k = 0; k + 1 < K; k++) bounds.push(Math.max(...Array.from({ length: f.nu }, (_, j) => j).filter((j) => spanAt(j) === k)));
  // crossings by part × section
  const pairs = Fo.selfIntersections(m), P = m.position, cell = f.spans.map(() => [0, 0, 0]);
  for (const [ta, tb] of pairs) for (const t of [ta, tb]) {
    const c = [0, 0, 0]; for (let k = 0; k < 3; k++) { const v = m.index[3 * t + k]; for (let q = 0; q < 3; q++) c[q] += P[3 * v + q] / 3; }
    let best = 1e9, bn = 0; for (let v = 0; v < f.nu * n1; v++) { const d = Math.hypot(...sub(v3(f.mid, v), c)); if (d < best) { best = d; bn = v; } }
    const j = Math.floor(bn / n1), s = bn % n1; cell[spanAt(j)][s < n1 / 3 ? 0 : s < (2 * n1) / 3 ? 1 : 2]++;
  }
  // continuity: neighbouring paths' tangents over the belly stations
  const tan = (j, s) => nrm(sub(v3(f.mid, j * n1 + s + 1), v3(f.mid, j * n1 + s)));
  const jw = []; const elsewhere = [];
  for (let j = 1; j + 2 < f.nu; j++) { let w = 0; for (let s = Math.floor(f.ns * 0.2); s < Math.ceil(f.ns * 0.8); s++) w = Math.max(w, ang(tan(j, s), tan(j + 1, s))); (bounds.includes(j) || bounds.includes(j + 1) ? jw : elsewhere).push([j, w]); }
  const joins = bounds.map((b) => `j${b}: ${Math.max(...jw.filter(([j]) => j === b || j + 1 === b).map((x) => x[1])).toFixed(0)}°`);
  const els = elsewhere.map((x) => x[1]).sort((a, b) => a - b);
  // fibre direction per part
  const fib = f.spans.map((sp, k) => {
    const js = Array.from({ length: f.nu }, (_, j) => j).filter((j) => spanAt(j) === k && j > 0 && j < f.nu - 1);
    const o = [0, 0, 0], i = [0, 0, 0]; for (const j of js) for (let q = 0; q < 3; q++) { o[q] += f.mid[(j * n1) * 3 + q] / js.length; i[q] += f.mid[(j * n1 + f.ns) * 3 + q] / js.length; }
    const dir = nrm(sub(i, o)); let back = 0, worst = 0;
    for (const j of js) for (let s = 0; s < f.ns; s++) { const a = ang(tan(j, s), dir); if (a > 90) back++; worst = Math.max(worst, a); }
    return `${sp.part.slice(0, 4)} bk ${back} worst ${worst.toFixed(0)}°`;
  });
  // insertion ends against their own part's attachment
  const ins = rec.parts.map((p) => p.insertion.map((a) => At.attachmentPoints(a, sk, f.side)));
  const off = f.spans.map(() => 0);
  for (let j = 0; j < f.nu; j++) { const k = spanAt(j), e = v3(f.mid, j * n1 + f.ns); off[k] = Math.max(off[k], Math.min(...ins[k].map((pts) => polyDist(e, pts))) * 1000); }
  // ascending part's tendinous end
  const kA = K - 1, jsA = Array.from({ length: f.nu }, (_, j) => j).filter((j) => spanAt(j) === kA && j > bounds.at(-1));
  const ends = jsA.map((j) => v3(f.mid, j * n1 + f.ns));
  const fleshEnd = jsA.map((j) => { const s = Math.round(f.flesh[2 * j + 1] * f.ns); return v3(f.mid, j * n1 + s); });
  const spread = (pts) => Math.max(...pts.flatMap((a) => pts.map((b) => Math.hypot(...sub(a, b))))) * 1000;
  let apoLen = 0; for (const j of jsA) { const s0 = Math.round(f.flesh[2 * j + 1] * f.ns); let l = 0; for (let s = s0; s < f.ns; s++) l += Math.hypot(...sub(v3(f.mid, j * n1 + s + 1), v3(f.mid, j * n1 + s))); apoLen += (l * 1000) / jsA.length; }
  return { selfX: rep.selfX, cell: cell.map((c) => c.join("/")).join(" | "), crossed: rep.crossed, inverted: rep.inverted, reachMm: +(rep.reach * 1000).toFixed(1), ratio: +rep.ratio.toFixed(4), vol: f.volume, boneMm: +(rep.bone * 1000).toFixed(1),
    fails: rep.fails.join(","), joins: joins.join(" "), elsP90: els[Math.floor(0.9 * els.length)].toFixed(0), elsMax: els.at(-1).toFixed(0), fib: fib.join("; "), off: off.map((x) => x.toFixed(1)).join("/"),
    tendon: `ends spread ${spread(ends).toFixed(1)} mm, flesh-end width ${spread(fleshEnd).toFixed(1)} mm, aponeurosis ${apoLen.toFixed(1)} mm (${jsA.length} paths)` };
}
const which = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BODIES);
for (const b of which) {
  const body = BODIES[b](), sk = solve(bindPose(body), body), skel = A.layerOf("skeleton", sk), bones = new A.Obstacles(skel.prims);
  for (const [name, ov] of Object.entries(VARIANTS)) {
    for (const k of Object.keys(Sh.sheetOverride)) delete Sh.sheetOverride[k];
    Object.assign(Sh.sheetOverride, ov);
    Sh.sheetDiag.length = 0;
    const raws = [], t0 = process.cpuUsage();
    const [st] = F.fieldsOf(rec, sk, 0, new A.Obstacles(skel.prims), { builder: "sheet", onRaw: (f) => raws.push(F.cloneField(f)) });
    const cpu = process.cpuUsage(t0), d = Sh.sheetDiag.at(-1);
    const r = analyse(raws[0], sk, skel, bones), s = analyse(st, sk, skel, bones);
    console.log(`${b} | ${name} | held bounds ${d.boundaries.join(",") || "—"} | ins chain ${d.insertionChain.length} | cpu ${((cpu.user + cpu.system) / 1e6).toFixed(1)} s | settled/raw volume ${(s.vol / r.vol).toFixed(4)}`);
    for (const [lab, x] of [["raw", r], ["settled", s]]) console.log(`   ${lab.padEnd(8)} selfX ${x.selfX} [desc|trans|asc, origin/belly/insertion: ${x.cell}] cr ${x.crossed} inv ${x.inverted} | joins ${x.joins} (else p90 ${x.elsP90}° max ${x.elsMax}°) | ${x.fib} | end off own attachment mm ${x.off} | asc ${x.tendon} | reach ${x.reachMm} vol ${x.ratio} bone ${x.boneMm} | fails ${x.fails}`);
  }
}
