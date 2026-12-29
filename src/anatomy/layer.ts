import type { Body } from "../body.js";
import { BONE, boneFrames, foreStretch, JOINT_CONTENT, type BoneFrame } from "../frames.js";
import { BODY, sideSign, type Skeleton } from "../rig.js";
import { primDist, type Prim, type SurfaceMesh } from "../sdf.js";
import type { Muscle, V3 } from "../types.js";
import { add, cross, dist, dot, mix, mul, norm, rad, sub } from "../vec.js";

// How an anatomy layer is written down and placed on a body. Each layer is a
// list of parts; a part is a bone's worth of shapes (ellipsoids, round cones,
// rounded boxes, smooth chains) in that bone's frame, in metres, measured on
// the reference figure. Placing a layer on a solved skeleton stretches every
// part along its bone to the body's segment length and scales its girth with
// the body, so the same anatomy fits any body in any pose.

/** The bones a part can hang from. Sided bones exist once per side. */
export type BoneName = "torso" | "pelvis" | "lumbar" | "neck" | "head" | "scap" | "upper" | "fore" | "hand" | "thigh" | "shin" | "foot";

const SIDED = new Set<BoneName>(["scap", "upper", "fore", "hand", "thigh", "shin", "foot"]);

/** What a shape is made of, for colouring a layer and telling its tissues apart. */
export type Tissue = "bone" | "cartilage" | "disc" | "tooth" | "muscle" | "tendon";
export const TISSUES: Tissue[] = ["bone", "cartilage", "disc", "tooth", "muscle", "tendon"];

/** A point in the part's own bone, or in another bone of the same side; on the upper arm `swing` leaves out the arm's turn about its own length. */
export type Pt = V3 | { bone: BoneName; p: V3; swing?: boolean };

interface Common {
  /** Smooth-union radius, metres. */
  k?: number;
  sub?: boolean;
  tissue?: Tissue;
  /** Central bones only: also add the mirror image (x → -x). */
  mirror?: boolean;
}

/** Ellipsoid and box axes: turned by `rot` (degrees about x, then y, then z), or given outright. */
interface Turn {
  rot?: V3;
  axes?: [V3, V3, V3];
}

export type Shape =
  | (Common & Turn & { e: [c: V3, r: V3] })
  | (Common & Turn & { box: [c: V3, half: V3, round: number] })
  | (Common & { cone: [a: Pt, b: Pt, ra: number, rb: number] })
  | (Common & { chain: Pt[]; r: [number, number]; steps?: number })
  | (Common & { sheet: Pt[][]; t: number[][]; steps?: number; closed?: boolean; sinew?: number[][] })
  | (Common & { belly: Pt[]; w: number[]; t: number[]; about: [Pt, Pt]; curl?: number; steps?: number; sinew?: number[]; ends?: [number, number]; cord?: [number, number]; taper?: [number, number] });


/** Ellipsoid at `c` with semi-axes `r`, turned by `rot` (degrees about x, then y, then z). */
export const E = (c: V3, r: V3, o: Common & Turn = {}): Shape => ({ e: [c, r], ...o });
/** Rounded box. */
export const B = (c: V3, half: V3, round: number, o: Common & Turn = {}): Shape => ({ box: [c, half, round], ...o });
/**
 * A flat plate from `a` to `b`, `w` wide and `t` thick, facing `n`: a
 * flattened ellipsoid for the thin blades of bone (hip, shoulder blade).
 */
