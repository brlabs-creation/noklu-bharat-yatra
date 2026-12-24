import type { Course, Scenery, Zone } from "@auto-chaos/game-core";

const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The land is level this far out, which covers both branches of a fork. */
export const FLAT = 23;
/** Where the river bank under a bridge starts. */
export const BANK = 6.2;
/** Beyond this the lake, canal or sea begins. A canal ends again at the far bank. */
export const SHORE = 28;
export const FAR_BANK = 40;

/** The shape of the land in one place. The road never leaves it, so nothing here touches the rules. */
export class Land {
  constructor(private readonly course: Course, readonly look: Scenery) {}

  /** The bridge at this spot, if any. */
  bridge(s: number): Zone | undefined {
    return this.course.zones.find((z) => z.kind === "bridge" && s > z.from + 4 && s < z.to - 4);
  }

  isWater(s: number, offset: number): boolean {
    const far = Math.abs(offset);
    if (far > BANK && far < 92 && this.bridge(s)) return true;
    const { water } = this.look;
    if (!water || far < SHORE || (water.side !== 0 && Math.sign(offset) !== water.side)) return false;
    return water.kind !== "canal" || far < FAR_BANK;
  }

  height(s: number, offset: number): number {
    const far = Math.abs(offset);
    if (far >= BANK && this.bridge(s)) return -2.3;
    if (this.isWater(s, offset)) return -0.75;
    const { water, ground } = this.look;
    const open = water && water.kind !== "canal" && (water.side === 0 || Math.sign(offset) === water.side);
    if (open) return -0.06;
    const relief = ground.relief;
    return -0.06 + ease(FLAT, 62, far) * relief * (2.6 * Math.sin(s / 41 + offset / 27) + 1.9 * Math.sin(s / 23 - offset / 33) + far * 0.045);
  }
}
