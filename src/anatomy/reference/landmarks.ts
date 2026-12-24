import type { Body } from "../../body.js";
import { boneFrames, type BoneFrame } from "../../frames.js";
import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { add, dist, mix, mul, norm, sub } from "../../vec.js";
import { alongBone, boneIndex, isSidedBone, onBone, type BoneName } from "../layer.js";
import { SKELETAL_LANDMARKS } from "../skeleton.js";
import type { Cite, Q, Region, Sex, StructureRecord } from "./schema.js";
import type { SourceId } from "./sources.js";

// The anatomical landmark system (DESIGN.md §5): the link between bones,
// muscles, skin and measurements. Three types:
//   bony         a point on a bone, in the bone's frame, with its outward surface normal;
//   surface      a bony landmark pushed out along that normal by a soft-tissue depth that
//                depends on sex, adiposity and muscularity; or a skin feature (nipple,
//                navel…) whose position comes from the template mesh map (§6);
//   constructed  derived from others: a midpoint, a joint centre, a rule from the literature.
// (`kind` is "landmark" for all of them, as for every structure record; `type` says which.)
//
// Definitions are paraphrased from ISAK, the ANSUR II measurer's handbook and
// Gray's Anatomy, and cited. Positions on our skeleton are our own placements:
// each bony point was put on the reference skeleton's bone surface by
// scripts/anatomy/snap-landmarks.mjs. Soft-tissue depths are estimates until
// they are read against their sources; every one says so.

export type LandmarkType = "bony" | "surface" | "constructed";

interface LandmarkBase extends StructureRecord {
  kind: "landmark";
  type: LandmarkType;
  /** Exists on each side, as `<id>L` and `<id>R` (L the figure's left). */
  sided: boolean;
  /** The palpation or anthropometric definition, in words. */
  definition: string;
  /** Metres: how far a generated body's landmark may be from its target. */
  tolerance: number;
}

export interface BonyLandmark extends LandmarkBase {
  type: "bony";
  bone: BoneName;
  /** On the reference figure, in the bone's frame (left side for sided bones); stretches with the bone. */
  p: V3;
  /** Outward bone-surface normal at `p`, in the bone's frame: the direction its surface landmark lies in. */
  n: V3;
  /** Where `p` came from (`cite` is the definition's source). */
  at: Cite[];
}

/** Soft-tissue depth over a bony landmark: a base on an average adult, plus metres per SD of adiposity and of muscularity, plus the female difference. */
export interface DepthModel {
  base: Q;
  perAdiposity: number;
  perMuscularity?: number;
  female?: number;
}

export type SurfaceLandmark = LandmarkBase & { type: "surface" } & ({ of: string; depth: DepthModel; template?: undefined } | { template: true; of?: undefined; depth?: undefined });

/** How a constructed landmark is made from others. */
export type Construction =
  | { mid: [string, string] }
  /** A rig joint centre: the origin of a bone's frame. */
  | { joint: BoneName }
  /** Bell et al. 1990: from the ASIS midpoint, by the inter-ASIS distance W: lateral, inferior and posterior fractions of W. */
  | { asisRule: { lateral: number; inferior: number; posterior: number } };

export interface ConstructedLandmark extends LandmarkBase {
  type: "constructed";
  rule: Construction;
}

export type LandmarkDef = BonyLandmark | SurfaceLandmark | ConstructedLandmark;

const SINCE = 1;
/** Layers within a region: bone deepest, skin outermost (muscle records sit between). */
const BONE_LAYER = 0, SKIN_LAYER = 10;

const PLACED: Cite[] = [{ src: "authored", basis: "estimated", note: "placed on the reference skeleton's bone surface at the described feature (scripts/anatomy/snap-landmarks.mjs)" }];
const definedBy = (src: SourceId): Cite[] => [{ src, basis: "derived", note: "definition paraphrased" }];

const LANDMARK_LIST: LandmarkDef[] = [];

