// What an exercise asks of a real body's hands and feet that its poses leave open:
// which way up a hand takes its handle, and which parts rest on the floor.

const set = (...ids: string[]): ReadonlySet<string> => new Set(ids);

/** Which way up a hand takes a handle: palm away, thumb up, or palm towards the inside of the elbow. */
export type HandStyle = "over" | "neutral" | "under";

const UNDER = set("e-curl", "e-bbcurl", "e-ezcurl", "e-preacher", "e-cablecurl", "e-curlm", "e-chinup", "e-wristcurl", "e-cablerow");
const NEUTRAL = set(
  "e-cablefly", "e-pecdeck", "e-row", "e-closepulldown", "e-trapdeadlift", "e-elliptical", "e-rotary", "e-gobletsquat", "e-hammercurl", "e-farmer", "e-lunge",
  "e-splitsquat", "e-stepup", "e-shrug", "e-legpress", "e-legcurl", "e-legext", "e-hacksquat", "e-adduct", "e-abduct", "e-glutekick", "e-kneeraise",
);

/** Bare hands (or forearms) on the floor. */
const HANDS_DOWN = set("e-pushup", "e-burpee", "e-mountain", "e-plank", "e-sideplank");
/** Hands that come down to the floor turn flat on the way, from this height (metres; TUNED). */
const LAND: Readonly<Record<string, number>> = { "e-burpee": 0.4 };

/** What the feet stand on when it is not the floor (metres; the machines' own heights). */
const GROUND: Readonly<Record<string, number>> = { "e-calfraise": 0.109, "e-seatcalf": 0.109, "e-treadmill": 0.17 };
/** How high a body rests on the mat (metres; the mat is 12 mm thick and gives a little: AUTHORED). */
const MAT = 0.01;
const ON_MAT = set("e-glutebridge", "e-pushup", "e-cablecrunch", "e-crunch", "e-russiantwist", "e-plank", "e-sideplank", "e-hollow", "e-deadbug", "e-mountain", "e-burpee");

/** Lying on the back, or sitting on the mat. */
export const LYING = set("e-crunch", "e-deadbug", "e-hollow", "e-russiantwist", "e-glutebridge");
/** Up on planted toes. */
export const ON_TOES = set("e-plank", "e-sideplank", "e-pushup");
/** Palms that stay down. */
export const PALMS_DOWN = set("e-plank", "e-sideplank", "e-pushup", "e-mountain", "e-burpee", "e-glutebridge");
/** Forearms that carry the body. */
export const ON_ELBOWS = set("e-plank", "e-sideplank");
/** Heels that are meant to drop below the step they stand on. */
export const HEELS_DROP = set("e-calfraise", "e-seatcalf");
/** A folded seat is flatter than its skin points say: how much lower it sits (metres; TUNED). */
export const SEAT: Readonly<Record<string, number>> = { "e-russiantwist": 0.01 };

/** Height of what the feet, or a lying back, rest on (metres). */
export const groundOf = (id: string): number => GROUND[id] ?? (ON_MAT.has(id) ? MAT : 0);

export interface HandHold {
  style: HandStyle;
  /** Height of the floor a bare hand is put down on, or null when the hands stay off it. */
  floor: number | null;
  /** How high over that floor a hand starts to turn flat (metres). */
  near?: number;
  /** The forearm lies on the floor too, so the hand points on along it. */
  along: boolean;
}

export const holdOf = (id: string): HandHold => ({
  style: UNDER.has(id) ? "under" : NEUTRAL.has(id) ? "neutral" : "over",
  floor: HANDS_DOWN.has(id) ? groundOf(id) : null,
  near: LAND[id],
  along: ON_ELBOWS.has(id),
});
