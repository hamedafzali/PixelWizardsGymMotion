import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { fasciaOf, layerOf, meshReport, musclesOf, Solid } from "../dist/anatomy/index.js";
import { meshField } from "../dist/sdf.js";

// The fascia surface (DESIGN.md §4.4): one closed wrap over the muscles and bones. Checked on the reference body's
// right side (half the muscles, to keep the test short): the mesh is closed, one piece, and nothing under it is outside by more than 0.5 mm.

const MM = 0.001;
describe("fascia surface", () => {
  const body = bodyOf({}), sk = solve(bindPose(body), body), bones = layerOf("skeleton", sk).prims;
  const muscles = musclesOf(sk, bones, { sides: [0] });
  const f = fasciaOf(sk, { bones, muscles });

  it("is a closed, manifold, single piece", () => {
    const r = meshReport(f.index);
    assert.equal(r.open, 0, "every edge is shared by two triangles");
    assert.equal(r.nonManifold, 0, "no edge is shared by more than two");
    assert.equal(r.components, 1);
    assert.ok(f.position.length / 3 < 150000, "fewer vertices than the whole-body limit");
  });

  it("keeps every muscle vertex and bone point inside, by the distance and by the mesh", () => {
    let worst = -Infinity;
    for (const m of muscles) for (let i = 0; i < m.position.length; i += 3) worst = Math.max(worst, f.sample([m.position[i], m.position[i + 1], m.position[i + 2]]));
    assert.ok(worst <= 0.5 * MM, `muscle vertex ${(worst / MM).toFixed(3)} mm out`);
    const b = meshField(bones, 0.004);
    let bw = -Infinity;
    for (let i = 0; i < b.position.length; i += 3) bw = Math.max(bw, f.sample([b.position[i], b.position[i + 1], b.position[i + 2]]));
    assert.ok(bw <= 0.5 * MM, `bone point ${(bw / MM).toFixed(3)} mm out`);
    // Independently of the distance field: a sample of those points against the triangles themselves.
    const solid = new Solid(f.position, f.index);
    let out = 0, n = 0;
    const test = (x, y, z) => { n++; if (!solid.inside(x, y, z)) out = Math.max(out, solid.surface(x, y, z)); };
    for (const m of muscles) for (let i = 0; i < m.position.length; i += 3 * 40) test(m.position[i], m.position[i + 1], m.position[i + 2]);
    for (let i = 0; i < b.position.length; i += 3 * 150) test(b.position[i], b.position[i + 1], b.position[i + 2]);
    assert.ok(n > 1000 && out <= 0.5 * MM, `${n} points, worst ${(out / MM).toFixed(3)} mm outside the mesh`);
  });

  it("is a signed distance: negative in the thigh, positive far from the body", () => {
    for (const m of muscles.slice(0, 20)) {
      let c = [0, 0, 0];
      for (let i = 0; i < m.position.length; i += 3) for (let k = 0; k < 3; k++) c[k] += m.position[i + k] / (m.position.length / 3);
      assert.ok(f.sample(c) < 0, `${m.id} centre is inside the wrap`);
    }
    assert.ok(f.sample([2, 1, 0]) > 1);
  });
});