export function P(a: V3, b: V3, n: V3, w: number, t: number, o: Common = {}): Shape {
  const y = norm(sub(b, a));
  const z = norm(sub(n, mul(y, dot(n, y))));
  return { e: [mix(a, b, 0.5), [w, dist(a, b) / 2, t]], axes: [cross(y, z), y, z], ...o };
}
/** Round cone from `a` (radius `ra`) to `b` (radius `rb`). */
export const C = (a: Pt, b: Pt, ra: number, rb: number, o: Common = {}): Shape => ({ cone: [a, b, ra, rb], ...o });
/** A smooth curve through `pts` (Catmull–Rom), as round cones tapering from `r0` to `r1`. */
export const K = (pts: Pt[], r0: number, r1: number, o: Common & { steps?: number } = {}): Shape => ({ chain: pts, r: [r0, r1], ...o });
/**
 * A curved sheet through rows of points, each point with its half-thickness
 * `t`: rows run across the sheet and are splined (`steps` pieces per span,
 * round the loop when `closed`); neighbouring rows are joined by thick triangles.
 */
export const S = (rows: Pt[][], t: number[][], o: Common & { steps?: number; closed?: boolean; sinew?: number[][] } = {}): Shape => ({ sheet: rows, t, ...o });
/**
 * A muscle's belly along `path` (its mid-surface, origin to insertion), `w`
 * half as wide and `t` half as thick at each point, elliptical across and
 * curled round the bone whose axis is `about` by `curl` of its half-width.
 * `ends` is how much of the path, from each end, is tendon: the belly
 * narrows into a cord `cord` (half-width, half-thickness) there, over
 * `taper` of its length at each end (a tenth unless given); its red fibre
 * runs down into the taper, as fibres end obliquely on a tendon. Laid out on
 * the posed body, so it follows the bones its points hang from.
 */
export const F = (path: Pt[], w: number[], t: number[], about: [Pt, Pt], o: Common & { curl?: number; steps?: number; sinew?: number[]; ends?: [number, number]; cord?: [number, number]; taper?: [number, number] } = {}): Shape => ({
  belly: path,
  w,
  t,
  about,
  tissue: "muscle",
  ...o,
});
/** Mirrored: the shape and its mirror image across the midline. */
export const M = (s: Shape): Shape => ({ ...s, mirror: true });

/** Parts with their muscles thinner or thicker: `upper` times the thickness above the pelvis, `lower` below; sheets and bellies only, on the same lines. */
export function builtLike(parts: readonly Part[], upper: number, lower: number): Part[] {
  const legs = new Set<BoneName>(["pelvis", "thigh", "shin", "foot"]);
  return parts.map((part) => {
    const b = legs.has(part.bone) ? lower : upper;
    return {
      ...part,
      shapes: part.shapes.map((s): Shape => ("sheet" in s ? { ...s, t: s.t.map((r) => r.map((x) => x * b)) } : "belly" in s ? { ...s, w: s.w.map((x) => x * Math.sqrt(b)), t: s.t.map((x) => x * b) } : s)),
    };
  });
}

export interface Part {
  bone: BoneName;
  shapes: Shape[];
  /** Named parts (muscles) are told apart once placed; `group` is the muscle group they light up for. */
  name?: string;
  group?: Muscle;
}

/** A named point on the body, in a bone's frame: anatomical landmarks, and later the places devices touch. */
export interface Landmark {
  bone: BoneName;
  p: V3;
  /** Exists on both sides (`<name>L`, `<name>R`): sided bones always, central bones when set. */
  sided?: boolean;
}

/** A layer placed on a body: its shapes in world space, and per shape (by `tag`) its tissue and bone. */
export interface Placed {
  prims: Prim[];
  tissue: Tissue[];
  /** The frame of the part's bone. */
  bone: number[];
  /** The frame of the bone the shape's nearest authored point hangs from: along a muscle, the bones it spans in turn. */
  follows: number[];
  /** Which placed part (`parts`) the shape belongs to. */
  part: number[];
  /** The way the shape's fibres run, origin to insertion (unit): across a sheet's rows, along a belly or a chain. */
  fibre: V3[];
  /** How much of the shape is tendon rather than red fibre, 0 to 1: tendons 1, a belly's ends between. */
  sinew: number[];
  parts: { name: string; side: 0 | 1 | null; group?: Muscle }[];
}

/** How far down the forearm's content the wrist is (the radial styloid's level): bone above it, hand below. */
const WRIST = JOINT_CONTENT.wrist;

