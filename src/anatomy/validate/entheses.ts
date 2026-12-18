import type { BoneName } from "../layer.js";

// Decision A (Phase 3 gate review, 2026-11-16): the bone-depth check keeps its 0.5 mm limit everywhere except at
// the attachment points listed here, each of which is a Phase 2 point measured to lie more than 0.5 mm inside the
// simplified drawn bone on at least one of the four gate bodies (reference, fitted male 1.756 m, fitted female
// 1.63 m, varied). A muscle held to such a point must reach it, so within RADIUS of it, and only there, its surface
// may lie inside the bone as deep as CAP. Every entry is measured (docs/anatomy/gates/phase3/discrepancies.json,
// same id), justified by the tissue that attaches there, and bounded; none is a cure: each one is a Phase 2
// discrepancy awaiting review (Decision D), and the cause of each is classified there:
//   landmark-within-tolerance   the landmark itself lies inside the drawn bone by no more than its own stated tolerance
//   landmark-beyond-tolerance   the landmark itself lies inside the drawn bone by more than its stated tolerance
//   placement-shallow           an authored point or offset lies ≤ 2 mm inside a primitive with no tubercle or crest relief
//   placement-deep              an authored point or offset lies > 2 mm inside: placement or bone shape, to be reviewed
// Penetration anywhere else, or deeper than CAP inside a footprint, is a muscle-geometry failure and is reported as one.

export type EnthesisCause = "landmark-within-tolerance" | "landmark-beyond-tolerance" | "placement-shallow" | "placement-deep";

export interface EnthesisException {
  /** Discrepancy id (docs/anatomy/gates/phase3/discrepancies.json). */
  id: string;
  /** The attachment point: `<record>.<part>.<origin|insertion>[i].<point>`. */
  point: string;
  bone: BoneName;
  /** How deep the muscle may go into the drawn bone within RADIUS of the point, m: the point's worst measured depth on the gate bodies, plus the general 0.5 mm. */
  cap: number;
  cause: EnthesisCause;
  justification: string;
}

/** How far from its point an exception applies, m. */
export const ENTHESIS_RADIUS = 0.01;
/** No exception may allow more than this, m. */
export const ENTHESIS_CAP_LIMIT = 0.0085;

// Phase 3 gate review, option (a), 2026-12-15: all 76 entries are cleared. 73 attachment points were moved
// outward to 0.1–1.85 mm outside the drawn bone on every gate body (16 by Decision D's reviewed moves, the rest
// by the same outward-normal adjustment), and 3 now clear it by bone relief in skeleton.ts (the intertubercular
// groove; the obturator internus and gemelli impression on the greater trochanter). The before/after table is
// in docs/anatomy/gates/phase3/attachments-before-after.md. The list and its tests stay: a new point more than
// 0.5 mm inside must be listed here, and an entry must be removed as soon as its point clears.
export const ENTHESIS_EXCEPTIONS: readonly EnthesisException[] = [];
