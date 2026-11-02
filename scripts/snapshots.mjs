// Renders three stills of every exercise (start, half-way, working end) into
// snapshots/<label>/, with a contact sheet to page through. Pass --compare to
// put another label's stills beside each one, to see what a change did.
//
//   npm run snapshots -- --label before
//   npm run snapshots -- --label after --compare before
//   npm run snapshots -- --label after e-squat e-legpress   # just these
//   npm run snapshots -- --label short --body height=1.55   # another body (bodyOf)
//
// Drives Chromium with Playwright; set PLAYWRIGHT to a playwright module path
// if it isn't installed here. Use a GPU: software WebGL is far slower.
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const label = flag("--label") ?? "latest";
const compare = flag("--compare");
const body = flag("--body");
const want = args;
const out = `${root}snapshots/${label}`;
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");

// Any free port, so a demo server already running doesn't get in the way.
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
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on("pageerror", (e) => console.error(`\n${e.message}`));
  await page.goto(`http://localhost:${port}/examples/snap.html`);
  const all = await page.evaluate(() => window.ids);
  const ids = want.length ? all.filter((id) => want.includes(id)) : all;
  await mkdir(out, { recursive: true });
  for (const [n, id] of ids.entries()) {
    await page.goto(`http://localhost:${port}/examples/snap.html?id=${id}${body ? `&body=${encodeURIComponent(body)}` : ""}`);
    const times = await page.evaluate(() => window.ready);
    for (const [k, t] of times.entries()) {
      await page.evaluate((t) => window.snap(t), t);
      await page.screenshot({ path: `${out}/${id}-${k}.jpg`, type: "jpeg", quality: 80 });
    }
    process.stdout.write(`\r${n + 1}/${ids.length} ${id}              `);
  }
  await writeFile(`${out}/index.html`, sheet(ids));
  console.log(`\nwrote ${ids.length * 3} stills → snapshots/${label}/index.html`);
} finally {
  await browser.close();
  server.kill();
}

/** A page of every exercise's stills, each beside the compared label's when given. */
function sheet(ids) {
  const other = compare && existsSync(`${root}snapshots/${compare}`) ? compare : null;
  const row = (id) => {
    const cells = [0, 1, 2]
      .map((k) => (other ? `<figure><img src="../${other}/${id}-${k}.jpg"><img src="${id}-${k}.jpg"></figure>` : `<figure><img src="${id}-${k}.jpg"></figure>`))
      .join("");
    return `<section id="${id}"><h2>${id}</h2><div>${cells}</div></section>`;
  };
  return `<!doctype html><meta charset="utf-8"><title>Snapshots: ${label}</title>
<style>
body{margin:0;padding:16px;background:#0A1119;color:#E8EDF5;font:14px system-ui,sans-serif}
h1{font-size:18px}h2{font-size:14px;margin:18px 0 6px;color:#8A97AB}
section>div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
figure{margin:0;display:grid;gap:2px}${other ? "figure{grid-template-columns:1fr 1fr}" : ""}
img{width:100%;display:block;border-radius:6px}
</style>
<h1>${other ? `${other} (left) vs ${label} (right)` : label}: start · half-way · working end</h1>
${ids.map(row).join("\n")}`;
}
