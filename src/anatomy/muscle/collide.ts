import { clearBones } from "./clear.js";
import type { Prim } from "../../sdf.js";
import type { V3 } from "../../types.js";
import { GAP, flushStarEnds, refit, remeasure, settle, SETTLE_MARGIN, type MuscleField } from "./fascicles.js";
import { meshOf } from "./mesh.js";
import { Obstacles } from "./obstacles.js";
import { flippedSections, invertedSections } from "../validate/folds.js";
import { Solid } from "./solid.js";
import { COLLIDE_DAMP, COLLIDE_HOLD_TRIES, collideStar, mendFlipped, starState, type StarState } from "./star.js";

// The 3D pass that follows packing (DESIGN.md §4.5, item 2): wherever muscles
// still meet outside the packed planes (hip, knee, shoulder, axilla, and the
// ends of every packed segment), they are pushed apart along the distance
// gradient, each face point by the depth it is in its neighbour. The deeper of
// two muscles gives way less than the one over it. A point pressed from both
// faces is thinned instead of moved, and each muscle's thickness is set again
// after every round so its volume is held. Bones never move.

export interface CollideOptions {
  rounds?: number;
  /** The gap kept between muscles, m. */
  gap?: number;
  /** The bones as obstacles, if the caller has them already (their measured distances are then not measured again). */
  bones?: Obstacles;
}

/** How much of a push the deeper of two muscles takes. */
const DEEP_SHARE = 0.3;
/** A face this close to bone, m, lies on it. */
const BONE_NEAR = 0.001;
/** How far off its target a muscle's volume may be in a kept round: the volume test's 3% less a margin for the mesh. */
const VOLUME_HELD = 0.025;
/**
 * Star sections: a later round that held every volume replaces the kept one when its deepest overlap is within this of the least deepest overlap any held round
 * reached, m. The deepest overlap often stalls on one stuck pair while the rest keep settling, so a round 0.4 mm shallower at its deepest can carry far more
 * overlap overall. Authored (half a bone-threshold, the smallest depth the gate counts); not tuned.
 */
const KEEP_SLACK = 0.0005;
/** Bisections of the final thinning of a swollen star field onto its target volume. Authored. */
const THIN_BISECTIONS = 12;
/** The most a squeezed star muscle's thickness is scaled up to bring its volume back at the end of collision. Authored, not tuned. */
const THICKEN_MAX = 4;
/**
 * Rounds of collision for star sections (16 for the others, and until sa49 for these): on the male body the deepest overlap and the total were still falling at round 16 (the total 86.7 mm at 16, 77.7 at 18, 73.1 at 24,
 * 53.6 at 32, the two erector bellies and the adductor group still giving way), so two more rounds are taken. Tuned (capped to stay within the F29 +20% CPU budget): 18 was chosen from the round counts above as the most that budget leaves room for (ruling, 2026-12-18).
 */
const STAR_ROUNDS = 18;
/** How much of each round's pushes is taken: less than all, so muscles pushed from several sides settle rather than ring. */
const DAMP = 0.7;

/**
 * Pushes `fields` (one side, in building order: deepest first) apart and off `bones`. Returns the
 * deepest overlap left (in the best round, which is the one kept: the least overlap among the rounds where
 * every muscle held its volume, or among all rounds if none did), m, measured on the meshes as drawn.
 */
