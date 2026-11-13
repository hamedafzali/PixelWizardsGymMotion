import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose, boneFrames } from "../dist/frames.js";
import { bodyOf, landmarksOf, layerOf, MOTIONS, resolveMotion, sample, SKELETAL_LANDMARKS, solve } from "../dist/index.js";
import { field } from "../dist/sdf.js";
import { depthOf, LANDMARKS, landmarkPositions, namesOf } from "../dist/anatomy/reference/landmarks.js";
import { REGIONS } from "../dist/anatomy/reference/schema.js";
import { citeProblems } from "../dist/anatomy/reference/sources.js";

// The landmark system (DESIGN.md §5): definitions, where they sit on the
// skeleton, their soft-tissue depths and the landmarks built from them.

const body = bodyOf({});
const sk = solve(bindPose(body), body);
const at = landmarkPositions(sk, body);
const bone = layerOf("skeleton", sk);
const all = bone.prims.map((_, i) => i);
const onBone = (p) => field(bone.prims, all, p[0], p[1], p[2]);
const defs = Object.values(LANDMARKS);
const mm = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1000;

describe("landmark definitions", () => {
  it("cover the body: about 90 or more, of all three types, in every region they belong to", () => {
    assert.ok(defs.length >= 90, `${defs.length} landmarks`);
    const types = new Set(defs.map((l) => l.type));
    assert.deepEqual([...types].sort(), ["bony", "constructed", "surface"]);
    for (const l of defs) {
      assert.equal(l.kind, "landmark");
      assert.ok(REGIONS.includes(l.region), `${l.id} region ${l.region}`);
      assert.ok(l.definition.length > 10 && l.tolerance > 0 && l.tolerance <= 0.025, l.id);
    }
    for (const r of ["head", "shoulder", "chest", "back", "arm", "forearm", "hand", "pelvis", "hip", "thigh", "knee", "leg", "foot"]) assert.ok(defs.some((l) => l.region === r), r);
  });

  it("every definition, position and depth is cited by the registry's rules", () => {
    const problems = [];
    for (const l of defs) {
      problems.push(...citeProblems(l.cite, `${l.id} definition`));
      if (l.type === "bony") problems.push(...citeProblems(l.at, `${l.id} position`));
      if (l.type === "surface" && !l.template) problems.push(...citeProblems(l.depth.base.cite, `${l.id} depth`));
    }
    assert.deepEqual(problems, []);
  });

  it("keeps the skeleton's own landmarks as the single source of their positions", () => {
    const old = landmarksOf(sk, body);
    for (const id of Object.keys(SKELETAL_LANDMARKS)) {
      assert.equal(LANDMARKS[id]?.type, "bony", id);
      for (const name of namesOf(LANDMARKS[id])) assert.deepEqual(at[name], old[name], name);
    }
  });
});

describe("bony landmarks", () => {
  const bony = defs.filter((l) => l.type === "bony");

  it("lie on the bone surface", () => {
    // Placed by scripts/anatomy/snap-landmarks.mjs: new ones on the surface; the skeleton's older ones within a few mm (their `approx` says where more).
    for (const l of bony) for (const name of namesOf(l)) {
      const d = onBone(at[name]) * 1000;
      const limit = SKELETAL_LANDMARKS[l.id] ? 6 : 0.5;
      assert.ok(Math.abs(d) <= limit, `${name} ${d.toFixed(2)} mm from the bone surface`);
    }
  });

  it("carry outward surface normals", () => {
    const frames = boneFrames(sk);
    for (const l of bony) {
      const p = at[namesOf(l)[0]];
      const F = frames[{ torso: 0, neck: 1, head: 2, upper: 3, fore: 5, hand: 7, thigh: 9, shin: 11, foot: 13, pelvis: 15, lumbar: 16, scap: 17 }[l.bone]];
      const n = [0, 1, 2].map((i) => F.x[i] * l.n[0] + F.y[i] * l.n[1] + F.z[i] * l.n[2]);
      assert.ok(Math.abs(Math.hypot(...l.n) - 1) < 1e-9, `${l.id} normal is unit`);
      const out = onBone(p.map((v, i) => v + n[i] * 0.003));
      assert.ok(out > onBone(p) + 0.0015, `${l.id}: 3 mm along its normal should leave the bone (${(out * 1000).toFixed(2)} mm)`);
    }
  });

  it("mirror left to right on the symmetric reference body", () => {
    for (const l of defs.filter((l) => l.sided && !l.template)) {
      const L = at[`${l.id}L`], R = at[`${l.id}R`];
      assert.ok(Math.abs(L[0] + R[0]) < 1e-6 && Math.abs(L[1] - R[1]) < 1e-6 && Math.abs(L[2] - R[2]) < 1e-6, l.id);
      assert.ok(L[0] > 0, `${l.id}L is on the figure's left`);
    }
    for (const l of defs.filter((l) => !l.sided && l.type === "bony")) assert.ok(Math.abs(at[l.id][0]) < 0.003, `${l.id} is in the midline`);
  });

  it("go where anatomy puts them relative to each other", () => {
    const y = (n) => at[n][1], z = (n) => at[n][2];
    assert.ok(y("vertex") > y("opisthocranion") && y("nasion") > y("rhinion") && y("rhinion") > y("acanthion") && y("acanthion") > y("prosthion") && y("prosthion") > y("pogonion") && y("pogonion") > y("menton"));
    assert.ok(z("glabella") > z("opisthocranion") + 0.18, "head length");
    assert.ok(y("sternalNotch") > y("sternalAngle") && y("sternalAngle") > y("mesosternale") && y("mesosternale") > y("xiphisternale") && y("xiphisternale") > y("xiphoid"));
    assert.ok(y("cervicale") > y("t7") && y("t7") > y("t12") && y("t12") > y("l4"));
    assert.ok(Math.abs(y("l4") - y("iliacCrestL")) < 0.05, "L4 near the level of the iliac crests");
    assert.ok(Math.abs(y("t7") - y("scapulaInferiorAngleL")) < 0.04, "T7 near the scapulae's inferior angles");
    assert.ok(y("superiorAngleL") > y("scapularSpineRootL") && y("scapularSpineRootL") > y("scapulaInferiorAngleL"));
    assert.ok(y("patellaSuperiorL") > y("patellaL") && y("patellaL") > y("patellaApexL") && y("patellaApexL") > y("tibialTuberosityL"));
    assert.ok(y("asisL") > y("aiisL") && y("aiisL") > y("pubicTubercleL"));
    assert.ok(y("greaterTrochanterL") > y("lesserTrochanterL") && y("lesserTrochanterL") > y("ischialTuberosityL") - 0.03);
    assert.ok(y("medialMalleolusL") > y("sphyrionL"));
  });
});