/** A point written in a bone's frame on the reference figure, stretched to `body` (still in the bone's frame, before any side flip). */
function stretched(bone: BoneName, body: Body, p: V3): V3 {
  const { s: k } = stretch(bone, body);
  // Past the wrist the forearm's frame holds hand: it moves with the stretched bones but keeps the hand's size.
  const y = bone === "fore" && p[1] > WRIST ? WRIST * k[1] + (p[1] - WRIST) * body.scale : p[1] * k[1];
  return [p[0] * k[0], y, p[2] * k[2]];
}

/** How a bone's shapes stretch on `body`: [x, y, z] against the reference, and the girth scale for radii. */
function stretch(bone: BoneName, body: Body): { s: V3; r: number } {
  const g = body.scale;
  const R = BODY;
  const long = (k: "torso" | "upperArm" | "forearm" | "thigh" | "shin"): V3 => [g, body[k] / R[k], g];
  switch (bone) {
    case "torso":
    case "lumbar":
      return { s: long("torso"), r: g };
    case "pelvis":
      return { s: [body.hipHalf / R.hipHalf, g, g], r: g };
    case "scap":
      return { s: [body.shoulderHalf / R.shoulderHalf, body.torso / R.torso, g], r: g };
    case "neck":
      return { s: [g, (body.neck + body.head) / (R.neck + R.head), g], r: g };
    case "head":
      return { s: [g, g, g], r: g };
    case "upper":
      return { s: long("upperArm"), r: g };
    case "fore":
      // The radius and ulna take the forearm's change in length; the hand beyond the wrist keeps its own size (see stretched).
      return { s: [g, foreStretch(body), g], r: g };
    case "hand":
      return { s: [g, g, g], r: g };
    case "thigh":
      return { s: long("thigh"), r: g };
    case "shin":
      return { s: long("shin"), r: g };
    case "foot":
      return { s: [g, body.foot / R.foot, body.ankle / R.ankle], r: g };
  }
}

/** Index of a bone's frame in `boneFrames`; sided bones by side (0 the figure's left). */
export function boneIndex(bone: BoneName, i: 0 | 1): number {
  const b = BONE[bone];
  return typeof b === "number" ? b : b[i];
}

/** Rotation matrix columns for `rot` degrees about x, then y, then z. */
function axesOf(rot: V3 | undefined): [V3, V3, V3] {
  if (!rot) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [a, b, c] = rot.map(rad);
  const rx = (v: V3): V3 => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];
  const ry = (v: V3): V3 => [v[0] * Math.cos(b) + v[2] * Math.sin(b), v[1], -v[0] * Math.sin(b) + v[2] * Math.cos(b)];
  const rz = (v: V3): V3 => [v[0] * Math.cos(c) - v[1] * Math.sin(c), v[0] * Math.sin(c) + v[1] * Math.cos(c), v[2]];
  const t = (v: V3) => rz(ry(rx(v)));
  return [t([1, 0, 0]), t([0, 1, 0]), t([0, 0, 1])];
}

const transpose = <T>(m: T[][]): T[][] => m[0].map((_, j) => m.map((row) => row[j]));
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Values splined like the points they belong to, kept positive. */
const splineOf = (v: number[], steps: number, closed = false): number[] => spline(v.map((x): V3 => [x, 0, 0]), steps, closed).map((p) => Math.max(p[0], 0.0004));

/** Catmull–Rom through `p`, `steps` pieces per span, ends included (round the loop and back to the start when `closed`). */
function spline(p: V3[], steps: number, closed = false): V3[] {
  if (p.length < 3) return p;
  const n = p.length;
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.min(n - 1, Math.max(0, i))]);
  const out: V3[] = [p[0]];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push(
        [0, 1, 2].map(
          (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3),
        ) as V3,
      );
    }
  }
  return out;
}