export function collide(fields: MuscleField[], bones: readonly Prim[], opts: CollideOptions = {}): number {
  const rounds = opts.rounds ?? (fields.some((f) => f.star) ? STAR_ROUNDS : 16), gap = opts.gap ?? GAP;
  const bone = opts.bones ?? new Obstacles(bones);
  let left = 0;
  // A star field keeps the rays it began collision with (star.ts): its directions never change, only radii and centres.
  const rays = new Map<MuscleField, StarState>();
  for (const f of fields) if (f.star) mendFlipped(f);
  for (const f of fields) if (f.star) rays.set(f, starState(f));
  // The best round so far (the least deepest overlap), kept: pushing many muscles at once can overshoot.
  const anyStar = fields.some((f) => f.star);
  let loose: { left: number; state: { mid: Float64Array; normal: Float64Array; half: Float64Array }[] } = { left: Infinity, state: [] };
  let best = Infinity, leastHeld = Infinity, keptHeld = false, keptRound = -1, kept: { mid: Float64Array; normal: Float64Array; half: Float64Array }[] = [];
  for (let round = 0; round <= rounds; round++) {
    const meshes = fields.map((f) => meshOf(f, false)), solids = meshes.map((m) => Solid.of(m));
    left = 0;
    // Each face point's strongest push out of another muscle: 4 numbers a slot (depth, direction), two slots a
    // point (top, bottom; the edges' mid-line uses the top one).
    const face = fields.map((f) => new Float64Array(f.nu * (f.ns + 1) * 2 * 4));
    const slotOf = (f: MuscleField, v: number): number => {
      const around = 2 * (f.nu - 1), s = Math.floor(v / around), c = v % around;
      if (s > f.ns) return -1; // a cap's centre
      const j = c <= f.nu - 1 ? c : around - c;
      return ((j * (f.ns + 1) + s) * 2 + (c > f.nu - 1 ? 1 : 0)) * 4;
    };
    const push = (a: number, slot: number, d: number, g: V3) => {
      const t = face[a];
      if (slot < 0 || d <= t[slot]) return;
      t[slot] = d; t[slot + 1] = g[0]; t[slot + 2] = g[1]; t[slot + 3] = g[2];
    };
    // A star ring's centre inside another muscle: the way out of it (a ring engulfed by a neighbour is moved, not squeezed): depth, direction.
    const ctr = fields.map((f) => new Float64Array(f.star ? (f.ns + 1) * 4 : 0));
    fields.forEach((f, a) => {
      if (f.star) {
        const C = rays.get(f)!.C;
        for (let b = 0; b < fields.length; b++) {
          if (b === a || !solids[a].meets(solids[b], gap)) continue;
          const mine = b < a ? 1 - DEEP_SHARE : DEEP_SHARE;
          for (let s = 1; s < f.ns; s++) {
            const [x, y, z] = C[s];
            if (!solids[b].inside(x, y, z)) continue;
            const { d, q } = solids[b].nearest(x, y, z);
            if (!(d > 1e-9) || (d + gap) * mine <= ctr[a][s * 4]) continue;
            ctr[a][s * 4] = (d + gap) * mine; ctr[a][s * 4 + 1] = (q[0] - x) / d; ctr[a][s * 4 + 2] = (q[1] - y) / d; ctr[a][s * 4 + 3] = (q[2] - z) / d;
          }
        }
      }
      const p = meshes[a].position, verts = (f.ns + 1) * 2 * (f.nu - 1), movable = !!f.star;
      for (let b = 0; b < fields.length; b++) {
        if (b === a || !solids[a].meets(solids[b], gap)) continue;
        const ix = meshes[b].index, own = b < a ? 1 - DEEP_SHARE : DEEP_SHARE;
        for (let v = 0; v < verts; v++) {
          const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2];
          if (!solids[b].inside(x, y, z)) continue;
          const { d, q, tri } = solids[b].nearest(x, y, z);
          if (!(d > 1e-9)) continue;
          // Star fields: the share each side takes follows how far it can move there (a pinned or held ray gives way less, the other more).
          const mine = movable ? shareOf(own, rays.get(f)!, v, f.star ? rays.get(fields[b]) : undefined, ix, tri) : own;
          left = Math.max(left, d);
          // Out to the nearest point of the other's surface and the gap beyond, shared: this point goes its part
          // of the way, and the other's face there the rest, back the other way. (A thin sheet through a
          // muscle has its points inside the muscle but none of the muscle's inside it: both must still move.)
          const g: V3 = [(q[0] - x) / d, (q[1] - y) / d, (q[2] - z) / d];
          push(a, slotOf(f, v), (d + gap) * mine, g);
          const back: V3 = [-g[0], -g[1], -g[2]];
          for (let k = 0; k < 3; k++) push(b, slotOf(fields[b], ix[tri + k]), (d + gap) * (1 - mine), back);
        }
      }
    });
    // Rounds overshoot and squeeze a muscle for a round or two before its volume comes back: a round where any
    // muscle is off its volume by more than VOLUME_HELD is kept only while no round has held every volume.
    const held = fields.every((f) => Math.abs(f.volume / (f.star ? f.starGoal ?? f.target : f.target) - 1) <= VOLUME_HELD);
    // Star sections only: the round with the least overlap among those that squeezed a muscle (round 0 is the laid layout and is never one), kept as a
    // candidate to be brought back to its volumes at the end (see below).
    if (anyStar && !held && round > 0 && left < loose.left) loose = { left, state: fields.map((f) => ({ mid: new Float64Array(f.mid), normal: new Float64Array(f.normal), half: new Float64Array(f.half) })) };
    if (held) leastHeld = Math.min(leastHeld, left);
    if ((held && (!keptHeld || left < best || (anyStar && left <= leastHeld + KEEP_SLACK))) || (!held && !keptHeld && left < best)) {
      best = left;
      keptHeld = held;
      keptRound = round;
      kept = fields.map((f) => ({ mid: new Float64Array(f.mid), normal: new Float64Array(f.normal), half: new Float64Array(f.half) }));
    }
    if (round === rounds || left === 0) break;
    const moves = fields.map((f, a) => {
      // A star field is not moved node by node: its pushes are read along its own rays below (star.ts, collideStar).
      if (f.star) return { move: new Float64Array(0), thin: new Float64Array(0), pushed: new Uint8Array(0) };
      const n1 = f.ns + 1, t = face[a];
      const move = new Float64Array(f.mid.length), thin = new Float64Array(f.half.length), pushed = new Uint8Array(f.half.length);
      for (let j = 0; j < f.nu; j++) for (let s = 0; s < n1; s++) {
        const o = (j * n1 + s) * 3, h = f.half[j * n1 + s];
        const pushes: { d: number; g: V3; sign: number }[] = [];
        /** Per face: the way off the bone it lies on, if it lies on one. */
        const onBone: (V3 | null)[] = [];
        // The points the mesh is drawn through: both faces, or the mid-line along the two edges.
        const edge = j === 0 || j === f.nu - 1;
        for (const sign of h > 0 && !edge ? [1, -1] : [0]) {
          const q: V3 = [f.mid[o] + f.normal[o] * h * sign, f.mid[o + 1] + f.normal[o + 1] * h * sign, f.mid[o + 2] + f.normal[o + 2] * h * sign];
          const slot = ((j * n1 + s) * 2 + (sign < 0 ? 1 : 0)) * 4;
          let best = { d: t[slot], g: [t[slot + 1], t[slot + 2], t[slot + 3]] as V3 };
          const d = bone.dist(q[0], q[1], q[2]);
          onBone.push(d < BONE_NEAR ? bone.away(q) : null);
          if (d < 0.0003 && 0.0003 - d > best.d) { const g = bone.away(q); if (g[0] || g[1] || g[2]) best = { d: 0.0003 - d, g }; }
          if (best.d > 0) pushes.push({ ...best, sign });
        }
        // Pushed towards a bone the other face lies on: it cannot go that way, so it thins (the pushed face
        // comes in, the face on the bone stays), the mid-surface moving half as far.
        if (pushes.length === 1 && onBone.length === 2) {
          const p = pushes[0], back = onBone[p.sign > 0 ? 1 : 0];
          if (back && p.g[0] * back[0] + p.g[1] * back[1] + p.g[2] * back[2] < -0.3) {
            const t = Math.min(h * 0.5, p.d);
            thin[j * n1 + s] = t / 2;
            pushed[j * n1 + s] = 1;
            for (let c = 0; c < 3; c++) move[o + c] += (p.g[c] * t) / 2;
            continue;
          }
        }
        if (pushes.length === 2) {
          // Pressed from both sides: the two pushes cancel as far as they oppose, and what they oppose by thins it.
          const [p, q] = pushes, opp = Math.max(0, -(p.g[0] * q.g[0] + p.g[1] * q.g[1] + p.g[2] * q.g[2]));
          thin[j * n1 + s] = Math.min(h * 0.25, (opp * (p.d + q.d)) / 2);
        }
        if (pushes.length) pushed[j * n1 + s] = 1;
        for (const p of pushes) for (let c = 0; c < 3; c++) move[o + c] += p.g[c] * p.d * (pushes.length === 2 ? 0.5 : 1);
      }
      return { move: smoothed(move, f.nu, n1), thin, pushed };
    });
    fields.forEach((f, a) => {
      if (f.star) {
        // Radii along the rays and a bounded in-plane centre shift, the pushes' share DAMP. A step that turns a section inside out (one that was
        // not, of any size) is not taken whole: the stations it flips, and their neighbours, are held where they were and the step is made
        // again; if that fails too the step is taken in part (a half, a quarter), else not at all, as the settle does.
        if (!face[a].some((x, i) => i % 4 === 0 && x > 0)) return;
        const inv0 = new Set(invertedSections(meshes[a])), flip0 = new Set(flippedSections(meshes[a])), was = { mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) };
        for (const share of [1, 0.5, 0.25]) {
          const hold = new Array<boolean>(f.ns + 1).fill(false);
          for (let attempt = 0; attempt < (share === 1 ? COLLIDE_HOLD_TRIES : 1); attempt++) {
            const next = collideStar(f, rays.get(f)!, face[a], ctr[a], bone, SETTLE_MARGIN, COLLIDE_DAMP * share, hold);
            const after = meshOf(f, false), bad = [...new Set([...invertedSections(after).filter((s) => !inv0.has(s)), ...flippedSections(after).filter((s) => !flip0.has(s))])];
            if (!bad.length) { rays.set(f, next); return; }
            f.mid.set(was.mid); f.normal.set(was.normal); f.half.set(was.half); remeasure(f);
            for (const s of bad) for (let d = -1; d <= 1; d++) if (s + d >= 0 && s + d <= f.ns) hold[s + d] = true;
          }
        }
        return;
      }
      const { move, thin, pushed } = moves[a];
      // A step that would turn a cross-section inside out (the check of validate/folds.ts) is not taken: the
      // muscle stays as it was this round (its volume still held) and is pushed again next round, from what its
      // neighbours have done.
      const inverted = invertedSections(meshes[a]).length;
      const was = { mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) };
      // An attachment's node stays on it, its neighbours give way less the nearer they are (fascicles.ts, pins).
      for (let i = 0; i < f.mid.length; i++) f.mid[i] += move[i] * DAMP * (1 - f.hold[(i / 3) | 0]);
      for (let i = 0; i < f.half.length; i++) f.half[i] = Math.max(0, f.half[i] - thin[i] * DAMP * (1 - f.hold[i]));
      refit(f);
      // The nodes in contact this round are the ones that were themselves pushed (an overlap, or a bone, on one of
      // their faces: the raw push, before it is smoothed over their neighbours). The rest are free to take the volume
      // back: thickening a node that was just pushed out of a neighbour puts it straight back into that neighbour.
      // A ring of nodes around them stays out as well: a node beside a pushed one has the same neighbour at its face.
      const n1 = f.ns + 1;
      const free = Array.from(f.half, (_, i) => {
        const j = Math.floor(i / n1), s = i % n1;
        for (let dj = -1; dj <= 1; dj++) for (let ds = -1; ds <= 1; ds++) {
          const jj = j + dj, ss = s + ds;
          if (jj >= 0 && jj < f.nu && ss >= 0 && ss < n1 && pushed[jj * n1 + ss]) return false;
        }
        return true;
      });
      const hold = () => {
        // Hold the volume: what was squeezed out goes back over the free nodes first. The volume is linear in
        // the half-thicknesses, so the free nodes' share of it sets how far they must scale for the whole to
        // reach its target; each node still moves by the same 0.9..1.1 as before.
        let all = 0, loose = 0;
        for (let i = 0; i < f.half.length; i++) { all += f.half[i]; if (free[i]) loose += f.half[i]; }
        const k = Math.min(1.1, Math.max(0.9, 1 + (f.target / (f.volume || f.target) - 1) * (loose > 0 ? all / loose : 0)));
        for (let i = 0; i < f.half.length; i++) if (free[i]) f.half[i] *= k;
        // What the free nodes could not give (their bound reached) goes over the whole muscle, as it always did.
        remeasure(f);
        const rest = Math.min(1.1, Math.max(0.9, f.target / (f.volume || f.target)));
        for (let i = 0; i < f.half.length; i++) f.half[i] *= rest;
        // And never into bone.
        settle(f, bone);
      };
      hold();
      if (invertedSections(meshOf(f, false)).length > inverted) { f.mid.set(was.mid); f.normal.set(was.normal); f.half.set(was.half); remeasure(f); hold(); }
    });
  }
  fields.forEach((f, a) => { f.mid.set(kept[a].mid); f.normal.set(kept[a].normal); f.half.set(kept[a].half); remeasure(f); });
  // Star sections: the laid layout (round 0) is kept when no later round held every volume, however much overlap it has. A squeezed round is better
  // than that when its squeezed muscles can be thickened back onto their volumes (not past VOLUME_HELD) without a section turning inside out and with
  // less overlap than the layout it would replace. A later round that held every volume always stands over it: this is only for when the layout is all that was kept.
  if (anyStar && keptRound === 0 && loose.left < best) {
    const keep = fields.map((f) => ({ mid: Float64Array.from(f.mid), normal: Float64Array.from(f.normal), half: Float64Array.from(f.half) }));
    const inv0 = fields.map((f) => invertedSections(meshOf(f, false)).length);
    fields.forEach((f, a) => { f.mid.set(loose.state[a].mid); f.normal.set(loose.state[a].normal); f.half.set(loose.state[a].half); remeasure(f); });
    for (const f of fields) {
      const goal = f.star ? f.starGoal ?? f.target : f.target;
      if (Math.abs(f.volume / goal - 1) <= VOLUME_HELD) continue;
      const base = Float64Array.from(f.half), scale = (k: number) => { for (let i = 0; i < base.length; i++) f.half[i] = base[i] * k; remeasure(f); };
      // Squeezed: thickened (to at most THICKEN_MAX times); swollen: thinned. Found by bisection on the volume as remeasured, as the final thinning does.
      const ratio = goal / f.volume;
      let lo = Math.min(1, ratio), hi = Math.min(THICKEN_MAX, Math.max(1, ratio * 1.5));
      scale(hi);
      for (let it = 0; it < THIN_BISECTIONS; it++) {
        const mid = (lo + hi) / 2;
        scale(mid);
        if (f.volume < goal) lo = mid; else hi = mid;
      }
      scale(hi);
    }
    const meshes = fields.map((f) => meshOf(f, false));
    const ok = fields.every((f, a) => Math.abs(f.volume / (f.star ? f.starGoal ?? f.target : f.target) - 1) <= VOLUME_HELD && invertedSections(meshes[a]).length <= inv0[a]);
    const solids = meshes.map((m) => Solid.of(m));
    let deepest = 0;
    if (ok) for (let a = 0; a < fields.length; a++) for (let b = 0; b < fields.length; b++) {
      if (b === a || !solids[a].meets(solids[b], gap)) continue;
      const p = meshes[a].position;
      for (let v = 0; v < (fields[a].ns + 1) * 2 * (fields[a].nu - 1); v++) if (solids[b].inside(p[v * 3], p[v * 3 + 1], p[v * 3 + 2])) deepest = Math.max(deepest, solids[b].nearest(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]).d);
    }
    if (ok && deepest < best) best = deepest;
    else fields.forEach((f, a) => { f.mid.set(keep[a].mid); f.normal.set(keep[a].normal); f.half.set(keep[a].half); remeasure(f); });
  }
  // A kept round where not every muscle held its volume (only when none did) may leave one swollen: it is thinned
  // back to its volume. Thinning only draws both faces towards the mid-surface, so it adds no overlap and no bone.
  for (const f of fields) {
    if (f.volume <= f.target * (1 + VOLUME_HELD)) continue;
    const k = f.target / f.volume;
    if (f.star) {
      // A star field's volume is not linear in its half thicknesses (a section's rings are clamped to the star): the factor that
      // lands it on its target lies between k and 1, found by bisection (THIN_BISECTIONS) on the volume as remeasured.
      const full = Float64Array.from(f.half);
      let lo = k, hi = 1;
      for (let it = 0; it < THIN_BISECTIONS; it++) {
        const mid = (lo + hi) / 2;
        for (let i = 0; i < f.half.length; i++) f.half[i] = full[i] * mid;
        remeasure(f);
        if (f.volume > f.target) hi = mid; else lo = mid;
      }
      for (let i = 0; i < f.half.length; i++) f.half[i] = full[i] * lo;
      remeasure(f);
      continue;
    }
    for (let i = 0; i < f.half.length; i++) f.half[i] *= k;
    remeasure(f);
  }
  // Tendon ends lie flush on the bone as the last word: the collision rounds and the thinning above move the end rows' faces, and a star field's settle only flushed them before.
  for (const f of fields) if (f.star) flushStarEnds(f, bone);
  // And the few vertices still in a bone are drawn out of it, each along its own column (clear.ts).
  for (const f of fields) clearBones(f, bone);
  return best;
}