/** A bony landmark. Points on central bones off the midline (x ≠ 0) are sided. */
function bony(id: string, region: Region, bone: BoneName, p: V3, n: V3, definition: string, src: SourceId, o: { approx?: string; tolerance?: number } = {}): void {
  const sided = isSidedBone(bone) || Math.abs(p[0]) > 0.003;
  LANDMARK_LIST.push({ id, kind: "landmark", type: "bony", region, layer: BONE_LAYER, sided, bone, p, n: norm(n), definition, tolerance: o.tolerance ?? 0.005, cite: definedBy(src), at: PLACED, since: SINCE, ...(o.approx ? { approx: o.approx } : {}) });
}

/** One of the skeleton's own landmarks (SKELETAL_LANDMARKS), which stay the single source of its position. */
function kept(id: string, region: Region, n: V3, definition: string, src: SourceId, approx?: string): void {
  const m = SKELETAL_LANDMARKS[id];
  bony(id, region, m.bone, m.p, n, definition, src, { approx });
  const last = LANDMARK_LIST[LANDMARK_LIST.length - 1];
  last.sided = isSidedBone(m.bone) || !!m.sided;
}

// ---- Bony: the skeleton's 34 ----------------------------------------------

kept("vertex", "head", [0, 1, 0], "Highest point of the skull in the midline, the head in the Frankfurt plane.", "ansur2-handbook");
kept("glabella", "head", [0, -0.19, 0.98], "Most anterior point of the frontal bone between the brow ridges, in the midline.", "ansur2-handbook");
kept("nasion", "head", [0, 0.38, 0.92], "Midpoint of the frontonasal suture, at the root of the nose.", "ansur2-handbook", "about 2 mm inside the bone surface");
kept("menton", "head", [0, -0.51, -0.86], "Lowest point of the mandible in the midline.", "ansur2-handbook", "about 5 mm inside the bone surface");
kept("inion", "head", [0, -0.09, -1], "The external occipital protuberance, in the midline.", "grays-anatomy", "about 5 mm inside the bone surface");
kept("tragion", "head", [0.96, -0.22, 0.19], "Notch just above the tragus of the ear; on the skull, the region of porion beneath it.", "ansur2-handbook", "a soft-tissue point; the bony point here sits 3–4 mm off the skull");
kept("gonion", "head", [0.58, -0.39, -0.72], "Most lateral, inferior and posterior point of the angle of the mandible.", "ansur2-handbook");
kept("cervicale", "neck", [0, 0, -1], "Tip of the spinous process of the seventh cervical vertebra.", "ansur2-handbook");
kept("sternalNotch", "chest", [0, 0.6, 0.8], "Suprasternale: the jugular notch at the top of the manubrium, in the midline.", "isak", "about 4 mm off the bone surface");
kept("xiphoid", "chest", [0, -0.88, 0.48], "Tip of the xiphoid process.", "grays-anatomy");
kept("acromion", "shoulder", [0.96, 0, 0.27], "Acromiale: the most superior point of the lateral border of the acromion.", "isak");
kept("scapulaInferiorAngle", "back", [0, -0.78, -0.62], "Subscapulare: the lowest point of the inferior angle of the scapula.", "isak");
kept("lateralEpicondyle", "arm", [0.95, 0.3, 0], "Most lateral point of the lateral epicondyle of the humerus.", "grays-anatomy");
kept("medialEpicondyle", "arm", [-0.96, 0.3, 0], "Most medial point of the medial epicondyle of the humerus.", "grays-anatomy");
kept("olecranon", "forearm", [0.12, -0.85, -0.51], "Most posterior point of the olecranon of the ulna, the point of the elbow.", "grays-anatomy");
kept("radialStyloid", "forearm", [1, 0, 0], "Stylion: the most distal point of the styloid process of the radius.", "isak");
kept("ulnarStyloid", "forearm", [-0.86, 0.29, -0.43], "Most distal point of the styloid process of the ulna.", "grays-anatomy");
kept("iliacCrest", "pelvis", [0.2, 0.96, 0.19], "Iliocristale: the top of the iliac crest in the mid-axillary line.", "isak");
kept("asis", "pelvis", [0.39, 0.14, 0.91], "Iliospinale: the tip of the anterior superior iliac spine.", "isak");
kept("psis", "pelvis", [0, 0, -1], "The posterior superior iliac spine, beneath the sacral dimple.", "grays-anatomy");
kept("pubicSymphysis", "pelvis", [0, 0.62, 0.78], "Symphysion: the upper border of the pubic symphysis, in the midline.", "ansur2-handbook");
kept("ischialTuberosity", "pelvis", [-0.37, -0.55, -0.75], "Lowest, most posterior point of the ischial tuberosity, which bears the seated body.", "grays-anatomy");
kept("greaterTrochanter", "hip", [0.99, -0.17, 0], "Most lateral point of the greater trochanter of the femur (trochanterion is its top).", "isak");
kept("lateralFemoralEpicondyle", "knee", [0.99, 0.16, 0], "Most lateral point of the lateral epicondyle of the femur.", "grays-anatomy", "about 5 mm off the bone surface");
kept("medialFemoralEpicondyle", "knee", [-0.98, 0.19, 0.09], "Most medial point of the medial epicondyle of the femur.", "grays-anatomy", "about 5 mm off the bone surface");
kept("patella", "knee", [0, -0.23, 0.97], "Centre of the anterior surface of the patella.", "grays-anatomy");
kept("tibialTuberosity", "leg", [0, 0, 1], "Most anterior point of the tibial tuberosity, where the patellar ligament inserts.", "grays-anatomy");
kept("fibularHead", "leg", [1, 0, 0], "Most lateral point of the head of the fibula.", "grays-anatomy");
kept("lateralMalleolus", "leg", [1, 0.08, 0], "Most lateral point of the lateral malleolus.", "grays-anatomy");
kept("medialMalleolus", "leg", [-0.91, 0.04, -0.41], "Most medial point of the medial malleolus.", "grays-anatomy");
kept("heel", "foot", [0, -1, 0.06], "Pternion: the most posterior point of the heel.", "ansur2-handbook");
kept("firstMetatarsalHead", "foot", [-0.99, -0.12, 0.06], "Most medial point of the head of the first metatarsal.", "ansur2-handbook");
kept("fifthMetatarsalHead", "foot", [0.99, -0.11, 0.05], "Most lateral point of the head of the fifth metatarsal.", "ansur2-handbook");
kept("toeTip", "foot", [0, 0.86, 0.51], "Acropodion: the tip of the longest toe.", "ansur2-handbook");

