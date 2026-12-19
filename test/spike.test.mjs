import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bindPose } from "../dist/frames.js";
import { bodyOf, solve } from "../dist/index.js";
import { fitSkeleton, layerOf, musclesOf } from "../dist/anatomy/index.js";

// Spikes: a muscle mesh must not have a vertex standing out of its own surface by a long way. The overlap and inversion
// measures do not see one (a spike lies in free space and turns no section inside out), and the male body's star sections
// had one: the adductor longus, a 24 cm needle out of the left groin (demo1, sa56). Read from a mesh as built, with no
// help from how it was built: a vertex (s, c) of the tube's stations × points around lies d(s, c) from its ring's vertex
// mean; its peak is how much more that is than the greatest of the four vertices next to it on the grid (the two beside it
// in its ring and the two at its own angle on the stations either side). Interior stations only: the end rows are tendon.

/** The most a vertex may stand out of its four neighbours, m. Authored: twice the greatest peak of any default-path mesh (40 mm, the male adductor longus and vastus medialis), well under the spike's 112 mm (the neighbours of a spike are lifted too) to 246 mm. */
const PEAK_LIMIT = 0.08;

function peakOf(m) {
  const p = m.position, A = m.around, S = m.along, D = [];
  for (let s = 0; s < S; s++) {
    const c = [0, 0, 0];
    for (let k = 0; k < A; k++) for (let i = 0; i < 3; i++) c[i] += p[(s * A + k) * 3 + i] / A;
    D.push(Array.from({ length: A }, (_, k) => Math.hypot(...[0, 1, 2].map((i) => p[(s * A + k) * 3 + i] - c[i]))));
  }
  let best = { peak: 0, s: -1, c: -1, d: 0 };
  for (let s = 1; s < S - 1; s++) for (let c = 0; c < A; c++) {
    const peak = D[s][c] - Math.max(D[s][(c + 1) % A], D[s][(c + A - 1) % A], D[s - 1][c], D[s + 1][c]);
    if (peak > best.peak) best = { peak, s, c, d: D[s][c] };
  }
  return best;
}

const BODIES = {
  reference: () => bodyOf({}),
  male: () => fitSkeleton({ sex: "male", stature: 1.756 }).body,
  female: () => fitSkeleton({ sex: "female", stature: 1.63 }).body,
};
const skeletons = {};
function skeletonOf(name) {
  if (!skeletons[name]) { const body = BODIES[name](); const sk = solve(bindPose(body), body); skeletons[name] = { sk, bones: layerOf("skeleton", sk).prims }; }
  return skeletons[name];
}

describe("muscle meshes have no spikes", () => {
  for (const name of Object.keys(BODIES)) for (const star of [false, true]) {
    it(`${name}, ${star ? "star sections" : "default sections"}: no vertex stands out of its neighbours by more than ${PEAK_LIMIT * 1000} mm`, () => {
      const { sk, bones } = skeletonOf(name);
      const meshes = musclesOf(sk, bones, star ? { sections: "star" } : {});
      const worst = meshes.map((m) => ({ m, ...peakOf(m) })).sort((a, b) => b.peak - a.peak);
      const over = worst.filter((w) => w.peak > PEAK_LIMIT);
      assert.equal(over.length, 0, `${over.length} meshes with a spike (limit ${PEAK_LIMIT * 1000} mm; the greatest peak here ${(worst[0].peak * 1000).toFixed(0)} mm): ` + over.map((w) => `${w.m.id}/${w.m.belly}/${w.m.side} ${(w.peak * 1000).toFixed(0)} mm at station ${w.s}, point ${w.c}, ${(w.d * 1000).toFixed(0)} mm from its ring's centre`).join("; "));
    });
  }
});