/** Places a layer's parts on a solved skeleton (and the body it was solved for). */
export function place(parts: readonly Part[], sk: Skeleton, body: Body = sk.body): Placed {
  const frames = boneFrames(sk);
  const out: Placed = { prims: [], tissue: [], bone: [], follows: [], part: [], parts: [], fibre: [], sinew: [] };
  for (const part of parts)
    for (const i of SIDED.has(part.bone) ? ([0, 1] as const) : ([0] as const)) {
      const instance = out.parts.length;
      out.parts.push({ name: part.name ?? part.bone, side: SIDED.has(part.bone) ? i : null, group: part.group });
      const own = boneIndex(part.bone, i);
      const f = frames[own];
      const { r: g } = stretch(part.bone, body);
      for (const s of part.shapes)
        for (const mirror of s.mirror ? [1, -1] : [1]) {
          // Central bones, and the shoulder blade (whose frame is the chest's), are written for the left side and flipped for the right; limb frames already face outward.
          const flipOf = (bone: BoneName) => mirror * (bone === "scap" || !SIDED.has(bone) ? sideSign(i) : 1);
          const flip = flipOf(part.bone);
          const boneOf = (q: Pt) => boneIndex(Array.isArray(q) ? part.bone : q.bone, i);
          const at = (q: Pt): V3 => {
            const [bone, p] = Array.isArray(q) ? [part.bone, q] : [q.bone, q.p];
            const l = stretched(bone, body, p);
            return world(!Array.isArray(q) && q.swing ? unturned(frames[boneIndex(bone, i)], frames[0], sideSign(i)) : frames[boneIndex(bone, i)], [l[0] * flipOf(bone), l[1], l[2]]);
          };
          const k = s.k ?? 0.006;
          const whole = s.tissue === "tendon" ? 1 : 0;
          const push = (prim: Prim, follows = own, fibre: V3 = f.y, sinew = whole) => {
            out.prims.push(prim);
            out.fibre.push(fibre);
            out.sinew.push(sinew);
            out.tissue.push(s.tissue === "muscle" && sinew >= 0.5 ? "tendon" : (s.tissue ?? "bone"));
            out.bone.push(own);
            out.follows.push(follows);
            out.part.push(instance);
          };
          const tag = () => out.prims.length;
          /** Thick triangles between splined rows; `t`, `sinew` and `bones` per authored point. */
          // `steps` pieces between rows, `wide` between the points of a row.
          const sheet = (pts: V3[][], t: number[][], sinew: number[][], bones: number[][], steps: number, closed = false, wide = steps) => {
            const along = pts.map((row) => spline(row, wide, closed));
            const rows = transpose(transpose(along).map((col) => spline(col, steps)));
            // Thickness is splined the same way, so a lens of a muscle stays round across.
            const grid = (v: number[][]) => transpose(transpose(v.map((row) => splineOf(row, wide, closed))).map((col) => splineOf(col, steps)));
            const ts = grid(t).map((row) => row.map((v) => v * g));
            const sw = grid(sinew).map((row) => row.map(clamp01));
            const near = (r: number, j: number) => bones[Math.min(bones.length - 1, Math.round(r / steps))][Math.round(j / wide) % bones[0].length];
            for (let r = 0; r < rows.length - 1; r++)
              for (let j = 0; j < rows[r].length - 1; j++) {
                const [a, b, c, d] = [rows[r][j], rows[r][j + 1], rows[r + 1][j], rows[r + 1][j + 1]];
                const [ta, tb, tc, td] = [ts[r][j], ts[r][j + 1], ts[r + 1][j], ts[r + 1][j + 1]];
                const fibre = norm(sub(add(c, d), add(a, b)));
                const [sa, sb, sc, sd] = [sw[r][j], sw[r][j + 1], sw[r + 1][j], sw[r + 1][j + 1]];
                // Only the first triangle blends with what came before; the rest barely blend, or every shared edge swells into a seam.
                push({ kind: 3, a, b, c: d, t: [ta, tb, td], k: r || j ? 1e-5 : k, sub: s.sub, tag: tag() }, near(r, j), fibre, (sa + sb + sd) / 3);
                push({ kind: 3, a, b: d, c, t: [ta, td, tc], k: 1e-5, sub: s.sub, tag: tag() }, near(r, j), fibre, (sa + sd + sc) / 3);
              }
          };
          if ("e" in s || "box" in s) {
            const local = (s.axes ?? axesOf(s.rot)).map((a): V3 => [a[0] * flip, a[1], a[2]]);
            const ax = local.map((a) => add(add(mul(f.x, a[0]), mul(f.y, a[1])), mul(f.z, a[2]))) as [V3, V3, V3];
            const c = "e" in s ? s.e[0] : s.box[0];
            if ("e" in s) push({ kind: 0, c: at(c), r: mul(s.e[1], g), ax, k, sub: s.sub, tag: tag() });
            else push({ kind: 2, c: at(c), h: mul(s.box[1], g), ax, round: s.box[2] * g, k, sub: s.sub, tag: tag() });
          } else if ("cone" in s) {
            const [a, b, ra, rb] = s.cone;
            push({ kind: 1, a: at(a), b: at(b), ra: ra * g, rb: rb * g, k, sub: s.sub, tag: tag() }, boneOf(a), norm(sub(at(b), at(a))));
          } else if ("sheet" in s) {
            sheet(s.sheet.map((row) => row.map(at)), s.t, s.sinew ?? s.t.map((row) => row.map(() => whole)), s.sheet.map((row) => row.map(boneOf)), s.steps ?? 3, s.closed);
          } else if ("belly" in s) {
            // Splined along first, so the tendons at its ends lie on the curve.
            const steps = s.steps ?? 3;
            const pts = spline(s.belly.map(at), steps);
            const bones = pts.map((_, j) => boneOf(s.belly[Math.round(j / steps)]));
            const own = splineOf(s.sinew ?? s.belly.map(() => whole), steps).map(clamp01);
            let len = [0];
            for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + dist(pts[j - 1], pts[j]));
            len = len.map((l) => l / len[len.length - 1]);
            // The ends: tendon up to `ends` of the way in, the belly swelling out of it over the next `taper` (a tenth unless given), red after the first tenth.
            const [e0, e1] = s.ends ?? [0, 0];
            const [l0, l1] = s.taper ?? [0.1, 0.1];
            const into = (f: number, e: number, l: number) => (e > 0 ? 1 - smooth((f - e) / l) : 0);
            const cordOf = len.map((f) => Math.max(into(f, e0, l0), into(1 - f, e1, l1)));
            const tendonOf = len.map((f) => Math.max(into(f, e0, 0.1), into(1 - f, e1, 0.1)));
            const [cw, ct] = s.cord ?? [0.0045, 0.0035];
            const W = splineOf(s.w, steps).map((w, j) => w + (Math.min(w, cw) - w) * cordOf[j]);
            const H = splineOf(s.t, steps).map((h, j) => h + (Math.min(h, ct) - h) * cordOf[j]);
            // Laid across the posed path: sideways is square to the path and to the way in to the bone's axis.
            const [a0, a1] = s.about.map(at);
            const axis = norm(sub(a1, a0));
            const U = [-1, -0.5, 0, 0.5, 1];
            // Elliptical across: the edges are rounded off (the ellipse's own end radius, h²/w) rather than drawn to a knife-edge.
            const edge = W.map((w, n) => Math.min(H[n], (H[n] * H[n]) / w, 0.6 * w));
            const xs = W.map((w, n) => U.map((u) => u * (w - edge[n])));
            const rows = pts.map((p, n) => {
              const along = norm(sub(pts[Math.min(n + 1, pts.length - 1)], pts[Math.max(n - 1, 0)]));
              const inward = norm(sub(add(a0, mul(axis, dot(sub(p, a0), axis))), p));
              const side = norm(cross(along, inward));
              return xs[n].map((x) => add(p, add(mul(side, x * g), mul(inward, (x * x * g * (s.curl ?? 0.35)) / W[n]))));
            });
            // Never so thin at the edges that they break up when meshed.
            const t = H.map((h, n) => xs[n].map((x, i) => Math.max(i % 4 ? h * Math.sqrt(1 - (x / W[n]) ** 2) : edge[n], Math.min(h, 0.0035))));
            const sinew = own.map((v, n) => U.map(() => Math.max(v, tendonOf[n])));
            // Five points across an ellipse need little more between them; the rows are splined already.
            sheet(rows, t, sinew, bones.map((b) => U.map(() => b)), 1, false, 1);
          } else {
            const pts = spline(s.chain.map(at), s.steps ?? 3);
            const steps = s.steps ?? 3;
            const [r0, r1] = s.r;
            for (let j = 0; j < pts.length - 1; j++) {
              const ra = r0 + ((r1 - r0) * j) / (pts.length - 1);
              const rb = r0 + ((r1 - r0) * (j + 1)) / (pts.length - 1);
              // Only the first piece blends at full k; the rest barely, or every joint along the curve swells into a bead.
              push({ kind: 1, a: pts[j], b: pts[j + 1], ra: ra * g, rb: rb * g, k: j ? Math.min(k, 0.001) : k, sub: s.sub, tag: tag() }, boneOf(s.chain[Math.round(j / steps)]), norm(sub(pts[j + 1], pts[j])));
            }
          }
        }
    }
  return out;
}