// ---- Bony: new ------------------------------------------------------------

// Head
bony("opisthocranion", "head", "head", [0, 0.035, -0.1077], [0, 0.06, -1], "Most posterior point of the skull in the midline, measured from glabella.", "ansur2-handbook");
bony("orbitale", "head", "head", [0.0336, -0.0054, 0.069], [0.44, -0.18, 0.88], "Lowest point of the orbit's lower margin; with porion it defines the Frankfurt plane.", "ansur2-handbook");
bony("zygion", "head", "head", [0.0684, -0.006, 0.018], [0.99, -0.03, -0.13], "Most lateral point of the zygomatic arch.", "ansur2-handbook");
bony("rhinion", "head", "head", [0, 0.0012, 0.0883], [0, -0.55, 0.84], "Lower end of the internasal suture, the tip of the nasal bones.", "grays-anatomy");
bony("acanthion", "head", "head", [0, -0.0305, 0.0855], [0, 0.18, 0.98], "Tip of the anterior nasal spine.", "grays-anatomy");
bony("prosthion", "head", "head", [0, -0.045, 0.0804], [0, -0.6, 0.8], "Most anterior point of the upper alveolar process between the central incisors.", "grays-anatomy");
bony("pogonion", "head", "head", [0, -0.09, 0.0808], [0, 0.01, 1], "Most anterior point of the bony chin in the midline.", "grays-anatomy");
bony("mastoid", "head", "head", [0.0501, -0.0308, -0.024], [0.2, -0.98, -0.01], "Tip of the mastoid process.", "grays-anatomy");
// Trunk and spine
bony("sternalAngle", "chest", "torso", [0, 0.4532, 0.059], [0, -0.59, 0.81], "The manubriosternal joint (angle of Louis), level with the second costal cartilages.", "grays-anatomy");
bony("mesosternale", "chest", "torso", [0, 0.396, 0.0734], [0, 0.31, 0.95], "Midpoint of the sternum's body, at the level of the fourth costal cartilages.", "isak");
bony("xiphisternale", "chest", "torso", [0, 0.3142, 0.0911], [0, 0.57, 0.82], "The xiphisternal joint, where the xiphoid process meets the body of the sternum.", "grays-anatomy");
bony("tenthRib", "abdomen", "torso", [0.126, 0.196, 0.0671], [0, -1, 0.05], "Lowest point of the costal margin, on the tenth rib (costale).", "isak");
bony("t7", "back", "torso", [0, 0.362, -0.1281], [0, 0.2, -0.98], "Tip of the spinous process of the seventh thoracic vertebra, near the level of the scapulae's inferior angles.", "grays-anatomy");
bony("t12", "back", "torso", [0, 0.257, -0.106], [0, 0.09, -1], "Tip of the spinous process of the twelfth thoracic vertebra.", "grays-anatomy");
bony("l4", "back", "lumbar", [0, 0.125, -0.09], [0, 0, -1], "Tip of the spinous process of the fourth lumbar vertebra, near the level of the iliac crests.", "grays-anatomy");
bony("coccyx", "pelvis", "pelvis", [0, -0.0827, -0.0873], [0, -0.89, -0.45], "Tip of the coccyx.", "grays-anatomy");
bony("pubicTubercle", "pelvis", "pelvis", [0.0206, -0.0207, 0.0592], [0.44, 0.22, 0.87], "The pubic tubercle, where the inguinal ligament attaches.", "grays-anatomy");
// Shoulder
bony("coracoid", "shoulder", "scap", [0.1623, 0.4702, 0.0238], [0.51, -0.17, 0.85], "Tip of the coracoid process, palpable below the clavicle's lateral third.", "grays-anatomy");
bony("clavicleMid", "shoulder", "scap", [0.0999, 0.5057, 0.0449], [0.2, 0.93, 0.32], "Top of the clavicle at its midpoint.", "grays-anatomy");
bony("sternoclavicular", "shoulder", "torso", [0.03, 0.495, 0.054], [0, 0.17, 0.99], "Front of the sternoclavicular joint.", "grays-anatomy");
bony("acJoint", "shoulder", "scap", [0.1817, 0.5055, -0.0037], [0.23, 0.95, -0.21], "Top of the acromioclavicular joint.", "grays-anatomy");
bony("scapularSpineRoot", "back", "scap", [0.0726, 0.478, -0.1243], [-0.31, 0, -0.95], "Root of the scapular spine at the medial border, level with T3.", "grays-anatomy");
bony("superiorAngle", "back", "scap", [0.0675, 0.5169, -0.1145], [-0.41, 0.82, -0.41], "The superior angle of the scapula.", "grays-anatomy");
bony("supraglenoidTubercle", "shoulder", "scap", [0.1627, 0.4859, -0.0081], [0.28, 0.96, 0.1], "The supraglenoid tubercle above the glenoid, origin of the biceps' long head.", "grays-anatomy");
bony("infraglenoidTubercle", "shoulder", "scap", [0.1532, 0.453, -0.0293], [0.4, -0.8, 0.46], "The infraglenoid tubercle below the glenoid, origin of the triceps' long head.", "grays-anatomy");
// Arm and forearm
bony("greaterTubercle", "arm", "upper", [0.0289, 0.008, 0], [1, 0, -0.1], "Most lateral point of the greater tubercle of the humerus.", "grays-anatomy");
bony("bicipitalGroove", "arm", "upper", [0.011, 0.03, 0.0159], [0.36, 0.07, 0.93], "The intertubercular groove, between the tubercles, where the biceps' long tendon runs.", "grays-anatomy");
bony("lesserTubercle", "arm", "upper", [0.004, 0.016, 0.026], [0, 0, 1], "The lesser tubercle on the humerus's front, where subscapularis inserts.", "grays-anatomy");
bony("deltoidTuberosity", "arm", "upper", [0.0192, 0.12, 0.004], [1, 0, 0.05], "The deltoid tuberosity, midway down the humerus's lateral side.", "grays-anatomy");
bony("radiale", "forearm", "fore", [0.027, 0.01, 0.002], [1, -0.01, 0], "Radiale: the most proximal and lateral point of the head of the radius.", "isak");
bony("radialTuberosity", "forearm", "fore", [0.0131, 0.03, 0.01], [-0.48, -0.02, 0.88], "The radial tuberosity, where biceps brachii inserts.", "grays-anatomy");
bony("ulnarTuberosity", "forearm", "fore", [-0.009, 0.0162, 0.0159], [0, 0.59, 0.81], "The ulnar tuberosity below the coronoid process, where brachialis inserts.", "grays-anatomy");
bony("pisiform", "hand", "hand", [-0.014, -0.067, -0.0025], [0, 0, 1], "The pisiform bone, at the heel of the hand on the little-finger side.", "grays-anatomy");
// Hand
bony("metacarpalHead1", "hand", "hand", [0.0212, -0.0303, -0.0072], [0.14, 0.47, -0.87], "Dorsal point of the head of the first metacarpal.", "grays-anatomy");
for (const [k, x, y, z] of [[2, 0.033, 0.0134, -0.0355], [3, 0.009, 0.0173, -0.0346], [4, -0.011, 0.0144, -0.0364], [5, -0.031, 0.0084, -0.035]] as const) bony(`metacarpalHead${k}`, "hand", "hand", [x, y, z], [0, -0.1, -0.99], `Dorsal point of the head of the ${["", "", "second", "third", "fourth", "fifth"][k]} metacarpal: the knuckle.`, "grays-anatomy");
bony("dactylion", "hand", "hand", [0.007, -0.0054, 0.0271], [-0.05, -0.99, 0.15], "Tip of the middle finger (the gripping hand's curled fingertip).", "isak", { approx: "the hand is modelled gripping; the stretched-finger dactylion comes from the hand template" });
// Hip and thigh
bony("aiis", "hip", "pelvis", [0.108, 0.022, 0.0456], [-0.06, -0.12, 0.99], "The anterior inferior iliac spine, origin of rectus femoris's straight head.", "grays-anatomy");
bony("lesserTrochanter", "hip", "thigh", [0.0117, 0.0642, -0.0246], [-0.43, 0.29, -0.86], "The lesser trochanter, where iliopsoas inserts.", "grays-anatomy");
bony("lineaAspera", "thigh", "thigh", [0.0151, 0.2, -0.002], [0.04, 0.03, -1], "The linea aspera at mid-shaft, the femur's posterior ridge.", "grays-anatomy");
bony("adductorTubercle", "knee", "thigh", [-0.0386, 0.393, -0.01], [-0.73, -0.69, 0], "The adductor tubercle above the medial epicondyle, where adductor magnus inserts.", "grays-anatomy");
// Knee
bony("patellaSuperior", "knee", "thigh", [0, 0.4096, 0.0338], [0, -0.8, 0.6], "The patella's superior border (base), where the quadriceps tendon attaches.", "grays-anatomy", { approx: "the patella rides in the femur's frame; its tracking with knee flexion is not modelled" });
bony("patellaApex", "knee", "thigh", [0, 0.4569, 0.0278], [0, 0.98, 0.2], "The patella's apex, its lower point, where the patellar ligament begins.", "grays-anatomy", { approx: "the patella rides in the femur's frame; its tracking with knee flexion is not modelled" });
bony("tibialeMediale", "knee", "shin", [-0.0408, 0.0014, -0.0058], [-0.96, 0.27, 0.13], "Tibiale mediale: the most superior point of the medial border of the tibia's head.", "isak");
bony("tibialeLaterale", "knee", "shin", [0.0362, 0.0005, -0.006], [0.95, 0.29, 0.08], "Tibiale laterale: the most superior point of the lateral border of the tibia's head.", "isak");
bony("gerdyTubercle", "knee", "shin", [0.0209, 0.0268, 0.0062], [0.76, -0.08, 0.65], "Gerdy's tubercle on the tibia's lateral condyle, where the iliotibial tract inserts.", "grays-anatomy");
bony("pesAnserinus", "knee", "shin", [-0.0207, 0.0598, 0.0111], [-0.84, 0.09, 0.53], "The pes anserinus on the tibia's upper medial face, where sartorius, gracilis and semitendinosus insert.", "grays-anatomy");
// Leg and foot
bony("sphyrion", "leg", "shin", [-0.024, 0.443, 0.002], [0, 1, 0], "Sphyrion: the most distal point of the medial malleolus.", "isak");
bony("navicularTuberosity", "foot", "foot", [-0.034, 0.054, -0.042], [-1, 0, 0], "The navicular tuberosity on the medial side of the foot, where tibialis posterior inserts.", "grays-anatomy");
bony("fifthMetatarsalTuberosity", "foot", "foot", [0.038, 0.06, -0.056], [1, 0, 0], "The tuberosity at the base of the fifth metatarsal, where fibularis brevis inserts.", "grays-anatomy");
bony("calcanealTuberosity", "foot", "foot", [0.004, -0.0525, -0.04], [0, -0.83, 0.56], "The calcaneal tuberosity, where the Achilles tendon inserts.", "grays-anatomy");