describe("surface landmarks", () => {
  const surface = defs.filter((l) => l.type === "surface" && !l.template);

  it("sit their soft-tissue depth out from the bone", () => {
    for (const l of surface) for (const name of namesOf(l)) {
      const b = name.replace(`${l.id}`, l.of);
      const d = mm(at[name], at[LANDMARKS[l.of].sided ? b : l.of]);
      assert.ok(Math.abs(d - depthOf(l.depth) * 1000) < 1e-6, `${name} ${d.toFixed(2)} mm`);
      assert.ok(onBone(at[name]) > 0, `${name} is outside the bone`);
    }
  });

  it("deepen with fat, more over the hips than over the bony ends of limbs, and more in women at the hips", () => {
    const fat = landmarkPositions(sk, body, { adiposity: 2 });
    const grow = (n) => mm(fat[n], at[n]);
    assert.ok(grow("greaterTrochanterSkinL") > 3 * grow("lateralMalleolusSkinL"));
    assert.ok(grow("iliacCrestSkinL") > grow("acromionSkinL"));
    const woman = landmarkPositions(sk, body, { sex: "female" });
    assert.ok(mm(woman.greaterTrochanterSkinL, woman.greaterTrochanterL) > mm(at.greaterTrochanterSkinL, at.greaterTrochanterL) + 5);
    // Very lean: depths never vanish.
    const lean = landmarkPositions(sk, body, { adiposity: -4 });
    for (const l of surface) assert.ok(mm(lean[namesOf(l)[0]], lean[namesOf(l)[0].replace(l.id, l.of)]) >= 1 - 1e-9, l.id);
  });

  it("skin features without a bone wait for the template map", () => {
    for (const id of ["omphalion", "thelion", "pronasale", "subnasale", "stomion", "cheilion"]) {
      assert.equal(LANDMARKS[id].template, true, id);
      assert.ok(namesOf(LANDMARKS[id]).every((n) => !(n in at)), `${id} isn't placed yet`);
    }
  });
});

describe("constructed landmarks", () => {
  it("are midpoints of their landmarks", () => {
    const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    assert.ok(mm(at.elbowCentreL, mid(at.lateralEpicondyleL, at.medialEpicondyleL)) < 1e-9);
    assert.ok(mm(at.midAcromionRadialeR, mid(at.acromionR, at.radialeR)) < 1e-9);
    assert.ok(mm(at.midThighL, mid(at.greaterTrochanterL, at.tibialeLateraleL)) < 1e-9);
  });

  it("the hip centre predicted from the ASISs (Bell 1990) lands at the rig's hip joint", () => {
    const frames = boneFrames(sk);
    // Bell's rule is accurate to a few centimetres; our hip joint is within one.
    assert.ok(mm(at.hipCentreL, frames[9].o) < 15, `${mm(at.hipCentreL, frames[9].o).toFixed(1)} mm`);
    assert.ok(mm(at.hipCentreR, frames[10].o) < 15);
  });

  it("the shoulder centre is the rig's shoulder joint", () => {
    assert.deepEqual(at.shoulderCentreL, boneFrames(sk)[3].o);
  });
});

describe("landmarks on any body", () => {
  it("are placed for every body and pose, and follow the body", () => {
    for (const spec of [{}, { height: 1.55 }, { height: 1.95 }, { arms: 1.1 }, { legs: 0.9 }]) {
      const b = bodyOf(spec);
      const s = solve(sample(resolveMotion(MOTIONS["e-curl"], b).motion, 0.3).pose, b);
      const p = landmarkPositions(s, b, { adiposity: 1, sex: "female" });
      assert.equal(Object.keys(p).length, Object.keys(at).length);
      for (const [n, v] of Object.entries(p)) assert.ok(v.every(Number.isFinite), `${JSON.stringify(spec)} ${n}`);
    }
    const tall = bodyOf({ height: 1.95 });
    const t = landmarkPositions(solve(bindPose(tall), tall), tall);
    assert.ok(Math.abs(t.opisthocranion[1] / at.opisthocranion[1] - 1.95 / body.height) < 0.02);
  });
});
