// Picks how much to draw from how long frames take, for `quality: "auto"`.

/** Usual frame time, in ms, that calls for less work: slower than 40 frames a second. */
const SLOW = 25;
/** A round of steps that wins less than this share was not limited by drawing. */
const GAIN = 0.08;

/** What each level gives up, in order. */
export const LEVELS = [
  { pixelRatio: Infinity, occlusion: true, shadowMap: 2048 },
  { pixelRatio: 1.5, occlusion: true, shadowMap: 2048 },
  { pixelRatio: 1.5, occlusion: false, shadowMap: 2048 },
  { pixelRatio: 1, occlusion: false, shadowMap: 1024 },
] as const;

/**
 * Steps down a level while frames are slow. If all the steps together win
 * nothing (a display capped at 30, a busy processor) it goes back to the top
 * and stays there.
 */
export class Pace {
  level = 0;
  private count = 0;
  private spent = 0;
  private longest = 0;
  private first = 0;
  private settled = false;

  /** Tell it how long the last frame took; returns the level to draw the next one at. */
  frame(ms: number): number {
    if (this.settled) return this.level;
    this.count++;
    this.spent += ms;
    this.longest = Math.max(this.longest, ms);
    if (this.count < 30 && (this.count < 8 || this.spent < 1500)) return this.level;
    // The mean, less one stall: a shader compiling, a tab in the background.
    const typical = (this.spent - this.longest) / (this.count - 1);
    this.count = this.spent = this.longest = 0;
    if (typical <= SLOW) return this.level;
    if (this.level === 0) this.first = typical;
    if (this.level < LEVELS.length - 1) return ++this.level;
    this.settled = true;
    if (typical > this.first * (1 - GAIN)) this.level = 0;
    return this.level;
  }
}
