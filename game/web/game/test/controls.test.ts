import type { Role } from "@auto-chaos/game-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ControlPad, actionForKey } from "../controls";

type Sent = { role: Role; input: Record<string, unknown>; at: number };
let sent: Sent[];
let pad: ControlPad;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("document", { querySelectorAll: () => [] });
  sent = [];
  pad = new ControlPad((role, input) => void sent.push({ role, input: input as Record<string, unknown>, at: Date.now() }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const steers = () => sent.map((m) => m.input.steer);

describe("the slide pad", () => {
  it("sends at most 20 values a second, however fast the finger moves", () => {
    for (let ms = 0; ms < 1000; ms += 8) {
      pad.slide(Math.sin(ms / 90));
      vi.advanceTimersByTime(8);
    }
    expect(sent.length).toBeGreaterThan(15);
    expect(sent.length).toBeLessThanOrEqual(20);
    for (const m of sent) expect(Math.abs(m.input.steer as number)).toBeLessThanOrEqual(1);
  });
  it("always sends where the finger stopped, and zero when it lets go", () => {
    pad.slide(0.2);
    pad.slide(0.5);
    pad.slide(0.75);
    vi.advanceTimersByTime(200);
    expect(steers()).toEqual([0.2, 0.75]);
    pad.slide(0.9);
    pad.slide(0);
    vi.advanceTimersByTime(200);
    expect(steers().at(-1)).toBe(0);
  });
  it("goes back to the middle when the page loses the player", () => {
    pad.slide(-1);
    pad.releaseAll();
    vi.advanceTimersByTime(200);
    expect(steers()).toEqual([-1, 0]);
  });
  it("repeats the held value in the heartbeat, and never passes full lock together with a key", () => {
    pad.slide(0.6);
    pad.heartbeat("driver");
    expect(steers()).toEqual([0.6, 0.6]);
    pad.press("steer_right", "key:ArrowRight");
    expect(steers().at(-1)).toBe(1);
  });
});

describe("one tap", () => {
  it("chooses and fires a power in a single message", () => {
    for (const id of ["shield", "turbo", "magnet"] as const) pad.press(id, "touch:1");
    expect(sent.map((m) => m.input)).toEqual([
      { abilityId: "shield", activate: true },
      { abilityId: "turbo", activate: true },
      { abilityId: "magnet", activate: true },
    ]);
  });
  it("keeps the same keys, for one seat and for four", () => {
    expect(actionForKey("Digit3", "chaos_manager")).toBe("magnet");
    expect(actionForKey("Digit3", "all")).toBe("magnet");
    expect(actionForKey("Digit3", "navigator")).toBe("mark_right");
  });
});