// ---- Surface over bone ----------------------------------------------------

const FACE = (mm: number, where: string): Q => ({ v: mm / 1000, unit: "m", cite: [{ src: "stephan-ttable", where, basis: "estimated", note: "rounded adult mean; to read against the T-Table" }] });
const BODY = (mm: number, how: string): Q => ({ v: mm / 1000, unit: "m", cite: [{ src: "authored", basis: "estimated", note: how }] });
const THIN = "bone just under skin; a few millimetres over palpable bone in lean adults";
const PAD = "palpable through a fat pad that grows with adiposity; to calibrate against ultrasound subcutaneous-fat data";

/** A surface landmark over a bony one: `<of>Skin`. Depth in mm; per-SD changes in mm. */
function skin(of: string, base: Q, perAdiposity: number, o: { perMuscularity?: number; female?: number; tolerance?: number } = {}): void {
  const b = LANDMARK_LIST.find((l): l is BonyLandmark => l.id === of && l.type === "bony");
  if (!b) throw new Error(`no bony landmark "${of}"`);
  const depth: DepthModel = { base, perAdiposity: perAdiposity / 1000, ...(o.perMuscularity ? { perMuscularity: o.perMuscularity / 1000 } : {}), ...(o.female ? { female: o.female / 1000 } : {}) };
  LANDMARK_LIST.push({ id: `${of}Skin`, kind: "landmark", type: "surface", region: b.region, layer: SKIN_LAYER, sided: b.sided, of, depth, definition: `The skin over ${of}, along its surface normal.`, tolerance: o.tolerance ?? 0.004, cite: base.cite, since: SINCE });
}

