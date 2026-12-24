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
export { builtLike, F, K, S, fibresOf, sinewOf, skinOf, TISSUES, type BoneName, type Landmark, type Part, type Placed, type Shape, type Tissue } from "./layer.js";

// Reference data (DESIGN.md §5, §8, §9): sources, populations and landmarks.
export { depthOf, LANDMARKS, landmarkPositions, namesOf, type BonyLandmark, type ConstructedLandmark, type Construction, type DepthModel, type LandmarkDef, type LandmarkType, type SoftTissue, type SurfaceLandmark } from "./reference/landmarks.js";
export { ANSUR2 } from "./reference/populations/ansur2.js";
export { MEASURE_IDS, MEASURES, type Measure, type MeasureId, type MeasureKind } from "./reference/populations/measures.js";
export { resolve as resolveMeasures, type Conditional, type Population, type PopulationId } from "./reference/populations/population.js";
export { REGIONS, SCHEMA_VERSION, type Cite, type Q, type Region, type Sex, type StructureKind, type StructureRecord, type Unit } from "./reference/schema.js";
export { citeProblems, coverage, REGISTRY, registryProblems, SOURCES, type Source, type SourceId, type SourceUse } from "./reference/sources.js";
// Muscle records and compartments (DESIGN.md §3, §4.4), as data: no geometry yet.
export { MUSCLE_LIST, MUSCLES as MUSCLE_RECORDS, type Action, type Architecture, type ArchitectureNumbers, type At, type Attachment, type CompartmentId, type Dof, type JointId, type MuscleId, type MusclePart, type MuscleRecord, type Relation, type Tendon } from "./reference/muscles/index.js";
export { COMPARTMENT_LIST, COMPARTMENTS, type CompartmentRecord } from "./reference/compartments.js";
export { atProblems, attachmentBoneOffset, attachmentPoints, attachmentsOf, refPoint } from "./muscle/attachments.js";
export { ACROSS, ALONG, fieldsOf, groupVolume, referenceVolume, remeasure, settle, slabVolumes, type FieldOptions, type MuscleField, type Span } from "./muscle/fascicles.js";
export { DEEPER, deeperCycle, sheetOrder, type DeeperNeighbour, type SheetDeps } from "./muscle/deeper.js";
export { buildOrder, fieldsInOrder, meshOf, musclesOf, obstacleOf, type MuscleMesh, type MusclesOptions } from "./muscle/mesh.js";
export { Obstacles } from "./muscle/obstacles.js";
export { hipSegmentsOf, inSegment, packSegment, segmentsOf, type PlaneReport, type Segment } from "./muscle/pack.js";
export { anthropometricPose, FITTED, fitSkeleton, fittingPose, MEASURED_AS, measuresOf, type FitSpec, type SkeletonFit } from "./fit.js";
export { encodeTemplate, parseTemplate, quadNeighbours, quadNormals, quadTriangles, TEMPLATE_FORMAT, vertexAt, type Template, type TemplateHeader } from "./template.js";
export * from "./validate/index.js";
export { fasciaOf, meshReport, type Fascia, type FasciaOptions } from "./fascia.js";
// Fat (DESIGN.md §7.5): depots as data, and the thickness field built on them. Opt-in; nothing existing calls it.
export { ADIPOSITY_GROWTH, BACKGROUND, DEEP_PADS, DEPOT_LIST, DEPOTS, FAT_STRUCTURES, SKINFOLD_TO_SUBCUTANEOUS, THIN, THIN_LIST, VISCERAL, type DeepPadRecord, type DepotRecord, type FatMaterial, type FatPlace, type FatPoint, type ThinAreaRecord, type VisceralRecord } from "./reference/fat.js";
export { fatDetail, fatFieldOf, fatThickness, padsOf, subcutaneousVolume, visceralPush, visceralVolume, type FatDetail, type FatField, type FatOptions, type PadPlacement } from "./fat.js";
export { weightFieldOf, type WeightField, type WeightFieldOptions, type WeightSample } from "./skin/weights.js";
// The skin-fit spike (DESIGN.md §6.2 steps 1–2, §6.4): opt-in, reached only through these.
export { fitTemplate, FIT_DEFAULTS, regionsOf, type FitMap, type FitOptions, type FitReport, type FitResult, type StageReport, type Summary } from "./skin/fit.js";
export { align, bonesOf, distanceWeights, type BoneWeights, type FitBone, type WeightSource } from "./skin/align.js";
export { Guard, INVERT_BELOW, REGION_LIST, STRETCH_LIMITS, type Distortion } from "./skin/safeguards.js";
export { envelopeTarget, MeshTarget, type TargetHit, type TargetSurface } from "./skin/target.js";
export { Bvh } from "./skin/bvh.js";
export { thinPlate } from "./skin/warp.js";
