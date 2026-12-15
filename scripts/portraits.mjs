// Renders close-ups of the figure — the head from the front, three-quarter
// and side, the torso, and the whole body — into snapshots/<label>/, beside
// another label's when given. For judging the sculpt.
//
//   npm run build && node scripts/portraits.mjs --label before
//   node scripts/portraits.mjs --label after --compare before
//   node scripts/portraits.mjs --label wip --only head
//   node scripts/portraits.mjs --label tall --body height=1.95,legs=1.08   # another body (bodyOf)
//   node scripts/portraits.mjs --label bones --page anatomy [--pose bind] [--layers skeleton]   # the anatomy layers alone

import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const label = flag("--label") ?? "portrait";
const compare = flag("--compare");
const only = flag("--only");
const body = flag("--body");
const pose = flag("--pose");
const layers = flag("--layers");
const anatomy = flag("--page") === "anatomy";
const out = `${root}snapshots/${label}`;
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");

const ALL = [
  ["head-front", "head", 0],
  ["head-34", "head", 35],
  ["head-side", "head", 90],
  ["head-back", "head", 160],
  ["face-front", "face", 0],
  ["face-34", "face", 30],
  ["face-side", "face", 75],
  ["torso-front", "torso", 0],
  ["torso-back", "torso", 180],
  ["legs-front", "legs", 0],
  ["legs-side", "legs", 90],
  ["body-front", "body", 0],
  ["body-34", "body", 40],
  ["body-side", "body", 90],
];
const ANATOMY = [
  ["body-front", "body", 0],
  ["body-side", "body", 90],
  ["body-back", "body", 180],
  ["body-34", "body", 35],
  ["torso-front", "torso", 0],
  ["torso-side", "torso", 90],
  ["torso-back", "torso", 180],
  ["pelvis-front", "pelvis", 0],
  ["pelvis-side", "pelvis", 90],
  ["head-front", "head", 0],
  ["head-side", "head", 90],
  ["arm-front", "arm", 0],
  ["knee-side", "knee", 90],
  ["foot-side", "foot", 90],
  ["foot-top", "foot", 20],
];
const SHOTS = (anatomy ? ANATOMY : ALL).filter(([, what]) => !only || what === only);

const port = await new Promise((ok) => {
  const s = createServer().listen(0, () => {
    const p = s.address().port;
    s.close(() => ok(p));
  });
});
const server = spawn(process.execPath, [`${root}scripts/serve.mjs`], { env: { ...process.env, PORT: String(port), NO_OPEN: "1" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ok, fail) => {
  server.stdout.on("data", ok);
  server.on("exit", (c) => fail(new Error(`demo server exited (${c})`)));
});
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  page.on("pageerror", (e) => console.error(`\n${e.message}`));
  // The anatomy page opens on its Phase 3 view; the portraits are of the layers.
  const query = new URLSearchParams(Object.entries({ mode: anatomy ? "layers" : "", body, pose, layers }).filter(([, v]) => v));
  await page.goto(`http://localhost:${port}/examples/${anatomy ? "anatomy" : "portrait"}.html?${query}`);
  await page.evaluate(() => window.ready);
  await mkdir(out, { recursive: true });
  for (const [file, what, yaw] of SHOTS) {
    await page.evaluate(([w, y]) => window.shot(w, y), [what, yaw]);
    await page.screenshot({ path: `${out}/${file}.jpg`, type: "jpeg", quality: 88 });
  }
  const other = compare && existsSync(`${root}snapshots/${compare}`) ? compare : null;
  const cell = (f) => (other ? `<figure><img src="../${other}/${f}.jpg"><img src="${f}.jpg"></figure>` : `<figure><img src="${f}.jpg"></figure>`);
  await writeFile(
    `${out}/index.html`,
    `<!doctype html><meta charset="utf-8"><title>Portraits: ${label}</title><style>body{margin:0;padding:16px;background:#0A1119;color:#E8EDF5;font:14px system-ui}div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}figure{margin:0;display:grid;${other ? "grid-template-columns:1fr 1fr;" : ""}gap:2px}img{width:100%}</style><h1>${other ? `${other} (left) vs ${label}` : label}</h1><div>${SHOTS.map(([f]) => cell(f)).join("")}</div>`,
  );
  console.log(`wrote ${SHOTS.length} portraits → snapshots/${label}/index.html`);
} finally {
  await browser.close();
  server.kill();
}