// Face: thin, little change with fat except at the chin and jaw.
skin("vertex", FACE(5.5, "vertex"), 0.5, { tolerance: 0.003 });
skin("glabella", FACE(5.5, "glabella"), 0.5, { tolerance: 0.003 });
skin("nasion", FACE(6.5, "nasion"), 0.5, { tolerance: 0.003 });
skin("rhinion", FACE(3, "rhinion"), 0.3, { tolerance: 0.003 });
skin("zygion", FACE(7, "zygion"), 1.5, { tolerance: 0.003 });
skin("gonion", FACE(16, "gonion"), 3, { female: -1 });
skin("pogonion", FACE(11, "pogonion"), 1.5);
skin("menton", FACE(7.5, "menton"), 1.5);
skin("opisthocranion", FACE(6, "opisthocranion"), 0.5, { tolerance: 0.003 });
// Trunk.
skin("cervicale", BODY(6, THIN), 1.5);
skin("sternalAngle", BODY(6, THIN), 2, { female: 1 });
skin("xiphisternale", BODY(10, PAD), 4, { female: 2 });
skin("acromion", BODY(5, THIN), 1);
skin("scapulaInferiorAngle", BODY(10, "under the edge of latissimus dorsi; thicker with muscle and fat"), 4, { perMuscularity: 2 });
skin("iliacCrest", BODY(15, PAD), 8, { female: 4, tolerance: 0.008 });
skin("asis", BODY(12, PAD), 6, { female: 3, tolerance: 0.006 });
skin("psis", BODY(15, PAD), 6, { female: 3, tolerance: 0.006 });
skin("pubicSymphysis", BODY(25, "under the mons pubis fat pad, thicker in women"), 8, { female: 8, tolerance: 0.008 });
// Arm.
skin("lateralEpicondyle", BODY(5, THIN), 1);
skin("medialEpicondyle", BODY(5, THIN), 1);
skin("olecranon", BODY(4, THIN), 1);
skin("radiale", BODY(6, "under the extensor origin at the elbow"), 1.5, { perMuscularity: 1 });
skin("radialStyloid", BODY(4, THIN), 0.5);
skin("ulnarStyloid", BODY(4, THIN), 0.5);
skin("metacarpalHead3", BODY(4, THIN), 0.5);
// Leg.
skin("greaterTrochanter", BODY(25, "under the lateral hip's fat, thick in women (gynoid distribution)"), 10, { female: 8, tolerance: 0.01 });
skin("patella", BODY(5, THIN), 1.5);
skin("tibialTuberosity", BODY(5, THIN), 1);
skin("fibularHead", BODY(6, THIN), 1.5);
skin("tibialeMediale", BODY(6, THIN), 2);
skin("lateralMalleolus", BODY(5, THIN), 1);
skin("medialMalleolus", BODY(4, THIN), 1);
skin("heel", BODY(15, "the heel pad, a fibro-fatty cushion only loosely related to body fat"), 1);
skin("firstMetatarsalHead", BODY(6, THIN), 1);

