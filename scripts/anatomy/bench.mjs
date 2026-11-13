// Runs examples/bench.html headless and writes its results to
// docs/anatomy/bench/<label>.json (DESIGN.md §10.1). The page compares against
// docs/anatomy/bench/baseline.json when there is one; a row more than 20%
// worse is listed, and this exits 1.
//
//   npm run build && node scripts/anatomy/bench.mjs --label dev-mac
//   node scripts/anatomy/bench.mjs --label quick --query "quick=1&n=30"
//   node scripts/anatomy/bench.mjs --label dev-soft --soft     # software GL (SwiftShader)
//
// This is for development runs. The gate's numbers come from the three device
// classes of §10.3, running examples/bench.html in their own browsers.

import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const label = flag("--label") ?? "run";
const query = flag("--query") ?? "";
const soft = args.includes("--soft");
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");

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
const browser = await chromium.launch({
  args: [...(soft ? ["--use-gl=angle", "--use-angle=swiftshader"] : ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]), "--enable-precise-memory-info"],
});
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 1400 } });
  page.on("pageerror", (e) => console.error(`\n${e.message}`));
  await page.goto(`http://localhost:${port}/examples/bench.html?auto=1&${query}`);
  const r = await page.evaluate(() => window.done, null, { timeout: 0 });
  r.label = label;
  r.gl = soft ? "swiftshader" : "metal";
  await mkdir(`${root}docs/anatomy/bench`, { recursive: true });
  await writeFile(`${root}docs/anatomy/bench/${label}.json`, `${JSON.stringify(r, null, 1)}\n`);
  const all = r.views.all?.["e-curl"];
  console.log(`build ${Math.round(r.build.cold.ms)} ms cold, ${Math.round(r.build.cached.ms)} ms cached`);
  if (all) console.log(`all layers, curl: ${all.calls} draw calls, ${Math.round(all.triangles).toLocaleString()} triangles, CPU ${Object.values(all.cpu).reduce((a, b) => a + b, 0).toFixed(2)} ms, GPU ${all.gpu?.toFixed(2) ?? "–"} ms, ${all.fps.toFixed(0)} fps`);
  if (r.regressions?.length) {
    failed = true;
    console.log(`more than 20% worse than the baseline:\n  ${r.regressions.join("\n  ")}`);
  }
  console.log(`wrote docs/anatomy/bench/${label}.json`);
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
