import test from "node:test";
import assert from "node:assert/strict";
import { pack, unpack } from "../dist/layered/pack.js";

test("a packed layer comes back the same, to a hundredth of a millimetre", async () => {
  // A strip of triangles whose points are listed backwards, two bones, negative places, and a hand that opens.
  const n = 40;
  const at = (v, c) => Math.sin(v * 1.7 + c) * 0.9 - (c === 2 ? 0.4 : 0);
  const l = {
    position: Float32Array.from({ length: 3 * n }, (_, i) => at((i / 3) | 0, i % 3)),
    open: Float32Array.from({ length: 3 * n }, (_, i) => at((i / 3) | 0, i % 3) + (i < 30 ? 0.02 : 0)),
    index: Uint32Array.from({ length: 3 * (n - 2) }, (_, i) => n - 1 - ((i / 3) | 0) - (i % 3)),
    skinIndex: Uint8Array.from({ length: 4 * n }, (_, i) => [3, 28, 0, 0][i % 4]),
    skinWeight: Float32Array.from({ length: 4 * n }, (_, i) => [1 - (i >> 2) / 100, (i >> 2) / 100, 0, 0][i % 4]),
    tint: Uint8Array.from({ length: n }, (_, v) => v % 24),
  };
  const head = { body: { height: 1.7 }, bind: [[1, 2, 3]] };
  const { head: h, layer: u } = await unpack(await pack(head, l));
  assert.deepEqual(h, head);
  assert.equal(u.group, null);
  assert.equal(u.index.length, l.index.length);
  l.index.forEach((v, i) => {
    const q = u.index[i];
    for (let c = 0; c < 3; c++) for (const k of ["position", "open"]) assert.ok(Math.abs(l[k][3 * v + c] - u[k][3 * q + c]) < 1e-5, `${k} ${v}`);
    for (let j = 0; j < 4; j++) {
      assert.ok(Math.abs(l.skinWeight[4 * v + j] - u.skinWeight[4 * q + j]) < 1e-4);
      assert.equal(l.skinIndex[4 * v + j], u.skinIndex[4 * q + j]);
    }
    assert.equal(l.tint[v], u.tint[q]);
  });
});
