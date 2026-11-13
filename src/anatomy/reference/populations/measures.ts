// The body measures populations are described in. Ids are the ANSUR II names,
// so every number stays traceable to the survey's definition (Measurer's
// Handbook, `ansur2-handbook`). Other populations map their own measures onto
// these ids, or add new ones.
//
// `kind` says what a measure is mostly made of, which decides how it is used
// (DESIGN.md §8.2–8.3):
//   skeletal  bony landmark to landmark or to the floor: conditions the skeleton;
//   mixed     a bony span widened by soft tissue (axilla, crotch, deltoids): conditions the skeleton weakly, validates the rest;
//   soft      girths, depths and mass: outputs of muscle and fat, used only to validate.

export type MeasureKind = "skeletal" | "mixed" | "soft";

export interface Measure {
  kind: MeasureKind;
  unit: "m" | "kg";
  /** Short paraphrase of the survey definition. */
  def: string;
}

export const MEASURES = {
  stature: { kind: "skeletal", unit: "m", def: "standing height, floor to the top of the head (vertex)" },
  cervicaleheight: { kind: "skeletal", unit: "m", def: "floor to cervicale, the tip of the C7 spinous process" },
  suprasternaleheight: { kind: "skeletal", unit: "m", def: "floor to suprasternale, the jugular notch of the sternum" },
  acromialheight: { kind: "skeletal", unit: "m", def: "floor to acromion, the lateral tip of the acromial process" },
  tenthribheight: { kind: "skeletal", unit: "m", def: "floor to the lowest point of the 10th rib" },
  iliocristaleheight: { kind: "skeletal", unit: "m", def: "floor to iliocristale, the top of the iliac crest in the mid-axillary line" },
  trochanterionheight: { kind: "skeletal", unit: "m", def: "floor to trochanterion, the top of the greater trochanter" },
  lateralfemoralepicondyleheight: { kind: "skeletal", unit: "m", def: "floor to the lateral femoral epicondyle" },
  kneeheightmidpatella: { kind: "skeletal", unit: "m", def: "floor to the middle of the patella" },
  tibialheight: { kind: "skeletal", unit: "m", def: "floor to tibiale, the top of the medial condyle of the tibia" },
  lateralmalleolusheight: { kind: "skeletal", unit: "m", def: "floor to the lateral malleolus" },
  wristheight: { kind: "skeletal", unit: "m", def: "floor to the ulnar styloid, arm hanging" },
  sittingheight: { kind: "skeletal", unit: "m", def: "sitting surface to the top of the head" },
  kneeheightsitting: { kind: "skeletal", unit: "m", def: "floor to the top of the knee, sitting with the knee at 90°" },
  poplitealheight: { kind: "mixed", unit: "m", def: "floor to the underside of the thigh behind the knee, sitting" },
  buttockkneelength: { kind: "mixed", unit: "m", def: "back of the buttocks to the front of the knee, sitting" },
  biacromialbreadth: { kind: "skeletal", unit: "m", def: "distance between the two acromions" },
  bicristalbreadth: { kind: "skeletal", unit: "m", def: "greatest breadth between the iliac crests" },
  bimalleolarbreadth: { kind: "skeletal", unit: "m", def: "distance between the medial and lateral malleoli of one ankle" },
  acromionradialelength: { kind: "skeletal", unit: "m", def: "acromion to radiale, the head of the radius at the elbow" },
  radialestylionlength: { kind: "skeletal", unit: "m", def: "radiale to stylion, the tip of the radial styloid" },
  shoulderelbowlength: { kind: "skeletal", unit: "m", def: "acromion to the bottom of the bent elbow (olecranon)" },
  forearmhandlength: { kind: "skeletal", unit: "m", def: "back of the bent elbow to the tip of the middle finger" },
  handlength: { kind: "skeletal", unit: "m", def: "wrist crease to the tip of the middle finger" },
  palmlength: { kind: "skeletal", unit: "m", def: "wrist crease to the base of the middle finger" },
  handbreadth: { kind: "skeletal", unit: "m", def: "breadth of the palm across the metacarpal heads" },
  span: { kind: "skeletal", unit: "m", def: "fingertip to fingertip, arms stretched sideways" },
  footlength: { kind: "skeletal", unit: "m", def: "back of the heel to the tip of the longest toe" },
  footbreadthhorizontal: { kind: "skeletal", unit: "m", def: "greatest breadth of the foot, standing" },
  heelbreadth: { kind: "skeletal", unit: "m", def: "breadth of the heel behind the malleoli" },
  headlength: { kind: "skeletal", unit: "m", def: "glabella to the back of the head (opisthocranion)" },
  headbreadth: { kind: "skeletal", unit: "m", def: "greatest breadth of the head above the ears" },
  headcircumference: { kind: "skeletal", unit: "m", def: "greatest circumference of the head, above the brow ridges" },
  tragiontopofhead: { kind: "skeletal", unit: "m", def: "tragion, the notch in front of the ear, to the top of the head" },
  mentonsellionlength: { kind: "skeletal", unit: "m", def: "menton, the bottom of the chin, to sellion, the deepest point of the nose bridge" },
  bizygomaticbreadth: { kind: "skeletal", unit: "m", def: "greatest breadth across the cheekbones" },
  axillaheight: { kind: "mixed", unit: "m", def: "floor to the posterior axillary fold" },
  crotchheight: { kind: "mixed", unit: "m", def: "floor to the crotch" },
  waistheightomphalion: { kind: "mixed", unit: "m", def: "floor to the navel (omphalion)" },
  buttockheight: { kind: "mixed", unit: "m", def: "floor to the deepest point of the gluteal fold" },
  bideltoidbreadth: { kind: "mixed", unit: "m", def: "greatest breadth across the deltoids" },
  chestbreadth: { kind: "mixed", unit: "m", def: "breadth of the chest at the nipple level" },
  hipbreadth: { kind: "mixed", unit: "m", def: "greatest breadth of the hips, standing" },
  weightkg: { kind: "soft", unit: "kg", def: "body mass" },
  neckcircumferencebase: { kind: "soft", unit: "m", def: "circumference of the neck at its base" },
  shouldercircumference: { kind: "soft", unit: "m", def: "horizontal circumference around the deltoids" },
  chestcircumference: { kind: "soft", unit: "m", def: "chest circumference at the nipples (bust for women)" },
  chestdepth: { kind: "soft", unit: "m", def: "chest depth at the nipple level" },
  waistcircumference: { kind: "soft", unit: "m", def: "waist circumference at the navel" },
  waistbreadth: { kind: "soft", unit: "m", def: "waist breadth at the navel" },
  waistdepth: { kind: "soft", unit: "m", def: "waist depth at the navel" },
  abdominalextensiondepthsitting: { kind: "soft", unit: "m", def: "greatest abdominal depth, sitting" },
  buttockcircumference: { kind: "soft", unit: "m", def: "hip circumference at the greatest protrusion of the buttocks" },
  buttockdepth: { kind: "soft", unit: "m", def: "depth at the greatest protrusion of the buttocks" },
  thighcircumference: { kind: "soft", unit: "m", def: "thigh circumference just below the gluteal fold" },
  lowerthighcircumference: { kind: "soft", unit: "m", def: "thigh circumference just above the knee" },
  calfcircumference: { kind: "soft", unit: "m", def: "greatest calf circumference" },
  anklecircumference: { kind: "soft", unit: "m", def: "least circumference above the malleoli" },
  bicepscircumferenceflexed: { kind: "soft", unit: "m", def: "upper-arm circumference over the flexed biceps" },
  forearmcircumferenceflexed: { kind: "soft", unit: "m", def: "greatest forearm circumference, fist clenched" },
  wristcircumference: { kind: "soft", unit: "m", def: "wrist circumference over the styloids" },
} satisfies Record<string, Measure>;

export type MeasureId = keyof typeof MEASURES;
export const MEASURE_IDS = Object.keys(MEASURES) as MeasureId[];
