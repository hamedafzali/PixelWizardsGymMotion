import type { Body } from "../body.js";
import type { Skeleton } from "../rig.js";
import type { V3 } from "../types.js";
import { landmarks, place, type Part, type Placed } from "./layer.js";
import { MUSCULATURE } from "./muscles.js";
import { SKELETAL_LANDMARKS, SKELETON } from "./skeleton.js";

// The body as anatomy, in layers from the inside out. Each layer is written
// once on the reference figure and placed on any body in any pose by the
// rig's bone frames. Built so far: the skeleton and the muscles on it.

export type LayerName = "skeleton" | "muscles";

export const LAYERS: Record<LayerName, readonly Part[]> = { skeleton: SKELETON, muscles: MUSCULATURE };

/** A layer's shapes on a solved skeleton, in world space, ready to mesh (meshField). */
export function layerOf(name: LayerName, sk: Skeleton, body: Body = sk.body): Placed {
  return place(LAYERS[name], sk, body);
}

/** Every anatomical landmark on a solved skeleton, world space, by name. */
export function landmarksOf(sk: Skeleton, body: Body = sk.body): Record<string, V3> {
  return landmarks(SKELETAL_LANDMARKS, sk, body);
}

export { CLOSE, envelopeOf, FAT, SHARP, SOFT, type Envelope, type EnvelopeOptions } from "./envelope.js";
export { MUSCULATURE } from "./muscles.js";
export { SKELETAL_LANDMARKS, SKELETON } from "./skeleton.js";
export { F, K, S, fibresOf, sinewOf, skinOf, TISSUES, type BoneName, type Landmark, type Part, type Placed, type Shape, type Tissue } from "./layer.js";
