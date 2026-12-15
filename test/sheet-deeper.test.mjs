// Phase 3 (experimental, eighth-pass decision 4): each sheet muscle's deeper neighbours, listed with reasons; the
// sheet builder's order puts them first, with cycles caught, and the baseline's order is untouched. Running the
// whole pipeline on the four bodies (each sheet laid over exactly its listed neighbours, the same twice over) is
// the gate tool's (scripts/anatomy/phase3/report.mjs), as it takes minutes per body.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildOrder, DEEPER, deeperCycle, MUSCLE_LIST, SHEET_IDS, sheetOrder } from "../dist/anatomy/index.js";

const ids = new Set(MUSCLE_LIST.map((r) => r.id));

describe("sheet builder: deeper neighbours (eighth-pass decision 4)", () => {
  it("lists every sheet muscle, each neighbour a built record with its reason", () => {
    assert.deepEqual(Object.keys(DEEPER).sort(), [...SHEET_IDS].sort());
    for (const [id, d] of Object.entries(DEEPER)) {
      assert.equal(d.source, "authored", id);
      for (const n of d.deeper) {
        assert.ok(ids.has(n.id), `${id}: ${n.id} is not a record`);
        assert.notEqual(n.id, id);
        assert.ok(n.why.length > 10, `${id} → ${n.id}: no reason`);
      }
      assert.equal(new Set(d.deeper.map((n) => n.id)).size, d.deeper.length, `${id}: a neighbour twice`);
      // A sheet with no modelled neighbour says what it lies on instead.
      if (!d.deeper.length) assert.ok(d.unmodelled.length, id);
    }
  });

  it("has no cycle", () => assert.equal(deeperCycle(), null));

  it("finds a cycle and refuses to order one", () => {
    const deps = {
      a: { deeper: [{ id: "b", why: "test" }], unmodelled: [], source: "authored" },
      b: { deeper: [{ id: "c", why: "test" }], unmodelled: [], source: "authored" },
      c: { deeper: [{ id: "a", why: "test" }], unmodelled: [], source: "authored" },
    };
    assert.deepEqual(deeperCycle(deps), ["a", "b", "c", "a"]);
    assert.throws(() => sheetOrder([{ id: "a" }, { id: "b" }, { id: "c" }], deps), /cycle: a → b → c → a/);
  });

  it("refuses a neighbour no record has", () => {
    const deps = { a: { deeper: [{ id: "nowhere", why: "test" }], unmodelled: [], source: "authored" } };
    assert.throws(() => sheetOrder([{ id: "a" }], deps), /nowhere is not built/);
  });

  it("puts every neighbour before its sheet, keeps every record once, and is deterministic", () => {
    const base = buildOrder(), order = sheetOrder(base), at = new Map(order.map((r, i) => [r.id, i]));
    assert.deepEqual([...at.keys()].sort(), base.map((r) => r.id).sort());
    for (const [id, d] of Object.entries(DEEPER)) for (const n of d.deeper) assert.ok(at.get(n.id) < at.get(id), `${n.id} after ${id}`);
    assert.deepEqual(sheetOrder(base).map((r) => r.id), order.map((r) => r.id));
    assert.deepEqual(sheetOrder([...base]).map((r) => r.id), order.map((r) => r.id));
  });

  it("changes buildOrder only where a sheet came before a neighbour", () => {
    const base = buildOrder(), order = sheetOrder(base).map((r) => r.id);
    // Removing the sheets that had to move leaves the rest in buildOrder's order.
    const moved = new Set(["pectoralis-major", "gluteus-maximus"]);
    assert.deepEqual(order.filter((id) => !moved.has(id)), base.map((r) => r.id).filter((id) => !moved.has(id)));
    // With no neighbours listed it is buildOrder itself.
    assert.deepEqual(sheetOrder(base, {}).map((r) => r.id), base.map((r) => r.id));
  });
});
