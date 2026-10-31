// Measures how human every exercise moves (see src/audit.ts) and compares it
// with the recorded baseline, so a change shows what it fixed and what it broke.
//
//   npm run audit                 # table of problems, and changes since the baseline
//   npm run audit -- --write      # record the current numbers as the new baseline
//   npm run audit -- e-squat      # just these
//
// test/audit.test.mjs fails if any exercise gets worse than the baseline.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AUDIT_KEYS, AUDIT_NOTICE as NOTICE, auditMotion, EXERCISE_IDS, MOTIONS, resolveMotion } from "../dist/index.js";

const file = fileURLToPath(new URL("../test/audit-baseline.json", import.meta.url));
const args = process.argv.slice(2);
const write = args.includes("--write");
const want = args.filter((a) => !a.startsWith("--"));
const ids = want.length ? EXERCISE_IDS.filter((id) => want.includes(id)) : EXERCISE_IDS;

const UNIT = { reach: "m", joints: "°", balance: "m", slip: "m", floor: "m", collide: "m", jolt: "m/s" };

const results = {};
for (const id of ids) {
  const { motion, equipment } = resolveMotion(MOTIONS[id]);
  const r = auditMotion(motion, equipment);
  results[id] = Object.fromEntries([...AUDIT_KEYS.map((k) => [k, +r[k].toFixed(4)]), ["joint", r.joint], ["slipped", r.slipped]]);
}

let baseline = {};
try {
  baseline = JSON.parse(readFileSync(file, "utf8"));
} catch {}

// Summary: how many exercises show each problem.
console.log(`\n${ids.length} exercises\n`);
console.log("problem    exercises   worst");
for (const k of AUDIT_KEYS) {
  const hit = ids.filter((id) => results[id][k] > NOTICE[k]);
  const worst = ids.reduce((a, id) => (results[id][k] > results[a][k] ? id : a), ids[0]);
  console.log(`${k.padEnd(10)} ${String(hit.length).padStart(4)}        ${results[worst][k]}${UNIT[k]} ${worst}${k === "joints" ? ` (${results[worst].joint})` : k === "slip" ? ` (${results[worst].slipped})` : ""}`);
}

// Per exercise: the problems it has.
console.log("\nby exercise");
for (const id of ids) {
  const bad = AUDIT_KEYS.filter((k) => results[id][k] > NOTICE[k]).map((k) => `${k} ${results[id][k]}${UNIT[k]}${k === "joints" ? ` ${results[id].joint}` : k === "slip" ? ` ${results[id].slipped}` : ""}`);
  if (bad.length) console.log(`  ${id.padEnd(22)} ${bad.join(" · ")}`);
}

// Against the baseline.
const changes = [];
for (const id of ids) {
  const b = baseline[id];
  if (!b) continue;
  for (const k of AUDIT_KEYS) {
    const d = results[id][k] - b[k];
    if (Math.abs(d) > NOTICE[k] / 4) changes.push(`  ${d < 0 ? "better" : "WORSE "} ${id.padEnd(22)} ${k} ${b[k]} → ${results[id][k]}`);
  }
}
if (changes.length) console.log(`\nsince the baseline\n${changes.join("\n")}`);

if (write) {
  writeFileSync(file, JSON.stringify(want.length ? { ...baseline, ...results } : results, null, 1) + "\n");
  console.log(`\nwrote ${file}`);
}
