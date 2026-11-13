// Visual validation (DESIGN.md §11.4): does it look like a human body next to
// references? A picture can't be checked by code; what code can do is make
// the same sheet every gate and hand over the same checklist. This is that
// sheet's definition, for scripts/anatomy/shots.mjs and the gate notes.

/** The five cameras, as yaw in degrees about the body (0 the front; 90 the figure's left side). */
export const VIEWS = { front: 0, threeQuarter: 35, left: 90, back: 180, right: -90 } as const;
export type View = keyof typeof VIEWS;

/** The twelve region presets of §11.6. */
export const SHEET_REGIONS = ["head", "neck", "shoulder", "chest", "back", "abdomen", "arm", "forearm-hand", "pelvis-glutes", "thigh", "knee", "leg-foot"] as const;
export type SheetRegion = (typeof SHEET_REGIONS)[number];

/**
 * The six exercise frames: a motion id (or the bind pose) and where in its rep (0–1 of the cycle),
 * at the rep's extreme as the default body performs it (test/validate.test.mjs checks they still are).
 */
export const SHEET_FRAMES = [
  { name: "bind", id: "bind", t: 0 },
  { name: "curl, top", id: "e-curl", t: 0.39 },
  { name: "squat, bottom", id: "e-squat", t: 0.55 },
  { name: "press, start", id: "e-dbpress", t: 0 },
  { name: "press, lockout", id: "e-dbpress", t: 0.37 },
  { name: "pull-down, bottom", id: "e-pulldown", t: 0.39 },
] as const;

/** What to look at in every region, against the references. */
export const CHECKLIST = [
  { id: "contour", ask: "Silhouette matches the reference" },
  { id: "landmarks", ask: "Bony landmarks show where they should (clavicle, ASIS, patella, malleoli on lean bodies)" },
  { id: "folds", ask: "Folds where they belong (axillary, gluteal, inguinal)" },
  { id: "borders", ask: "Muscle borders read (deltopectoral groove, VMO, gastrocnemius heads)" },
  { id: "artefacts", ask: "No steps, ripples, pits or poke-through" },
  { id: "motion", ask: "Motion believable: no candy-wrapping, no collapse" },
] as const;

/** The gate notes' checklist: one row per region, a column per item, each to be marked by the reviewer. */
export function checklistTable(regions: readonly string[] = SHEET_REGIONS): string {
  const head = `| Region | ${CHECKLIST.map((c) => c.id).join(" | ")} | Notes |`;
  const rule = `|---|${CHECKLIST.map(() => "---").join("|")}|---|`;
  return [head, rule, ...regions.map((r) => `| ${r} | ${CHECKLIST.map(() => " ").join(" | ")} | |`)].join("\n");
}
