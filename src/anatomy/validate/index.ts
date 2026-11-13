// The validation library (DESIGN.md §11): one module per category, shared by
// the tests, the viewer and the gate scripts. A gate passes only if all five pass.
export { drift, meshCheck, mirrorError, sameTopology, signedVolume, type Arity, type Faces, type MeshCheck, type Positions } from "./mesh.js";
export { encloses, girth, perimeter, ringArea, section, type Crossing } from "./section.js";
export { dependents, outside, zScores } from "./anthropometry.js";
export { recordProblems, sectionArea } from "./anatomy.js";
export { CHECKLIST, checklistTable, SHEET_FRAMES, SHEET_REGIONS, VIEWS, type SheetRegion, type View } from "./visual.js";
export { momentArm, pathLength, strain, volumeChange, worst } from "./motion.js";
