import type { Sex } from "../schema.js";
import { ANSUR2_FEMALE, ANSUR2_MALE, ANSUR2_MEASURES } from "./ansur2.data.js";
import type { MeasureId } from "./measures.js";
import { condition, unpack, type Population, type SexStats } from "./population.js";

// ANSUR II, the 2012 US Army anthropometric survey: the most carefully
// measured population we have, and the one the skeleton's proportions come
// from. It is a reference, not the human population (DESIGN.md §8.2).

const STATS: Record<Sex, SexStats> = { male: unpack(ANSUR2_MEASURES, ANSUR2_MALE), female: unpack(ANSUR2_MEASURES, ANSUR2_FEMALE) };
const INDEX = new Map<MeasureId, number>(ANSUR2_MEASURES.map((m, i) => [m, i]));

function at(m: MeasureId): number {
  const i = INDEX.get(m);
  if (i === undefined) throw new Error(`ANSUR II has no measure "${m}"`);
  return i;
}

export const ANSUR2: Population = {
  id: "ansur2",
  source: ["ansur2", "ansur2-handbook"],
  sexes: ["female", "male"],
  ageRange: [Math.min(STATS.male.age[0], STATS.female.age[0]), Math.max(STATS.male.age[2], STATS.female.age[2])],
  measures: ANSUR2_MEASURES,
  n: { male: STATS.male.n, female: STATS.female.n },
  marginal: (sex, m) => ({ mean: STATS[sex].mean[at(m)], sd: STATS[sex].sd[at(m)] }),
  conditional: (sex, known) => condition(ANSUR2_MEASURES, STATS[sex], known),
  correlation: (sex, a, b) => STATS[sex].r[at(a) * ANSUR2_MEASURES.length + at(b)],
  caveats: [
    "US Army personnel measured 2010–12; a military, fitness-screened sample.",
    "Body mass index range truncated by enlistment standards: few heavy subjects. Heavy bodies are validated against NHANES, not ANSUR.",
    "Ages 17–58, most under 40: few older subjects.",
    "A military ethnic mix, not that of any national population.",
    "Used for skeletal proportions and their correlations. Its girths validate average and fit bodies only; they never construct soft tissue.",
  ],
};
