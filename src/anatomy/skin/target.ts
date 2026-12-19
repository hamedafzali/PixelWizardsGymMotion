import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { envelopeOf, type EnvelopeOptions } from "../envelope.js";
import { Bvh } from "./bvh.js";

// The surface the template is fitted to (DESIGN.md §6.2 "target surface S"),
// behind one interface: the closest point on it, the outward normal there,
// and the signed distance (positive outside). The real target (the fascia
// offset by the fat field, plus skin) will implement the same interface; for
// the spike, today's voxel skin (envelopeOf) stands in for it.

export interface TargetHit {
  point: V3;
  /** Unit outward normal at the point. */
  normal: V3;
  /** Distance from the query to `point`, metres; negative when the query is inside the surface. */
  signed: number;
}

export interface TargetSurface {
  /** The nearest point on the surface within `max` metres of `p`, or null. */
  closest(p: V3, max?: number): TargetHit | null;
}

/** A triangle mesh with vertex normals as a target. The sign comes from the interpolated normal at the closest point. */
export class MeshTarget implements TargetSurface {
  private readonly bvh: Bvh;
  constructor(private readonly position: ArrayLike<number>, private readonly normal: ArrayLike<number>, index: ArrayLike<number>) {
    this.bvh = new Bvh({ pos: position, idx: index });
  }

  closest(p: V3, max = Infinity): TargetHit | null {
    const h = this.bvh.nearest(p[0], p[1], p[2], max);
    if (!h) return null;
    const idx = this.bvh.t.idx, n = this.normal;
    const a = idx[3 * h.tri], b = idx[3 * h.tri + 1], c = idx[3 * h.tri + 2];
    const nn: V3 = [0, 0, 0];
    for (let k = 0; k < 3; k++) nn[k] = n[3 * a + k] * h.bary[0] + n[3 * b + k] * h.bary[1] + n[3 * c + k] * h.bary[2];
    const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    nn[0] /= l; nn[1] /= l; nn[2] /= l;
    const d = Math.sqrt(h.d2);
    const out = (p[0] - h.q[0]) * nn[0] + (p[1] - h.q[1]) * nn[1] + (p[2] - h.q[2]) * nn[2] < 0;
    return { point: h.q, normal: nn, signed: out ? -d : d };
  }
}

/** Today's skin (envelopeOf) as the stand-in target. Building it is the expensive part (voxel grid); the BVH is cheap beside it. */
export function envelopeTarget(sk: Skeleton, o?: EnvelopeOptions): MeshTarget {
  const e = envelopeOf(sk, o);
  return new MeshTarget(e.position, e.normal, e.index);
}
