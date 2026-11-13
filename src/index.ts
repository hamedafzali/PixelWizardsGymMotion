// pixelwizards-gym-motion — core. Pure data and maths, no dependencies:
// exercise catalog → movement pattern → key poses → timeline → solved skeleton.
// Draw the skeleton yourself, or use the three.js renderer in `/three`.

export * from "./types.js";
export { MUSCLES, highlightFor, type Highlight, type Level } from "./muscles.js";
export { musclesFor, type Targets } from "./targets.js";
export { MOTIONS, MACHINE, DEVICE, EXERCISE_IDS, motionSpecFor, resolveMotion } from "./catalog.js";
export { buildMotion, PATTERN_IDS } from "./patterns.js";
export { retarget, supportOf } from "./retarget.js";
export { solve, anchorPoint, BODY, frameOf, KNEE_FLOOR, type Skeleton } from "./rig.js";
export { bodyOf, JOINTS, REFERENCE_HEIGHT, type Body, type BodySpec, type Joint, type JointAxis, type JointName, type Segments } from "./body.js";
export { DEVICES, deviceMotion, deviceParts, fitDevice, poseIn, type Device, type DeviceName, type Fit, type Lever, type Surface } from "./device.js";
export { goalResiduals, solveBody, type Goal, type Problem } from "./solver.js";
export { ANSUR2, COMPARTMENTS, MUSCLE_RECORDS, envelopeOf, FAT, fitSkeleton, LANDMARKS, landmarkPositions, landmarksOf, layerOf, LAYERS, SOURCES, MUSCULATURE, SKELETAL_LANDMARKS, SKELETON, fibresOf, sinewOf, skinOf, TISSUES, type BoneName, type Landmark, type LayerName, type Part, type Placed, type Shape, type Tissue } from "./anatomy/index.js";
export { meshField, occlusion, primDist, type Prim, type SurfaceMesh } from "./sdf.js";
export { siteOf, sitesOf, SITE_NAMES, type Site, type SiteName } from "./sites.js";
export { sample, cycleLength, peakTime, lerpPose, type Frame } from "./timeline.js";
export { phasesOf, checkPhases, positionsOf, withTempo, TEMPO_PHASES, type ResolvedPhase } from "./phases.js";
export { Spring, type SpringSpec } from "./spring.js";
export { auditMotion, centreOfMass, jointAngles, RANGES, AUDIT_KEYS, AUDIT_NOTICE, type AuditResult, type JointAngles } from "./audit.js";
