import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose, boneFrames, BONE, JOINT_CONTENT } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { landmarkPositions } from "../dist/anatomy/index.js";

// F1/F2: the rig's knee and elbow turn about the ISB joint centres, the
// midpoints of the femoral and humeral epicondyles (kneeCentre, elbowCentre),
// on any body. Before the change they sat 25–32 mm (knee) and 15–19 mm
// (elbow) away.

const mm = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1000;
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const local = (f, p) => { const d = sub(p, f.o); return [dot(d, f.x), dot(d, f.y), dot(d, f.z)]; };
const BODIES = { reference: {}, short: { height: 1.55 }, tall: { height: 1.95 }, broad: { shoulders: 1.2 } };

describe("ISB joint centres (F1/F2)", () => {
  for (const [name, opts] of Object.entries(BODIES)) {
    const body = bodyOf(opts);
    const sk = solve(bindPose(body), body);
    const lm = landmarkPositions(sk, body);
    const F = boneFrames(sk);
    for (const [i, s] of [[0, "L"], [1, "R"]]) {
      it(`${name} ${s}: the knee and elbow joints sit on the epicondyle midpoints within 0.5 mm`, () => {
        const knee = mm(sk.knee[i], lm[`kneeCentre${s}`]);
        const elbow = mm(sk.elbow[i], lm[`elbowCentre${s}`]);
        assert.ok(knee <= 0.5, `knee ${knee.toFixed(2)} mm`);
        assert.ok(elbow <= 0.5, `elbow ${elbow.toFixed(2)} mm`);
      });
      if (name !== "reference") continue;
      it(`${name} ${s}: the distal segments' content meets the centre within the recorded residuals`, () => {
        // Shin: the approved shin length (0.4575) is 2.9 mm longer than the
        // content's ISB-knee-to-ankle distance, so the tibia sits about 3 mm
        // below the centre at bind. Forearm: 0.2 mm.
        const shin = mm(local(F[BONE.shin[i]], lm[`kneeCentre${s}`]), JOINT_CONTENT.kneeInShin);
        const fore = mm(local(F[BONE.fore[i]], lm[`elbowCentre${s}`]), JOINT_CONTENT.elbowInFore);
        assert.ok(shin <= 3.0, `shin residual ${shin.toFixed(2)} mm`);
        assert.ok(fore <= 0.5, `forearm residual ${fore.toFixed(2)} mm`);
      });
    }
  }
});
