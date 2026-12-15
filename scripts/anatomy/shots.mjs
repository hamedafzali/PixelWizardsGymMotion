// Renders a phase's gate sheets from examples/anatomy.html into
// docs/anatomy/gates/<phase>/ (DESIGN.md §11.6): one JPEG per sheet, its
// panels in a grid, each labelled. Panels that share a page query share a page
// load; the meshes come back from the browser's store after the first build.
//
//   npm run build && node scripts/anatomy/shots.mjs --phase phase2
//   node scripts/anatomy/shots.mjs --phase phase2 --only 05-sections
//   node scripts/anatomy/shots.mjs --phase phase2 --soft      # software GL (SwiftShader), for machines without a GPU
//   node scripts/anatomy/shots.mjs --phase phase3             # the Phase 3 dev demo (experimental), into phase3/demo/
//
// Needs Playwright's Chromium (PLAYWRIGHT=<path to playwright/index.mjs> if it isn't installed here).

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:net";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const phase = flag("--phase") ?? "phase2";
const only = flag("--only");
const soft = args.includes("--soft");
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");

// A panel: [label, page query, region, yaw, settings]. Region is one of anatomy.html's (window.shot);
// "cut" faces a section (mode 10); in template mode it is "x,y,z,radius" round a point. Settings are
// panel controls set before the shot, by element id. A sheet with `labels` names the template's
// landmark vertices in view, coloured by the landmark review's status (landmark-review.json).
// Phase 3: the settings `select` ([muscle id or id/belly, side]) and `station` go to window.phase3; a sheet
// with `ui` shoots the whole demo page (panels shown, 1500 x 950) two to a row.
const ALL_LAYERS = "layers=skeleton,muscles,skin";
const HEAD = "0,1.56,0.02,0.15";
const section = (axis, at) => ({ sectionAxis: axis, sectionAt: at });
const PINS = "mode=template&overlay=none";
const BARE = { templateLoops: false };
const close = (label, region, yaw) => [label, PINS, region, yaw, BARE];
const UPPER_BACK = "0,1.33,-0.04,0.3"; // neck to the lower trapezius's apex
const SHEETS = {
  phase2: {
    "01-template-masks": {
      title: "Template (hm08) with its map: landmark vertices, girth loops, region masks",
      panels: [
        ["front", "mode=template&overlay=masks", "body", 0],
        ["left", "mode=template&overlay=masks", "body", 90],
        ["back", "mode=template&overlay=masks", "body", 180],
        ["head, front", "mode=template&overlay=masks", HEAD, 0],
        ["head, left", "mode=template&overlay=masks", HEAD, 90],
        ["3/4", "mode=template&overlay=masks", "body", 35],
      ],
    },
    "02-template-contacts": {
      title: "Template contact pairs (skin that touches skin in motion)",
      panels: [
        ["front", "mode=template&overlay=contacts", "body", 0],
        ["left", "mode=template&overlay=contacts", "body", 90],
        ["back", "mode=template&overlay=contacts", "body", 180],
      ],
    },
    "03-attachments": {
      title: "Mode 6: muscle attachments from the records (origins and insertions on the reference skeleton)",
      panels: [
        ["front", "mode=attachments", "body", 0],
        ["back", "mode=attachments", "body", 180],
        ["left", "mode=attachments", "body", 90],
        ["torso, front", "mode=attachments", "torso", 0],
        ["torso, back", "mode=attachments", "torso", 180],
        ["pelvis, left", "mode=attachments", "pelvis", 90],
      ],
    },
    "04-landmarks": {
      title: "Mode 9: skeleton with landmarks and their soft-tissue depths",
      panels: [
        ["front", "mode=landmarks", "body", 0],
        ["left", "mode=landmarks", "body", 90],
        ["back", "mode=landmarks", "body", 180],
        ["head, left", "mode=landmarks", "head", 90],
        ["pelvis, front", "mode=landmarks", "pelvis", 0],
        ["knee, left", "mode=landmarks", "knee", 90],
      ],
    },
    "05-sections": {
      title: "Mode 10: sections through every layer (skin tan, muscle red, bone ivory)",
      panels: [
        ["transverse, mid-thigh (y 0.68 m)", `mode=section&${ALL_LAYERS}`, "cut", 0, section("transverse", 0.38)],
        ["transverse, chest and upper arms (y 1.30 m)", `mode=section&${ALL_LAYERS}`, "cut", 0, section("transverse", 0.735)],
        ["transverse, waist (y 1.07 m)", `mode=section&${ALL_LAYERS}`, "cut", 0, section("transverse", 0.6)],
        ["coronal, through the hips", `mode=section&${ALL_LAYERS}`, "cut", 0, section("coronal", 0.5)],
        ["sagittal, midline", `mode=section&${ALL_LAYERS}`, "cut", 0, section("sagittal", 0.5)],
        ["sagittal, left leg", `mode=section&${ALL_LAYERS}`, "cut", 0, section("sagittal", 0.65)],
      ],
    },
    "06-landmarks-head-trunk": {
      title: "Template landmark vertices, head and trunk (white: no flag; amber: check; magenta: over 12 mm off its line)",
      labels: true,
      panels: [
        close("face, front", "0,1.52,0.06,0.1", 0),
        close("face, left", "0,1.52,0.06,0.1", 90),
        close("shoulder, left", "0.2,1.33,0,0.1", 60),
        close("shoulders and chest, front", "0,1.25,0.05,0.2", 0),
        close("neck and back, behind", "0,1.3,-0.03,0.2", 180),
        close("trunk, left", "0,1.15,0,0.3", 90),
        close("pelvis, front", "0,0.92,0.05,0.16", 0),
        close("pelvis, left", "0.1,0.92,0,0.16", 90),
        close("pelvis and lower back, behind", "0,0.96,-0.05,0.16", 180),
      ],
    },
    "07-landmarks-limbs": {
      title: "Template landmark vertices, left limbs (the right mirror them; white: no flag; amber: check; magenta: over 12 mm off its line)",
      labels: true,
      panels: [
        close("elbow, front", "0.32,1.18,0,0.07", 0),
        close("elbow, outside", "0.32,1.18,0,0.07", 90),
        close("elbow, behind", "0.32,1.18,0,0.07", 180),
        close("wrist and hand, front", "0.45,1.02,0.2,0.09", 0),
        close("wrist and hand, outside", "0.45,1.02,0.2,0.09", 90),
        close("hand, palm side (front right)", "0.45,1.0,0.2,0.09", -55),
        close("knee, inside (front right)", "0.16,0.44,0.03,0.09", -35),
        close("knee, front", "0.16,0.44,0.03,0.09", 0),
        close("knee, outside", "0.16,0.44,0.03,0.09", 90),
        close("knee, behind", "0.16,0.44,0.03,0.09", 180),
        close("ankle and foot, front", "0.22,0.06,0.03,0.11", 0),
        close("ankle and foot, outside", "0.22,0.06,0.03,0.11", 90),
        close("ankle, behind", "0.22,0.06,0.03,0.11", 180),
      ],
    },
  },
  // The Phase 3 dev demo (examples/anatomy.html, its default view): experimental, not approved.
  phase3: {
    "demo/01-page": {
      title: "Phase 3 dev demo as it opens (sheet builder candidate; red: sheet builder, grey-blue: baseline builder, incomplete)",
      ui: true,
      panels: [
        ["opens on: all muscles, back", "", "body", 180],
        ["trapezius selected, its parts", "view=muscle&paint=parts", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["validation failures (trapezius selected)", "view=failures&paint=status", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["cross-sections, trapezius, station 10", "view=sections", UPPER_BACK, 180, { select: ["trapezius", 0], station: 10 }],
      ],
    },
    "demo/02-sheets": {
      title: "The five sheet muscles as the sheet builder makes them (final stage, parts coloured; reference body)",
      panels: [
        ["trapezius, back", "view=muscle&paint=parts", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["trapezius, left", "view=muscle&paint=parts", UPPER_BACK, 90, { select: ["trapezius", 0] }],
        ["latissimus dorsi, back", "view=muscle&paint=parts", "torso", 180, { select: ["latissimus-dorsi", 0] }],
        ["pectoralis major, front", "view=muscle&paint=parts", "torso", 0, { select: ["pectoralis-major", 0] }],
        ["serratus anterior (superior), left", "view=muscle&paint=parts", "torso", 90, { select: ["serratus-anterior/superior", 0] }],
        ["gluteus maximus, back", "view=muscle&paint=parts", "pelvis", 180, { select: ["gluteus-maximus", 0] }],
      ],
    },
    "demo/03-trapezius-raw-final": {
      title: "Trapezius: raw (as built) and final (packed, laid, collided), red: fails a check; its fibres",
      panels: [
        ["raw, back", "view=muscle&paint=status&stage=raw", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["final, back", "view=muscle&paint=status", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["final, fibres", "view=fibres", UPPER_BACK, 180, { select: ["trapezius", 0] }],
      ],
    },
    "demo/06-trapezius-candidates": {
      title: "Trapezius, eleventh pass: one-chart baseline (top) and per-part candidate (bottom: ascending fibres converging on the tubercle, joins blended); parts, fibres, failures (red: fails a check)",
      panels: [
        ["one chart: parts", "view=muscle&paint=parts", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["one chart: fibres", "view=fibres", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["one chart: failures", "view=failures&paint=status", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["per part: parts", "trap=parts&view=muscle&paint=parts", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["per part: fibres", "trap=parts&view=fibres", UPPER_BACK, 180, { select: ["trapezius", 0] }],
        ["per part: failures", "trap=parts&view=failures&paint=status", UPPER_BACK, 180, { select: ["trapezius", 0] }],
      ],
    },
    "demo/07-latissimus-insertion": {
      title: "Latissimus dorsi, twelfth pass: baseline (top: six insertion end nodes pushed through the humerus) and the nearest-surface candidate (bottom, ?lat=nearest); red: fails a check",
      panels: [
        ["baseline: status, front", "view=muscle&paint=status", "torso", 30, { select: ["latissimus-dorsi", 0] }],
        ["baseline: fibres, back", "view=fibres", "torso", 150, { select: ["latissimus-dorsi", 0] }],
        ["baseline: failures", "view=failures&paint=status", "torso", 30, { select: ["latissimus-dorsi", 0] }],
        ["nearest: status, front", "lat=nearest&view=muscle&paint=status", "torso", 30, { select: ["latissimus-dorsi", 0] }],
        ["nearest: fibres, back", "lat=nearest&view=fibres", "torso", 150, { select: ["latissimus-dorsi", 0] }],
        ["nearest: failures", "lat=nearest&view=failures&paint=status", "torso", 30, { select: ["latissimus-dorsi", 0] }],
      ],
    },
    "demo/04-bodies": {
      title: "All muscles on the four bodies (back; red: sheet builder, grey-blue: baseline builder, incomplete)",
      panels: [
        ["reference (bodyOf)", "", "body", 180],
        ["male (fitted)", "fit=male", "body", 180],
        ["female (fitted)", "fit=female", "body", 180],
        ["varied (fitted)", "fit=varied", "body", 180],
        ["reference, front", "", "body", 0],
        ["varied, front", "fit=varied", "body", 0],
      ],
    },
    "demo/05-views": {
      title: "The other views: skeleton, attachments, fibres, all-muscle failures (reference body)",
      panels: [
        ["skeleton", "view=skeleton", "body", 0],
        ["attachments", "view=attachments", "torso", 180],
        ["fibres, all", "view=fibres", "torso", 180],
        ["failures, front", "view=failures&paint=status", "body", 0],
        ["raw stage, back", "stage=raw", "body", 180],
        ["architecture colours", "paint=architecture", "body", 180],
      ],
    },
  },
};
// The landmark review's status per landmark, for labels.
const REVIEW = new URL(`../../docs/anatomy/gates/${phase}/landmark-review.json`, import.meta.url);
const status = existsSync(REVIEW) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(REVIEW, "utf8")).landmarks).map(([n, l]) => [n, l.status])) : {};
const STATUS_COLOUR = { magenta: "#ff4af0", check: "#ffb547", "no flag": "#E8EDF5" };
/** Labels for a panel's visible pins, nudged apart, each with a leader to its pin; an SVG over a 600 px panel. */
function labelSvg(pins) {
  const placed = [], parts = [];
  for (const p of pins.filter((q) => !q.hidden).sort((a, b) => a.y - b.y)) {
    const text = p.name.replace(/Skin(?=[LR]?$)/, "").replace(/([LR])$/, " $1");
    const w = text.length * 6.6 + 8, h = 15;
    let x = p.x + 9, y = p.y - h / 2;
    if (x + w > 598) x = p.x - 9 - w;
    while (placed.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y)) y += 4;
    placed.push({ x, y, w, h });
    const c = STATUS_COLOUR[status[p.name]] ?? "#E8EDF5";
    if (Math.abs(y + h / 2 - p.y) > 3) parts.push(`<line x1="${p.x}" y1="${p.y}" x2="${x < p.x ? x + w : x}" y2="${y + h / 2}" stroke="${c}" stroke-width="1"/>`);
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#0A1119" fill-opacity="0.8"/><text x="${x + 4}" y="${y + 11.5}" fill="${c}" font-size="11.5" font-family="system-ui,sans-serif">${text}</text>`);
  }
  return `<svg viewBox="0 0 600 600" style="position:absolute;inset:0;width:100%;height:100%">${parts.join("")}</svg>`;
}
const sheets = Object.entries(SHEETS[phase] ?? {}).filter(([name]) => !only || name === only);
if (!sheets.length) throw new Error(`no sheets for ${phase}${only ? ` named ${only}` : ""}`);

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
const browser = await chromium.launch({ args: soft ? ["--use-gl=angle", "--use-angle=swiftshader"] : ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const out = `${root}docs/anatomy/gates/${phase}`;
try {
  await mkdir(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  page.on("pageerror", (e) => console.error(`\n${e.message}`));
  page.on("console", (m) => m.type() === "error" && console.error(`\n${m.text()}`));
  for (const [name, { title, panels, labels, ui }] of sheets) {
    await page.setViewportSize(ui ? { width: 1500, height: 950 } : { width: 600, height: 600 });
    const shots = [];
    let loaded = null;
    for (const [label, query, region, yaw, settings = {}] of panels) {
      if (query !== loaded) {
        // The page opens on the Phase 3 view; before Phase 3, a panel without a mode reviews the layers.
        const mode = phase === "phase3" || /(^|&)mode=/.test(query) ? "" : "mode=layers&";
        await page.goto(`http://localhost:${port}/examples/anatomy.html?marks=0&${mode}${query}`, { timeout: 0 });
        await page.evaluate(() => window.ready);
        loaded = query;
      }
      await page.evaluate((s) => {
        document.getElementById("guides").checked = false;
        // In order: the axis's handler resets the position, so the position comes after it.
        for (const [id, v] of Object.entries(s)) {
          if (id === "select") {
            window.phase3.select(v[0], v[1] ?? 0);
            continue;
          }
          if (id === "station") {
            window.phase3.station(v);
            continue;
          }
          const el = document.getElementById(id);
          if (el.type === "checkbox") el.checked = v;
          else el.value = v;
          (el.onchange ?? el.oninput)?.();
        }
      }, settings);
      await page.evaluate(([r, y]) => window.shot(r, y), [region, yaw]);
      if (ui) await page.evaluate(() => document.body.classList.remove("shooting"));
      const overlay = labels ? labelSvg(await page.evaluate(() => window.pins())) : "";
      shots.push([label, (await page.screenshot({ type: "png" })).toString("base64"), overlay]);
      process.stdout.write(".");
    }
    // The sheet: the panels in rows of three, each with its label.
    const sheet = await browser.newPage({ viewport: { width: ui ? 2400 : 1800, height: 600 } });
    await sheet.setContent(
      `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:14px;background:#0A1119;color:#E8EDF5;font:15px system-ui,sans-serif}h1{font-size:17px;margin:0 0 10px}div{display:grid;grid-template-columns:repeat(${ui ? 2 : 3},1fr);gap:8px}figure{margin:0;position:relative}img{width:100%;display:block;border-radius:6px}figcaption{position:absolute;left:8px;bottom:6px;padding:2px 8px;border-radius:6px;background:#0A1119cc}</style>` +
        `<h1>${phase} · ${name}: ${title}</h1><div>${shots.map(([l, b, o]) => `<figure><img src="data:image/png;base64,${b}">${o}<figcaption>${l}</figcaption></figure>`).join("")}</div>`,
    );
    await mkdir(dirname(`${out}/${name}`), { recursive: true });
    await sheet.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 86, fullPage: true });
    await sheet.close();
    console.log(` ${name}.jpg`);
  }
} finally {
  await browser.close();
  server.kill();
}
