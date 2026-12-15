// serratus (and all sheets) per stage, ninth vs tenth: folds count over runs, selfX worst/p90/median, seed-0 only too.
import { readFileSync, readdirSync } from "node:fs";
const [a, b] = process.argv.slice(2);
const load = (d) => readdirSync(d).filter((f) => /^(ref|male|female|varied)-s\d\.json$/.test(f)).map((f) => JSON.parse(readFileSync(d + "/" + f, "utf8")));
const A = load(a), B = load(b);
const st = (xs) => { const s = [...xs].sort((p, q) => p - q); return `${s.at(-1)}/${s[Math.ceil(.9*s.length)-1]}/${s.length%2?s[s.length>>1]:(s[s.length/2-1]+s[s.length/2])/2}`; };
const keys = Object.keys(B[0].stages.final).filter((k) => /^(serratus|trapezius|latissimus|pectoralis-major|gluteus-maximus)/.test(k)).sort();
for (const stage of ["raw", "laid", "final"]) {
  console.log(`\n${stage}: key | folds 9th → 10th | selfX worst/p90/med 9th → 10th | seed0 folds 9th → 10th`);
  for (const k of keys) {
    const r = (R) => R.map((x) => x.stages[stage][k]).filter(Boolean);
    const fa = r(A), fb = r(B), f0 = (R) => R.filter((x) => x.seed === 0).map((x) => x.stages[stage][k]).filter((x) => x.fails.includes("folds")).length;
    console.log(k.padEnd(32), `${fa.filter((x) => x.fails.includes("folds")).length}/${fa.length} → ${fb.filter((x) => x.fails.includes("folds")).length}/${fb.length}`.padEnd(16), `${st(fa.map((x) => x.selfX))} → ${st(fb.map((x) => x.selfX))}`.padEnd(34), `${f0(A)}/4 → ${f0(B)}/4`);
  }
}
// any regression elsewhere: per key/stage compare fail sets
let reg = [];
for (const stage of ["raw", "laid", "final"]) for (const k of Object.keys(B[0].stages[stage] ?? {})) for (const rb of B) {
  const ra = A.find((x) => x.body === rb.body && x.seed === rb.seed); const fa = ra?.stages[stage]?.[k]?.fails ?? [], fb = rb.stages[stage][k].fails;
  for (const c of fb) if (!fa.includes(c)) reg.push(`${stage} ${rb.body} s${rb.seed} ${k} +${c}`);
}
console.log(`\nnew fails (10th vs 9th, same body/seed): ${reg.length}`); console.log(reg.slice(0, 60).join("\n"));
