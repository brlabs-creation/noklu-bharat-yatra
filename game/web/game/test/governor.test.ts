import { describe, expect, it } from "vitest";
import { Governor } from "../scene/governor";

/** Runs a made-up device for some seconds. `device` says how fast it is at a given pace. */
function drive(g: Governor, seconds: number, device: (g: Governor) => { fps: number; work: number }) {
  const changes: string[] = [];
  for (let t = 0; t < seconds; t++) {
    const { fps, work } = device(g);
    if (g.measure(g.pace.even ? Math.min(30, fps) : fps, work)) changes.push(`${t}: ${g.pace.tier} ${g.pace.sharpness}${g.pace.even ? " even" : ""}`);
  }
  return changes;
}

describe("the frame-rate governor", () => {
  it("starts a phone sharper than before, and never above what the screen shows", () => {
    expect(new Governor("medium", 3).pace).toEqual({ tier: "medium", sharpness: 1.5, even: false });
    expect(new Governor("high", 1).pace.sharpness).toBe(1);
  });

  it("makes the picture sharper on a phone that is fast enough, up to 2", () => {
    const g = new Governor("medium", 3);
    drive(g, 120, () => ({ fps: 60, work: 6 }));
    expect(g.pace).toEqual({ tier: "medium", sharpness: 2, even: false });
  });

  it("settles instead of flickering when one step up is too much", () => {
    const g = new Governor("medium", 3);
    const changes = drive(g, 600, ({ pace }) => ({ fps: pace.sharpness > 1.5 ? 40 : 60, work: 6 }));
    expect(g.pace.tier).toBe("medium");
    // Ten minutes: a few careful tries, further and further apart.
    expect(changes.length).toBeLessThanOrEqual(10);
    for (const [i, c] of changes.entries()) if (i) expect(parseInt(c) - parseInt(changes[i - 1]!)).toBeGreaterThanOrEqual(6);
  });

  it("draws fewer pixels when the graphics chip is the limit", () => {
    const g = new Governor("medium", 3);
    drive(g, 40, ({ pace }) => ({ fps: 60 / pace.sharpness, work: 5 }));
    expect(g.pace).toMatchObject({ tier: "medium", sharpness: 1.25 });
  });

  it("draws less, then settles on an even 30, when the processor is the limit", () => {
    const g = new Governor("medium", 3);
    drive(g, 60, ({ pace }) => ({ fps: pace.tier === "medium" ? 32 : 38, work: 25 }));
    expect(g.pace).toEqual({ tier: "low", sharpness: 1.5, even: true });
  });

  it("settles when the rate hovers around the limit", () => {
    const g = new Governor("low", 1);
    let t = 0;
    drive(g, 40, ({ pace }) => ({ fps: pace.sharpness < 1 ? 44 : t++ % 3 ? 42 : 47, work: 15 }));
    expect(g.pace.even).toBe(true);
  });

  it("gives up pixels last when even 30 is too much", () => {
    const g = new Governor("low", 3);
    drive(g, 60, ({ pace }) => ({ fps: 18 / pace.sharpness, work: 30 }));
    expect(g.pace).toEqual({ tier: "low", sharpness: 0.75, even: true });
  });

  it("goes back to 60 when there is clearly room", () => {
    const g = new Governor("low", 3);
    drive(g, 20, () => ({ fps: 35, work: 25 }));
    expect(g.pace.even).toBe(true);
    drive(g, 45, () => ({ fps: 60, work: 5 }));
    expect(g.pace.even).toBe(false);
  });

  it("leaves the player's own choice alone", () => {
    const g = new Governor("high", 2, true);
    expect(drive(g, 60, () => ({ fps: 15, work: 60 }))).toEqual([]);
    expect(g.pace).toEqual({ tier: "high", sharpness: 1.75, even: false });
    // Someone who asked for the smoothest game still gets fewer pixels when that is what it takes.
    const low = new Governor("medium", 2, true);
    drive(low, 60, ({ pace }) => ({ fps: 40 / pace.sharpness, work: 5 }));
    expect(low.pace).toMatchObject({ tier: "medium", sharpness: 0.75 });
  });
});