/**
 * Skin weights for a mesh of some of a placed layer's shapes (`prims`, as
 * meshed): per vertex the bone frame of the nearest shape and the nearest
 * other bone's, blended over `blend` metres so a muscle that crosses a joint
 * bends with it instead of tearing. Four influences per vertex, two used.
 */
export function skinOf(layer: Placed, prims: readonly Prim[], mesh: SurfaceMesh, blend = 0.03): { index: Uint16Array; weight: Float32Array } {
  const n = mesh.position.length / 3;
  const index = new Uint16Array(n * 4);
  const weight = new Float32Array(n * 4);
  const p = mesh.position;
  for (let v = 0; v < n; v++) {
    const near = new Map<number, number>();
    for (const i of mesh.near(v)) {
      const s = prims[i];
      if (s.sub) continue;
      const bone = layer.follows[s.tag];
      near.set(bone, Math.min(near.get(bone) ?? Infinity, primDist(s, p[v * 3], p[v * 3 + 1], p[v * 3 + 2])));
    }
    const [[a, da], [b, db] = [a, Infinity]] = [...near].sort((x, y) => x[1] - y[1]);
    const w = 0.5 + 0.5 * Math.min(1, Math.max(0, (db - da) / blend));
    index.set([a, b, 0, 0], v * 4);
    weight.set([w, 1 - w, 0, 0], v * 4);
  }
  return { index, weight };
}

