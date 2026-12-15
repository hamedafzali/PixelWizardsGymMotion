// End-to-end build time of the procedural body, as a user waits for it: wall clock and CPU, each run in a fresh process
// (bodyMesh() caches its result). Not part of the test suite, whose parallel load makes wall-clock numbers meaningless;
// the suite's budget is CPU time. Usage: npx tsc -p . && node scripts/bench-body.mjs [runs]
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

if (process.argv[2] === "--once") {
  const { bodyMesh } = await import("../dist/three/figure.js");
  const c0 = process.cpuUsage(), t0 = performance.now();
  bodyMesh();
  const t = performance.now() - t0, c = process.cpuUsage(c0);
  console.log(JSON.stringify({ wall: t, cpu: (c.user + c.system) / 1000 }));
} else {
  const runs = Number(process.argv[2] ?? 5), me = fileURLToPath(import.meta.url);
  const rs = [];
  for (let i = 0; i < runs; i++) rs.push(JSON.parse(execFileSync(process.execPath, [me, "--once"], { encoding: "utf8" })));
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const w = rs.map((r) => r.wall), c = rs.map((r) => r.cpu);
  console.log(`bodyMesh() over ${runs} fresh processes: wall median ${med(w).toFixed(0)} ms (${Math.min(...w).toFixed(0)}–${Math.max(...w).toFixed(0)}), CPU median ${med(c).toFixed(0)} ms (${Math.min(...c).toFixed(0)}–${Math.max(...c).toFixed(0)})`);
}
