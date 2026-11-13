import { ARM } from "./arm.js";
import { BACK } from "./back.js";
import { CHEST } from "./chest.js";
import { HIP } from "./hip.js";
import { SHOULDER } from "./shoulder.js";
import { THIGH } from "./thigh.js";
import type { MuscleRecord } from "./types.js";

// The muscle records (DESIGN.md §3), Phase 2: shoulder, chest, back, arm, hip
// and thigh, as data. Geometry comes in Phase 3, from these.

export const MUSCLE_LIST: readonly MuscleRecord[] = [...SHOULDER, ...CHEST, ...BACK, ...ARM, ...HIP, ...THIGH];

/** Every muscle record by id. */
export const MUSCLES: Readonly<Record<string, MuscleRecord>> = Object.fromEntries(MUSCLE_LIST.map((m) => [m.id, m]));

export type * from "./types.js";
