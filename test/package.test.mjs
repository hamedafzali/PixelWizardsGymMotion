import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The published package (F23): packs the real release archive, as `npm publish` would
// (scripts skipped, so this doesn't rebuild), and lists what is inside the tarball.
// The template and its map are what the anatomy is built on, and NOTICE.md carries the
// attribution its sources ask for; a release without them is incomplete.

const root = fileURLToPath(new URL("..", import.meta.url));
let dir, files;

before(() => {
  dir = mkdtempSync(join(tmpdir(), "gym-motion-pack-"));
  const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", dir], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  files = new Set(execFileSync("tar", ["-tzf", join(dir, filename)], { encoding: "utf8" }).split("\n").filter(Boolean).map((f) => f.replace(/^package\//, "")));
});
after(() => dir && rmSync(dir, { recursive: true, force: true }));

describe("release archive", () => {
  it("packs the library and its licence", () => {
    for (const f of ["package.json", "LICENSE", "README.md", "dist/index.js", "dist/index.d.ts"]) assert.ok(files.has(f), `${f} missing from the archive`);
  });

  it("contains the layered body and every file it fetches", () => {
    for (const f of ["dist/layered/index.js", "dist/layered/index.d.ts"]) assert.ok(files.has(f), `${f} missing from the archive`);
    for (const body of ["reference", "male", "female"])
      for (const layer of ["bones", "muscles", "fat", "skin"]) assert.ok(files.has(`assets/bodies/${body}.${layer}.bin`), `${body}.${layer}.bin missing from the archive`);
  });

  it("contains the anatomy's assets and notices (F23)", () => {
    for (const f of ["assets/anatomy/hm08-body.bin", "assets/anatomy/hm08-map.json", "NOTICE.md"]) assert.ok(files.has(f), `${f} missing from the archive`);
  });
});