/**
 * Per vertex of a mesh of some of a placed layer's shapes (`prims`, as
 * meshed), the way the nearest shape's fibres run, three numbers a vertex,
 * for drawing a muscle's grain.
 */
export function fibresOf(layer: Placed, prims: readonly Prim[], mesh: SurfaceMesh): Float32Array {
  const p = mesh.position;
  const out = new Float32Array(p.length);
  for (let v = 0; v < p.length / 3; v++) {
    let best = Infinity;
    for (const i of mesh.near(v)) {
      const s = prims[i];
      if (s.sub) continue;
      const d = primDist(s, p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
      if (d < best) {
        best = d;
        out.set(layer.fibre[s.tag], v * 3);
      }
    }
  }
  return out;
}

/**
 * Per vertex of a mesh of some of a placed layer's shapes (`prims`, as
 * meshed), how much is tendon (0 to 1): the shapes' `sinew`, blended over
 * `blend` metres between neighbours so a belly runs smoothly into its tendon.
 * The junction is sharpened, as in life: a shape a quarter tendon still looks
 * red, and one three-quarters tendon looks white.
 */
export function sinewOf(layer: Placed, prims: readonly Prim[], mesh: SurfaceMesh, blend = 0.002): Float32Array {
  const p = mesh.position;
  const out = new Float32Array(p.length / 3);
  for (let v = 0; v < out.length; v++) {
    const near: [number, number][] = [];
    for (const i of mesh.near(v)) {
      const s = prims[i];
      if (!s.sub) near.push([primDist(s, p[v * 3], p[v * 3 + 1], p[v * 3 + 2]), layer.sinew[s.tag]]);
    }
    const best = Math.min(...near.map(([d]) => d));
    let [sum, all] = [0, 0];
    for (const [d, x] of near) {
      const w = Math.exp(-(d - best) / blend);
      [sum, all] = [sum + w * x, all + w];
    }
    out[v] = all ? smooth((sum / all - 0.25) / 0.45) : 0;
  }
  return out;
}

/**
 * The upper arm's frame without its turn about its own length: x out and z
 * forward on the chest with the arm hanging, carried to where the arm points
 * by the shortest way from 45° out to the side (so the pose it cannot be told
 * in, the arm across and up behind the neck, is one no shoulder reaches).
 */
function unturned(arm: BoneFrame, chest: BoneFrame, side: number): BoneFrame {
  const [c, s] = [Math.SQRT1_2, Math.SQRT1_2 * side];
  const y0 = add(mul(chest.y, -c), mul(chest.x, s));
  const x0 = add(mul(chest.x, c * side), mul(chest.y, c));
  const v = cross(y0, arm.y);
  const q = Math.max(1 + dot(y0, arm.y), 1e-3);
  const turn = (a: V3): V3 => norm(add(add(mul(a, q - 1), cross(v, a)), mul(v, dot(v, a) / q)));
  return { o: arm.o, x: turn(x0), y: arm.y, z: turn(chest.z) };
}

const world = (f: BoneFrame, p: V3): V3 => add(f.o, add(add(mul(f.x, p[0]), mul(f.y, p[1])), mul(f.z, p[2])));

/** Whether a bone exists once per side. */
export const isSidedBone = (bone: BoneName): boolean => SIDED.has(bone);

/** Central bones and the shoulder blade share one frame per side, so their right-side points mirror x. */
const flipOf = (bone: BoneName, side: 0 | 1): number => ((bone === "scap" || !SIDED.has(bone)) && side === 1 ? -1 : 1);

/** A point written in a bone's frame on the reference figure, in world space on `body` (stretched with the bone). */
export function onBone(frames: readonly BoneFrame[], bone: BoneName, side: 0 | 1, p: V3, body: Body): V3 {
  const q = stretched(bone, body, p);
  return world(frames[boneIndex(bone, side)], [q[0] * flipOf(bone, side), q[1], q[2]]);
}

/** A direction written in a bone's frame, in world space (unit; not stretched). */
export function alongBone(frames: readonly BoneFrame[], bone: BoneName, side: 0 | 1, d: V3): V3 {
  const f = frames[boneIndex(bone, side)];
  return norm(add(add(mul(f.x, d[0] * flipOf(bone, side)), mul(f.y, d[1])), mul(f.z, d[2])));
}

/** Where each landmark is on a solved skeleton, by name (sided ones as `<name>L` / `<name>R`, L the figure's left). */
export function landmarks(marks: Readonly<Record<string, Landmark>>, sk: Skeleton, body: Body = sk.body): Record<string, V3> {
  const frames = boneFrames(sk);
  const out: Record<string, V3> = {};
  for (const [name, m] of Object.entries(marks)) {
    const sides = SIDED.has(m.bone) || m.sided ? ([0, 1] as const) : ([0] as const);
    for (const i of sides) out[sides.length > 1 ? `${name}${i === 0 ? "L" : "R"}` : name] = onBone(frames, m.bone, i, m.p, body);
  }
  return out;
}