// Skin features without a bone beneath: placed on the template mesh by its landmark map (DESIGN.md §6).
function feature(id: string, region: Region, sided: boolean, definition: string, src: SourceId): void {
  LANDMARK_LIST.push({ id, kind: "landmark", type: "surface", template: true, region, layer: SKIN_LAYER, sided, definition, tolerance: 0.008, cite: definedBy(src), since: SINCE, approx: "a template vertex (assets/anatomy/hm08-map.json, proposed by scripts/anatomy/map-template.mjs from the template's own shape, to review); placed on a body once the template is fitted to it (§6.2)" });
}
feature("pronasale", "head", false, "Most anterior point of the nose's tip.", "ansur2-handbook");
feature("subnasale", "head", false, "Where the nasal septum meets the upper lip, in the midline.", "ansur2-handbook");
feature("stomion", "head", false, "Midpoint of the line where the lips meet.", "ansur2-handbook");
feature("cheilion", "head", true, "Corner of the mouth.", "ansur2-handbook");
feature("thelion", "chest", true, "Centre of the nipple.", "ansur2-handbook");
feature("omphalion", "abdomen", false, "Centre of the navel.", "ansur2-handbook");

// ---- Constructed ----------------------------------------------------------

function made(id: string, region: Region, sided: boolean, rule: Construction, definition: string, cite: Cite[], tolerance = 0.01): void {
  LANDMARK_LIST.push({ id, kind: "landmark", type: "constructed", region, layer: BONE_LAYER, sided, rule, definition, tolerance, cite, since: SINCE });
}
made("midAcromionRadiale", "arm", true, { mid: ["acromion", "radiale"] }, "Mid-acromiale–radiale: halfway along the straight line from acromiale to radiale (where arm girths are taken).", definedBy("isak"));
made("midThigh", "thigh", true, { mid: ["greaterTrochanter", "tibialeLaterale"] }, "Mid-trochanterion–tibiale laterale: halfway between them (where mid-thigh girth is taken).", definedBy("isak"));
made("elbowCentre", "arm", true, { mid: ["lateralEpicondyle", "medialEpicondyle"] }, "Elbow joint centre: midpoint of the humeral epicondyles.", definedBy("wu2005"));
made("wristCentre", "forearm", true, { mid: ["radialStyloid", "ulnarStyloid"] }, "Wrist joint centre: midpoint of the radial and ulnar styloids.", definedBy("wu2005"));
made("kneeCentre", "knee", true, { mid: ["lateralFemoralEpicondyle", "medialFemoralEpicondyle"] }, "Knee joint centre: midpoint of the femoral epicondyles.", definedBy("wu2002"));
made("ankleCentre", "leg", true, { mid: ["lateralMalleolus", "medialMalleolus"] }, "Ankle joint centre: midpoint of the malleoli.", definedBy("wu2002"));
made("hipCentre", "hip", true, { asisRule: { lateral: 0.36, inferior: 0.3, posterior: 0.19 } }, "Hip joint centre predicted from the ASISs (Bell et al. 1990): from their midpoint, 36% of their distance lateral, 30% inferior and 19% posterior.", [{ src: "bell1990", basis: "derived", note: "coefficients as commonly quoted; Bell reports errors of a few centimetres" }], 0.025);
made("shoulderCentre", "shoulder", true, { joint: "upper" }, "Glenohumeral joint centre: the centre of the humeral head, where the rig's arm turns.", [{ src: "authored", basis: "estimated", note: "the rig's shoulder joint, which sits at the centre of the humeral head shape" }]);

