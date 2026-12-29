import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bodyOf, EXERCISE_IDS, motionSpecFor, MOTIONS } from "../dist/index.js";
import { GymScene } from "../dist/three/index.js";
import { BODY_LAYERS, BODY_NAMES, layeredFigure, loadBody, reshape, SHAPE_FACTORS, shapeOf, STYLES } from "../dist/layered/index.js";

const read = (file) => readFile(new URL(`../assets/bodies/${file}`, import.meta.url));
const visible = (scene) => {
  const on = [];
  scene.root.traverse((o) => o.isSkinnedMesh && o.visible && on.push(o.name));
  return on.sort();
};
const quats = (scene, name) => scene.root.getObjectByName(name).skeleton.boneMatrices;
const top = (l) => l.position.reduce((m, y, i) => (i % 3 === 1 ? Math.max(m, y) : m), 0);

describe("layered body", () => {
  for (const name of BODY_NAMES)
    it(`${name}: every layer loads, sound and dressed`, async () => {
      const d = await loadBody(name, { layers: BODY_LAYERS, read });
      assert.deepEqual(Object.keys(d.layers).sort(), [...BODY_LAYERS].sort());
      for (const layer of BODY_LAYERS) {
        const l = d.layers[layer];
        const n = l.position.length / 3;
        assert.ok(l.position.every(Number.isFinite), layer);
        assert.ok(l.index.every((v) => v < n), layer);
        assert.equal(l.bind.length, 29);
        assert.ok(l.skinIndex.every((b) => b < 29), layer);
        for (let v = 0; v < n; v++) {
          const w = l.skinWeight[4 * v] + l.skinWeight[4 * v + 1] + l.skinWeight[4 * v + 2] + l.skinWeight[4 * v + 3];
          assert.ok(Math.abs(w - 1) < 1e-3, `${layer} ${v}: ${w}`);
        }
      }
      // The shirt and shorts: no bare skin or fat on the trunk but at the neck.
      for (const layer of ["skin", "fat"]) {
        const l = d.layers[layer];
        assert.ok(l.tint.includes(1) && l.tint.includes(2), `${layer} has a shirt and shorts`);
        for (const v of new Set(l.index)) {
          if (l.tint[v] !== 0) continue;
          let most = 0;
          for (let j = 1; j < 4; j++) if (l.skinWeight[4 * v + j] > l.skinWeight[4 * v + most]) most = j;
          if ([0, 15, 16].includes(l.skinIndex[4 * v + most])) assert.ok(l.position[3 * v + 1] > 0.8 * d.body.height, `${layer} bare at ${l.position[3 * v + 1]} m`);
        }
      }
    });

  it("fetches the skin first and each other layer once, when asked", async () => {
    const asked = [];
    const d = await loadBody("male", { read: (f) => (asked.push(f), read(f)) });
    assert.deepEqual(asked, ["male.skin.bin"]);
    await Promise.all([d.load(["bones"]), d.load(["bones", "skin"])]);
    await d.load(["bones"]);
    assert.deepEqual(asked, ["male.skin.bin", "male.bones.bin"]);
  });

  it("can ask again for a layer that failed", async () => {
    let broken = true;
    const d = await loadBody("male", { read: (f) => (broken && f.includes("bones") ? Promise.reject(new Error("offline")) : read(f)) });
    await assert.rejects(d.load(["bones"]), /offline/);
    broken = false;
    await d.load(["bones"]);
    assert.ok(d.layers.bones);
    await assert.rejects(loadBody("male", { read: () => Promise.reject(new Error("offline")) }), /offline/);
    await assert.rejects(loadBody("nobody", { read }), /no body "nobody"/);
  });

  it("performs every exercise", async () => {
    const figure = layeredFigure(await loadBody("reference", { read }));
    for (const id of EXERCISE_IDS) {
      const scene = new GymScene({ spec: MOTIONS[id], figure });
      for (let k = 0; k < 4; k++) {
        scene.seek((scene.peakTime * 2 * k) / 4 || k);
        assert.ok(quats(scene, "skin").every(Number.isFinite), id);
      }
      scene.dispose();
    }
    figure.free();
  });

  it("draws the layers the look names, as it changes", async () => {
    const d = await loadBody("female", { read });
    const look = {};
    const scene = new GymScene({ spec: MOTIONS["e-legpress"], figure: layeredFigure(d, look) });
    assert.equal(scene.body, d.body, "the scene takes the figure's body");
    assert.deepEqual(visible(scene), ["skin"]);
    Object.assign(look, { bones: true, muscles: true, skin: false });
    scene.seek(0.1);
    assert.deepEqual(visible(scene), [], "not fetched yet");
    await d.load(["bones", "muscles"]);
    scene.seek(0.2);
    assert.deepEqual(visible(scene), ["bones", "muscles"]);
    scene.dispose();
  });

  it("refuses another body, and an unknown style", async () => {
    const d = await loadBody("male", { read });
    assert.throws(() => new GymScene({ spec: MOTIONS["e-squat"], body: bodyOf({ height: 1.6 }), figure: layeredFigure(d) }), /not this one/);
    assert.throws(() => new GymScene({ spec: MOTIONS["e-squat"], figure: layeredFigure(d, { style: "none" }) }), /no style "none"/);
    for (const style of Object.keys(STYLES)) new GymScene({ spec: MOTIONS["e-squat"], figure: layeredFigure(d, { style }) }).dispose();
  });

  it("reshapes every layer alike, those fetched later too", async () => {
    const d = await loadBody("male", { read });
    assert.equal(reshape(d, {}), d);
    assert.equal(reshape(d, shapeOf(d)), d);
    const tall = reshape(d, { height: 1.95 });
    assert.ok(Math.abs(tall.body.height - 1.95) < 1e-6);
    assert.equal(tall.layers.bones, undefined);
    await tall.load(["bones"]);
    const k = 1.95 / d.body.height;
    for (const l of ["skin", "bones"]) assert.ok(Math.abs(top(tall.layers[l]) - k * top(d.layers[l])) < 0.004, l);
    assert.ok(Math.abs(reshape(d, { height: 9 }).body.height - SHAPE_FACTORS.height.max) < 1e-6, "kept in range");
  });

  it("each library spec says which movement it is, and so does one looked up", () => {
    for (const id of EXERCISE_IDS) assert.equal(MOTIONS[id].id, id);
    assert.equal(motionSpecFor({ id: "mine", name: "My plank" }).id, "e-plank");
    assert.equal(motionSpecFor({ id: "e-pushup", name: "Push-up" }).id, "e-pushup");
  });
});
