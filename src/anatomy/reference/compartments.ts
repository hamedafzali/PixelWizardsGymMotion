import type { BoneName } from "../layer.js";
import type { MuscleId } from "./muscles/types.js";
import type { Cite, StructureRecord } from "./schema.js";

// Compartments (DESIGN.md §4.4): the fascial spaces muscles sit in, and the
// order they lie in, deep to superficial. A muscle's `compartment` names one of
// these and its `layer` is its rank here (1 deepest); `members` says the same
// from this side, and the tests hold the two together. Phase 3 packs muscles
// inside these bounds; nothing here is geometry yet.
//
// `layer` on the compartment itself ranks it among its region's compartments,
// 0 deepest (the structure-record convention, schema.ts).

const SINCE = 1;
const grays = (where: string): Cite[] => [{ src: "grays-anatomy", where, basis: "derived", note: "compartments, contents and boundaries as described; the grouping of the shoulder's and back's muscles into spaces is ours" }];

export interface CompartmentRecord extends StructureRecord {
  kind: "compartment";
  name: string;
  /** The muscles in it, by layer: members[0] the deepest (layer 1), then outwards. Muscles in one layer lie side by side. */
  members: MuscleId[][];
  /** The bones it lies on or between. */
  bones: BoneName[];
  /** What closes it: the intermuscular septa and the investing fascia, in words. */
  septa: string[];
  fascia: string;
  sided: true;
}

const c = (id: string, name: string, region: CompartmentRecord["region"], layer: number, members: MuscleId[][], bones: BoneName[], septa: string[], fascia: string, cite: Cite[], approx?: string): CompartmentRecord =>
  ({ id, kind: "compartment", name, region, layer, members, bones, septa, fascia, cite, since: SINCE, sided: true, ...(approx ? { approx } : {}) });

const shoulder = grays("ch. 46, shoulder girdle and arm");
const pectoral = grays("ch. 46, pectoral region");
const back = grays("ch. 46, superficial back; ch. 43, back");
const arm = grays("ch. 46, arm");
const gluteal = grays("ch. 80, gluteal region");
const thigh = grays("ch. 80, thigh");

