// The validation library (DESIGN.md §11): one module per category, shared by
// the tests, the viewer and the gate scripts. A gate passes only if all five pass.
export { drift, meshCheck, mirrorError, sameTopology, signedVolume, type Arity, type Faces, type MeshCheck, type Positions } from "./mesh.js";
export { encloses, girth, perimeter, ringArea, section, type Crossing } from "./section.js";
export { dependents, outside, zScores } from "./anthropometry.js";
export { recordProblems, sectionArea } from "./anatomy.js";
export { CHECKLIST, checklistTable, SHEET_FRAMES, SHEET_REGIONS, VIEWS, type SheetRegion, type View } from "./visual.js";
export { momentArm, pathLength, strain, volumeChange, worst } from "./motion.js";
export { attachmentReach, boneDepth, boneDepthOutsideEntheses, continuity, fibreExcess, overlap, ringsOf, Solid, TAPER_LIMIT, type Continuity, type Depth, type Overlap, type Rings } from "./muscles.js";
export { ENTHESIS_CAP_LIMIT, ENTHESIS_EXCEPTIONS, ENTHESIS_RADIUS, type EnthesisCause, type EnthesisException } from "./entheses.js";
export { THICKNESS_REFERENCES, thicknessAt, thicknessLimit, type Thickness, type ThicknessReference } from "./thickness.js";
export { BACKWARD_LIMIT, foldsOf, ringCrosses, selfIntersections, SMALL, TWIST_LIMIT, type Folds } from "./folds.js";
export { BONE_LIMIT, boneCrossing, type BoneCrossing, type BoneHit, type BoneNames } from "./bone.js";
export { builtBy, muscleReport, overlapPairs, OVERLAP_LIMIT, REACH_LIMIT, SHEET_IDS, VOLUME_TOLERANCE, type BuiltBy, type MuscleReport, type OverlapPair } from "./report.js";
