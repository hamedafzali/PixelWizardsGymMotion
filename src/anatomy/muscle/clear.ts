import type { V3 } from "../../types.js";
import { invertedSections } from "../validate/folds.js";
import { remeasure, SETTLE_MARGIN, type MuscleField } from "./fascicles.js";
import { meshOf } from "./mesh.js";
import type { Obstacles } from "./obstacles.js";

// The last step of the muscle build (DESIGN.md §4.5): what settling could not finish. Settling moves a whole node
// by the depth of its deeper face, on the sampled distance, and gives up where that would turn a section over or
// where an attachment holds the node; the collision rounds then push faces back towards bone. A few vertices a
// body are left 0.5–3 mm in. Here only those columns (a node, its two faces and the line between them) are
// changed, on the exact distance: the face in the bone is drawn back along its own column until it is out, so
// the new column lies within the old one and nothing is pushed into a neighbour. A column wholly in the bone has
// nowhere to be drawn back to along itself, and is drawn in towards the nearest clear column beside it instead, no
// farther than it takes: again about within the shape there was.

/** Depth beyond which a vertex is cleared, m: under the gate's 0.5 mm (BONE_LIMIT), so a cleared mesh has room for rounding. Authored. */
const CLEAR_FROM = 0.0004;
/** Samples along a column to find its part outside the bone. Authored. */
const COLUMN_STEPS = 64;
/** The thinnest a cleared column gets, half thickness, m. Authored. */
const MIN_HALF = 0.0001;
/** Draws every column of `f` that ends in a bone out of it. Returns how many columns it changed. End stations are left as they are (flush on the bone). */
export function clearBones(f: MuscleField, bone: Obstacles, margin = SETTLE_MARGIN): number {
  if (f.star) return 0;
  const n1 = f.ns + 1, deep = new Set(f.pins.filter((p) => p.deep).map((p) => p.node)), held = new Set(f.pins.filter((p) => !p.deep).map((p) => p.node));
  let changed = 0, inverted = -1;
  const at = (o: number, x: number): V3 => [f.mid[o] + f.normal[o] * x, f.mid[o + 1] + f.normal[o + 1] * x, f.mid[o + 2] + f.normal[o + 2] * x];
  const depth = (q: V3) => -bone.exact(q[0], q[1], q[2]);
  for (let j = 0; j < f.nu; j++) for (let s = 1; s < f.ns; s++) {
    const i = j * n1 + s, o = i * 3, edge = j === 0 || j === f.nu - 1;
    if (held.has(i)) continue;
    const worst = () => (edge ? depth(at(o, 0)) : Math.max(depth(at(o, f.half[i])), depth(at(o, -f.half[i]))));
    if (worst() <= CLEAR_FROM) continue;
    if (inverted < 0) inverted = invertedSections(meshOf(f, false)).length;
    const mid0 = at(o, 0), half0 = f.half[i];
    if ((edge || !drawIn(f, o, i, deep.has(i), at, depth)) && !deep.has(i)) {
      drawNear(f, j, s, (q) => depth(q) <= -margin);
      if (!edge && worst() > CLEAR_FROM) drawIn(f, o, i, false, at, depth);
    }
    if (invertedSections(meshOf(f, false)).length > inverted) { f.mid.set(mid0, o); f.half[i] = half0; continue; }
    changed++;
  }
  if (changed) remeasure(f);
  return changed;
}

/**
 * Shortens a column to its longest stretch outside the bone; false if there is none. A column whose deep face lies on
 * an attachment (`pinned`) keeps that face where it is and brings the other one in.
 */
function drawIn(f: MuscleField, o: number, i: number, pinned: boolean, at: (o: number, x: number) => V3, depth: (q: V3) => number): boolean {
  const h = f.half[i], x = (k: number) => -h + (2 * h * k) / COLUMN_STEPS;
  let from = -1, best: [number, number] | null = null;
  for (let k = 0; k <= COLUMN_STEPS + 1; k++) {
    const out = k <= COLUMN_STEPS && depth(at(o, x(k))) <= 0;
    if (out && from < 0) from = k;
    if (!out && from >= 0) {
      const touches = !pinned || (f.outer > 0 ? from === 0 : k - 1 === COLUMN_STEPS);
      if (touches && (!best || k - 1 - from > best[1] - best[0])) best = [from, k - 1];
      from = -1;
    }
  }
  if (!best) return false;
  let lo = x(best[0]), hi = x(best[1]);
  if (hi - lo < 2 * MIN_HALF) {
    if (pinned) { if (f.outer > 0) hi = lo + 2 * MIN_HALF; else lo = hi - 2 * MIN_HALF; }
    else { const m = (lo + hi) / 2; lo = m - MIN_HALF; hi = m + MIN_HALF; }
  }
  const mid = at(o, (lo + hi) / 2);
  f.mid.set(mid, o);
  f.half[i] = (hi - lo) / 2;
  return true;
}

/**
 * Moves a column wholly in the bone in along the line to a clear one (its middle is `out`): the nearest of the first clear
 * columns across its section and along its path, each way, and only as far as the first point on that line that is out itself.
 */
function drawNear(f: MuscleField, j: number, s: number, out: (q: V3) => boolean): void {
  const n1 = f.ns + 1, mid = (jj: number, ss: number): V3 => [0, 1, 2].map((c) => f.mid[(jj * n1 + ss) * 3 + c]) as V3, own = mid(j, s);
  let to: V3 | null = null, near = Infinity;
  for (const [dj, ds] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (let jj = j + dj, ss = s + ds; jj >= 0 && jj < f.nu && ss >= 0 && ss < n1; jj += dj, ss += ds) {
    const q = mid(jj, ss);
    if (!out(q)) continue;
    const d = Math.hypot(q[0] - own[0], q[1] - own[1], q[2] - own[2]);
    if (d < near) { near = d; to = q; }
    break;
  }
  if (!to) return;
  for (let t = 1; t <= COLUMN_STEPS; t++) {
    const w = t / COLUMN_STEPS, q: V3 = [own[0] + (to[0] - own[0]) * w, own[1] + (to[1] - own[1]) * w, own[2] + (to[2] - own[2]) * w];
    if (out(q)) { f.mid.set(q, (j * n1 + s) * 3); return; }
  }
}