export const COMPARTMENT_LIST: readonly CompartmentRecord[] = [
  // Shoulder: the scapula's osseofibrous spaces, under the deltoid.
  c("subscapular", "Subscapular fossa", "shoulder", 0, [["subscapularis"]], ["scap"], ["the scapula's costal surface"], "subscapular fascia", shoulder),
  c("supraspinous", "Supraspinous fossa", "shoulder", 1, [["supraspinatus"]], ["scap"], ["the spine of the scapula"], "supraspinous fascia", shoulder),
  c("infraspinous", "Infraspinous fossa", "shoulder", 1, [["infraspinatus", "teres-minor", "teres-major"]], ["scap", "upper"], ["the spine of the scapula", "fibrous septa between infraspinatus and the teres muscles"], "infraspinous fascia", shoulder,
    "teres major lies at the fossa's lower lateral border, outside the infraspinous fascia proper; kept here, the nearest space"),
  c("deltoid", "Deltoid", "shoulder", 2, [["deltoid"]], ["scap", "upper"], [], "deltoid fascia, continuous with the pectoral and infraspinous fasciae", shoulder),

  // Chest.
  c("scapulothoracic", "Scapulothoracic space", "chest", 0, [["serratus-anterior"]], ["torso", "scap"], ["the chest wall", "subscapularis on the scapula's costal surface"], "serratus fascia", pectoral),
  c("clavipectoral", "Clavipectoral", "chest", 1, [["subclavius"], ["pectoralis-minor"]], ["torso", "scap"], [], "clavipectoral fascia, enclosing subclavius and pectoralis minor", pectoral),
  c("pectoral", "Pectoral", "chest", 2, [["pectoralis-major"]], ["torso", "scap", "upper"], [], "pectoral fascia", pectoral),

  // Back.
  c("quadratus-lumborum", "Quadratus lumborum", "back", 0, [["quadratus-lumborum"]], ["lumbar", "pelvis", "torso"], ["anterior layer of the thoracolumbar fascia", "middle layer of the thoracolumbar fascia"], "thoracolumbar fascia, anterior layer", back),
  c("erector-spinae", "Erector spinae (intrinsic back)", "back", 1, [["multifidus"], ["erector-spinae"]], ["pelvis", "lumbar", "torso", "neck"], ["middle layer of the thoracolumbar fascia", "the spinous processes and supraspinous ligament"], "thoracolumbar fascia, posterior layer", back),
  c("superficial-back", "Superficial back (extrinsic)", "back", 2, [["rhomboids", "levator-scapulae"], ["latissimus-dorsi"], ["trapezius"]], ["head", "neck", "torso", "lumbar", "pelvis", "scap", "upper"], [], "the back's investing fascia", back,
    "trapezius and latissimus dorsi lie side by side over most of the back, latissimus deep to trapezius' lower edge only; ranked here by that overlap"),

  // Arm.
  c("arm-anterior", "Anterior compartment of the arm", "arm", 0, [["brachialis", "coracobrachialis"], ["biceps-brachii"]], ["scap", "upper", "fore"], ["medial intermuscular septum", "lateral intermuscular septum"], "brachial fascia", arm),
  c("arm-posterior", "Posterior compartment of the arm", "arm", 0, [["triceps-brachii"], ["anconeus"]], ["scap", "upper", "fore"], ["medial intermuscular septum", "lateral intermuscular septum"], "brachial fascia", arm,
    "anconeus is put here (DESIGN.md §4.4); Gray's describes it with the forearm's posterior compartment"),

  // Hip.
  c("iliac", "Iliac (iliopsoas)", "hip", 0, [["iliopsoas"]], ["lumbar", "pelvis", "thigh"], ["the iliac fossa", "psoas fascia"], "iliac fascia", gluteal),
  c("gluteal-deep", "Deep gluteal", "hip", 0, [["gluteus-minimus", "piriformis", "short-rotators"]], ["pelvis", "thigh"], ["the outer ilium", "the hip joint capsule"], "deep gluteal fascia", gluteal),
  c("gluteal-intermediate", "Intermediate gluteal", "hip", 1, [["gluteus-medius"], ["tensor-fasciae-latae"]], ["pelvis", "thigh", "shin"], [], "gluteal aponeurosis, splitting to enclose tensor fasciae latae", gluteal,
    "tensor fasciae latae lies in front of gluteus medius rather than over it; ranked by the fascia lata's split around it"),
  c("gluteal-superficial", "Superficial gluteal", "hip", 2, [["gluteus-maximus"]], ["pelvis", "thigh", "shin"], [], "fascia lata, splitting to enclose gluteus maximus", gluteal),

  // Thigh.
  c("thigh-anterior", "Anterior compartment of the thigh", "thigh", 0, [["vastus-intermedius"], ["vastus-lateralis", "vastus-medialis"], ["rectus-femoris"], ["sartorius"]], ["pelvis", "thigh", "shin"], ["lateral intermuscular septum", "medial intermuscular septum"], "fascia lata", thigh),
  c("thigh-medial", "Medial compartment of the thigh", "thigh", 0, [["adductor-magnus"], ["adductor-brevis"], ["adductor-longus", "pectineus", "gracilis"]], ["pelvis", "thigh", "shin"], ["medial intermuscular septum", "posterior intermuscular septum (weak)"], "fascia lata", thigh,
    "pectineus is often counted with the anterior compartment; Gray's places it at the boundary"),
  c("thigh-posterior", "Posterior compartment of the thigh", "thigh", 0, [["semimembranosus"], ["biceps-femoris", "semitendinosus"]], ["pelvis", "thigh", "shin"], ["lateral intermuscular septum", "posterior intermuscular septum (weak)"], "fascia lata", thigh,
    "biceps femoris' short head lies at layer 1 but is a part of the record at layer 2"),
];

/** Every compartment by id. */
export const COMPARTMENTS: Readonly<Record<string, CompartmentRecord>> = Object.fromEntries(COMPARTMENT_LIST.map((r) => [r.id, r]));
