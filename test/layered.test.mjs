import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bodyOf, EXERCISE_IDS, motionSpecFor, MOTIONS } from "../dist/index.js";
import { bodyReady, GymScene, preloadBody } from "../dist/three/index.js";
import { BODY_LAYERS, BODY_NAMES, fitted, layeredFigure, loadBody, reshape, SHAPE_FACTORS, shapeOf, STYLES } from "../dist/layered/index.js";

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

  it("fits any body a scene asks for", async () => {
    const d = await loadBody("reference", { layers: ["bones"], read });
    assert.equal(fitted(d, bodyOf()), d, "its own size is left alone");
    const figure = layeredFigure(d);
    for (const spec of [{ height: 1.55 }, { height: 1.95, legs: 1.1 }, { shoulders: 1.15, arms: 0.95 }]) {
      const body = bodyOf(spec);
      const f = fitted(d, body);
      const label = JSON.stringify(spec);
      assert.equal(f.body, body);
      for (const l of ["skin", "bones"]) assert.ok(f.layers[l].position.every(Number.isFinite), `${label} ${l}`);
      const { position: p, index } = f.layers.skin;
      let [low, high, wide, was] = [9, 0, 0, 0];
      for (const v of index) {
        low = Math.min(low, p[3 * v + 1]);
        high = Math.max(high, p[3 * v + 1]);
      }
      assert.ok(Math.abs(high - body.height) < 0.02, `${label}: top ${high} for ${body.height}`);
      assert.ok(Math.abs(low) < 0.02, `${label}: soles at ${low}`);
      // Broad shoulders make a broad chest, not just arms set further out.
      const q = d.layers.skin.position;
      f.layers.skin.tint.forEach((t, v) => {
        if (t !== 1 || Math.abs(q[3 * v + 1] - 1.3) > 0.03 || d.layers.skin.skinWeight[4 * v] < 0.9) return;
        wide = Math.max(wide, Math.abs(p[3 * v]));
        was = Math.max(was, Math.abs(q[3 * v]));
      });
      if (spec.shoulders) assert.ok(wide > was * 1.05, `chest ${was} → ${wide}`);
      const scene = new GymScene({ spec: MOTIONS["e-squat"], body, figure });
      scene.seek(scene.peakTime);
      assert.ok(quats(scene, "skin").every(Number.isFinite), label);
      scene.dispose();
    }
    figure.free();
  });

  it("knows every style", async () => {
    const d = await loadBody("male", { read });
    assert.throws(() => new GymScene({ spec: MOTIONS["e-squat"], figure: layeredFigure(d, { style: "none" }) }), /no style "none"/);
    for (const style of Object.keys(STYLES)) new GymScene({ spec: MOTIONS["e-squat"], figure: layeredFigure(d, { style }) }).dispose();
  });

  it("lights up the worked muscles through the skin and clothes", async () => {
    for (const name of BODY_NAMES) {
      const d = await loadBody(name, { read });
      const { group, tint, skinIndex, skinWeight } = d.layers.skin;
      const { MUSCLES } = await import("../dist/muscles.js");
      const shown = new Set(group);
      for (const m of MUSCLES.filter((m) => m !== "full body" && m !== "cardio")) assert.ok(shown.has(MUSCLES.indexOf(m)), `${name}: ${m} shows on the skin`);
      group.forEach((g, v) => {
        if (g === 255) return;
        assert.ok(tint[v] < 3, `${name}: hair and eyes lie over no muscle`);
        const main = [0, 1, 2, 3].reduce((a, b) => (skinWeight[4 * v + b] > skinWeight[4 * v + a] ? b : a));
        assert.ok(![2, 7, 8].includes(skinIndex[4 * v + main]), `${name}: nor do the head and hands`);
      });
    }
    const d = await loadBody("reference", { read });
    const drawn = (look, highlight) => {
      const scene = new GymScene({ spec: MOTIONS["e-squat"], highlight, figure: layeredFigure(d, look) });
      const { color, glow } = scene.root.getObjectByName("skin").geometry.attributes;
      scene.dispose();
      return { color: [...color.array], lit: glow.array.filter((x) => x > 0).length };
    };
    const plain = drawn({}, {});
    assert.equal(plain.lit, 0);
    const quads = drawn({}, { quads: 2 });
    assert.ok(quads.lit > 200);
    assert.notDeepEqual(quads.color, plain.color);
    assert.deepEqual(drawn({ worked: false }, { quads: 2 }), plain);
  });

  it("fetches the default body once, and again after a failure", async () => {
    let fails = 1;
    let asked = 0;
    const slow = (f) => (asked++, fails-- > 0 ? Promise.reject(new Error("offline")) : read(f));
    await assert.rejects(preloadBody({ read: slow }), /offline/);
    assert.equal(bodyReady(), false);
    const wait = preloadBody({ read: slow });
    assert.equal(bodyReady(), false, "returns before it is here");
    const body = await wait;
    assert.ok(bodyReady());
    assert.equal(body.name, "reference");
    assert.equal(await preloadBody(), body);
    assert.equal(asked, 2);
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