/** Every landmark definition, by id. */
export const LANDMARKS: Readonly<Record<string, LandmarkDef>> = Object.fromEntries(LANDMARK_LIST.map((l) => [l.id, l]));

/** The names a definition produces: `<id>` or `<id>L`, `<id>R`. */
export const namesOf = (l: LandmarkDef): string[] => (l.sided ? [`${l.id}L`, `${l.id}R`] : [l.id]);

/** Soft tissue for surface landmarks: z-scores of adiposity and muscularity against the population, and sex. */
export interface SoftTissue {
  sex?: Sex;
  adiposity?: number;
  muscularity?: number;
}

/** A surface landmark's soft-tissue depth, metres (never under 1 mm). */
export function depthOf(d: DepthModel, t: SoftTissue = {}): number {
  return Math.max(0.001, d.base.v + d.perAdiposity * (t.adiposity ?? 0) + (d.perMuscularity ?? 0) * (t.muscularity ?? 0) + (t.sex === "female" ? (d.female ?? 0) : 0));
}

const sideOf = (name: string, l: LandmarkDef): 0 | 1 => (l.sided && name.endsWith("R") ? 1 : 0);

/**
 * Every landmark that can be placed on this skeleton, world space, by name
 * (sided ones as `<id>L` / `<id>R`). Template features are left out: they
 * are template vertices (hm08-map.json), placed once the skin is fitted (§6.2).
 */