/**
 * The share of a push the vertex `v` of a star field takes, given its ray's freedom and the freedom of the other muscle's three
 * vertices at the nearest triangle (1 for a muscle that is not a star): `own` weighted by each side's freedom, so that a side that cannot move gives all to the other.
 */
function shareOf(own: number, st: StarState, v: number, other: StarState | undefined, ix: ArrayLike<number>, tri: number): number {
  const ar = st.free[0].length, fa = st.free[Math.floor(v / ar)]?.[v % ar] ?? 1;
  let fb = 1;
  if (other) { fb = 0; for (let k = 0; k < 3; k++) { const u = ix[tri + k]; fb += (other.free[Math.floor(u / ar)]?.[u % ar] ?? 1) / 3; } }
  const den = own * fa + (1 - own) * fb;
  return den > 1e-9 ? (own * fa) / den : own;
}

/** A displacement field over a sheet of nu paths × n1 stations, averaged with its neighbours so a push makes no dent. */
function smoothed(m: Float64Array, nu: number, n1: number): Float64Array {
  let a = m;
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float64Array(a.length);
    for (let j = 0; j < nu; j++) for (let s = 0; s < n1; s++) for (let c = 0; c < 3; c++) {
      let sum = 0, w = 0;
      for (let dj = -1; dj <= 1; dj++) for (let ds = -1; ds <= 1; ds++) {
        const jj = j + dj, ss = s + ds;
        if (jj < 0 || jj >= nu || ss < 0 || ss >= n1) continue;
        const k = dj === 0 && ds === 0 ? 2 : 1;
        sum += a[(jj * n1 + ss) * 3 + c] * k;
        w += k;
      }
      // Never less than the point's own push: smoothing spreads it, it doesn't undo it.
      const own = a[(j * n1 + s) * 3 + c], avg = sum / w;
      b[(j * n1 + s) * 3 + c] = Math.abs(own) > Math.abs(avg) && own * avg >= 0 ? own : avg;
    }
    a = b;
  }
  return a;
}
