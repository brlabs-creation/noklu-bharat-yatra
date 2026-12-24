import type { Tier } from "../store";

/** How many canvas pixels are drawn per CSS pixel. */
export const SHARPNESS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

/** Where each tier starts, and the tier that takes over when it is too much. */
const START: Record<Tier, number> = { high: 1.75, medium: 1.5, low: 1.25 };
const NEXT: Partial<Record<Tier, Tier>> = { high: "medium", medium: "low" };

const SMOOTH_FPS = 45;
/** Below this, help comes sooner. */
const VERY_SLOW_FPS = 24;
/** Above this much processor work per frame, drawing fewer pixels does not help. */
const BUSY_MS = 14;
const SLOW_SECONDS = 3;
const GOOD_SECONDS = 6;
/** After any change the picture is left alone for this long. */
const SETTLE_SECONDS = 3;
const RETRY_SECONDS = 30;

export type Pace = { tier: Tier; sharpness: number; even: boolean };

/**
 * Keeps the frame rate steady. It gets one measurement a second and changes one thing at a time:
 * how sharp the picture is (up and down), how much is drawn (only down), and as a last step an even 30 frames a second,
 * which looks calmer than a rate that swings between 25 and 50.
 */
export class Governor {
  pace: Pace;
  private slow = 0;
  private good = 0;
  private wait = 0;
  private sinceStep = Infinity;
  private retry = RETRY_SECONDS;

  /**
   * `most` is the sharpest this screen can show. With `chosen`, the player picked the tier, so that never changes by itself.
   * Someone who picked the best picture gets it whatever it costs. The lighter choices are about smoothness, so sharpness still follows the device.
   */
  constructor(tier: Tier, private readonly most: number, private readonly chosen = false) {
    this.pace = { tier, sharpness: this.fit(START[tier]), even: false };
  }

  private fit(wanted: number) {
    return Math.max(SHARPNESS[0], ...SHARPNESS.filter((s) => s <= Math.min(wanted, this.most)));
  }

  private step(by: -1 | 1): number | null {
    const next = SHARPNESS[SHARPNESS.indexOf(this.pace.sharpness as (typeof SHARPNESS)[number]) + by];
    return next === undefined || next > this.most ? null : next;
  }

  /** `fps` over the last second, and the processor time of an average frame in it. Returns true when the pace has changed. */
  measure(fps: number, workMs: number): boolean {
    if (this.chosen && this.pace.tier === "high") return false;
    this.sinceStep++;
    if (this.wait > 0) return (this.wait--, false);
    const { even } = this.pace;
    const slow = fps < (even ? 26 : SMOOTH_FPS);
    // At an even 30 there is room for more only if a frame would also fit into a 60th of a second.
    const good = even ? workMs < BUSY_MS * 0.7 : fps > 55;
    // One good second in between does not make a slow device fast.
    this.slow = slow ? this.slow + (fps < VERY_SLOW_FPS ? 2 : 1) : Math.max(0, this.slow - 1);
    this.good = good && !slow ? this.good + 1 : 0;
    if (this.slow >= SLOW_SECONDS) return this.ease(workMs);
    if (this.good >= GOOD_SECONDS && this.sinceStep >= this.retry) return this.lift();
    return false;
  }

  private ease(workMs: number): boolean {
    // A step up that had to be taken back is tried again later and later.
    if (this.sinceStep < 12) this.retry = Math.min(this.retry * 2, 600);
    const { tier, sharpness, even } = this.pace;
    const softer = this.step(-1);
    const lighter = this.chosen ? undefined : NEXT[tier];
    if (workMs < BUSY_MS && softer !== null && sharpness > 1) return this.set({ sharpness: softer });
    if (lighter) return this.set({ tier: lighter });
    if (workMs < BUSY_MS && softer !== null) return this.set({ sharpness: softer });
    if (!even) return this.set({ even: true });
    // Still too slow for 30. Fewer pixels are the only thing left to give.
    return softer !== null && this.set({ sharpness: softer });
  }

  private lift(): boolean {
    if (this.pace.even) return this.set({ even: false });
    const sharper = this.step(1);
    return sharper !== null && this.set({ sharpness: sharper });
  }

  private set(change: Partial<Pace>): boolean {
    this.pace = { ...this.pace, ...change };
    this.slow = this.good = this.sinceStep = 0;
    this.wait = SETTLE_SECONDS;
    return true;
  }
}
