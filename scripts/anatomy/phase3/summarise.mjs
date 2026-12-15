// Phase 3 gate (experimental): per-muscle tables from report.mjs runs, as Markdown. Each cell is the worst case
// over the runs given, then, where there are ten or more, the 90th percentile and the median (judged by worst case
// and p90, GATE.md §0.44; the median is reported alongside, §0.67 review). Fails are counted over runs ("3/8").
//
//   node scripts/anatomy/phase3/summarise.mjs [--stage raw|laid|final] [--all] [--label text] run1.json run2.json …
//
// Without --all only the bellies the sheet builder makes are listed.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d);
const stage = flag("--stage", "final"), label = flag("--label", "");
const all = args.includes("--all") && args.splice(args.indexOf("--all"), 1);
const runs = args.map((f) => JSON.parse(readFileSync(f, "utf8"))).filter((r) => r.stages[stage]);
if (!runs.length) throw new Error(`no runs with a ${stage} stage`);

const SHEETS = new Set(["trapezius", "latissimus-dorsi", "pectoralis-major", "serratus-anterior", "gluteus-maximus"]);
const keys = [...new Set(runs.flatMap((r) => Object.keys(r.stages[stage])))].filter((k) => all || SHEETS.has(k.split("/")[0])).sort();
const worst = (xs, f = Math.max) => (xs.length ? f(...xs) : NaN);
const p90 = (xs) => {
  if (xs.length < 10) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.ceil(0.9 * s.length) - 1];
};
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const cell = (xs, fmt, low = false) => {
  const w = worst(xs, low ? Math.min : Math.max), p = p90(low ? xs.map((x) => -x) : xs);
  return p === null ? fmt(w) : `${fmt(w)} (p90 ${fmt(low ? -p : p)}, med ${fmt(median(xs))})`;
};
const mm = (x) => (x * 1000).toFixed(1);
const count = (rows, check) => `${rows.filter((r) => r.fails.includes(check)).length}/${rows.length}`;

const bodies = [...new Set(runs.map((r) => r.body))].join(", "), seeds = [...new Set(runs.map((r) => r.seed))].sort((a, b) => a - b).join(", ");
const builders = [...new Set(runs.map((r) => r.builder))].join(", ");
const out = [
  `${label ? `**${label}.** ` : ""}Stage **${stage}**; ${runs.length} runs (bodies ${bodies}; seeds ${seeds}; builder ${builders}). Worst case over the runs${runs.length >= 10 ? ", then p90 and median" : ""}.`,
  "",
  "| belly | built by | folds | self-x pairs | attach. mm | volume ratio (min, max) | bone mm | overlap mm (pairs) | continuity | CPU s |",
  "|---|---|---|---|---|---|---|---|---|---|",
];
for (const k of keys) {
  const rows = runs.map((r) => r.stages[stage][k]).filter(Boolean);
  const by = [...new Set(rows.map((r) => r.builtBy))].join(", ");
  const cpu = rows.map((r) => r.cpu).filter((x) => x != null);
  out.push(
    `| ${k} | ${by} | ${count(rows, "folds")} | ${cell(rows.map((r) => r.selfX), String)} | ${cell(rows.map((r) => r.reach), mm)}${rows.some((r) => r.fails.includes("attachment")) ? " ✗" : ""} | ` +
      `${cell(rows.map((r) => r.ratio), (x) => x.toFixed(3), true)}, ${cell(rows.map((r) => r.ratio), (x) => x.toFixed(3))}${rows.some((r) => r.fails.includes("volume")) ? " ✗" : ""}${rows.some((r) => r.estimated) ? " (est.)" : ""} | ` +
      `${cell(rows.map((r) => r.bone), mm)}${rows.some((r) => r.fails.includes("bone")) ? " ✗" : ""} | ` +
      `${cell(rows.map((r) => r.overlapWorst), mm)} (${worst(rows.map((r) => r.overlapPairs))}) | ${count(rows, "continuity")} | ${cpu.length ? worst(cpu).toFixed(1) : "—"} |`,
  );
}
const pass = keys.filter((k) => runs.every((r) => r.stages[stage][k] && !r.stages[stage][k].fails.length));
out.push("", `Bellies passing every check in every run: ${pass.length ? pass.join(", ") : "none"}.`);
const hashes = {};
for (const r of runs) (hashes[`${r.body} seed ${r.seed} ${r.builder} ${r.root ?? ""}`] ??= new Set()).add(r.hash);
const repeated = Object.entries(hashes).filter(([, h]) => h.size > 1);
if (repeated.length) out.push(`Not deterministic: ${repeated.map(([k]) => k).join("; ")}.`);
console.log(out.join("\n"));