export function landmarkPositions(sk: Skeleton, body: Body = sk.body, tissue: SoftTissue = {}): Record<string, V3> {
  const frames = boneFrames(sk);
  const out: Record<string, V3> = {};
  const all = Object.values(LANDMARKS);
  for (const l of all) if (l.type === "bony") for (const name of namesOf(l)) out[name] = onBone(frames, l.bone, sideOf(name, l), l.p, body);
  for (const l of all) {
    if (l.type !== "surface" || l.template) continue;
    const b = LANDMARKS[l.of] as BonyLandmark;
    for (const name of namesOf(l)) {
      const side = sideOf(name, l);
      out[name] = add(out[b.sided ? `${b.id}${side ? "R" : "L"}` : b.id], mul(alongBone(frames, b.bone, side, b.n), depthOf(l.depth, tissue)));
    }
  }
  for (const l of all) if (l.type === "constructed") for (const name of namesOf(l)) out[name] = construct(l.rule, sideOf(name, l), out, frames);
  return out;
}

function construct(rule: Construction, side: 0 | 1, at: Record<string, V3>, frames: readonly BoneFrame[]): V3 {
  const get = (id: string): V3 => at[LANDMARKS[id].sided ? `${id}${side ? "R" : "L"}` : id];
  if ("mid" in rule) return mix(get(rule.mid[0]), get(rule.mid[1]), 0.5);
  if ("joint" in rule) return frames[boneIndex(rule.joint, side)].o;
  const { lateral, inferior, posterior } = rule.asisRule;
  const l = at.asisL, r = at.asisR, w = dist(l, r);
  const out = norm(side ? sub(r, l) : sub(l, r));
  const down = alongBone(frames, "pelvis", 0, [0, -1, 0]), back = alongBone(frames, "pelvis", 0, [0, 0, -1]);
  return add(mix(l, r, 0.5), mul(add(add(mul(out, lateral), mul(down, inferior)), mul(back, posterior)), w));
}
