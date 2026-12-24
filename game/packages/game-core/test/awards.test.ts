import { describe, expect, it } from "vitest";
import { earnedAwards, type RunResult, type RunStats } from "../src";

const run = (reason: RunResult["reason"], stats: Partial<RunStats> = {}): RunResult =>
  ({
    seed: "A", mapId: "m", rulesVersion: "1", score: 900, durationMs: 60_000, reason, intact: false, stability: 50, objective: { kind: "drops", target: 10 }, objectiveDone: false,
    stats: { drops: 30, minorHits: 1, majorHits: 0, closeCalls: 0, perfectBounces: 1, pings: 1, riskyRoutes: 0, abilitiesUsed: 1, shieldBlocks: 0, turboHits: 0, topSpeed: 20, lowestStability: 50, ...stats },
  }) as RunResult;

describe("earned awards", () => {
  it("always gives one praise and one roast, the same for the same run", () => {
    for (const reason of ["destination", "jelly_ejected", "time_up"] as const) {
      const [best, roast] = earnedAwards(run(reason));
      expect([best.roast, roast.roast]).toEqual([false, true]);
      expect(earnedAwards(run(reason))).toEqual([best, roast]);
    }
  });
  it("praises what really stood out", () => {
    expect(earnedAwards(run("destination", { minorHits: 0 }))[0].title).toBe("Not a scratch");
    expect(earnedAwards(run("destination", { lowestStability: 12 }))[0].detail).toContain("12%");
    expect(earnedAwards(run("destination", { perfectBounces: 7 }))[0]).toMatchObject({ title: "Jelly hero", detail: "7 perfect bounces" });
  });
  it("never claims a clean road or a survived jelly that did not happen", () => {
    const fell = { minorHits: 0, lowestStability: 0 };
    expect(earnedAwards(run("jelly_ejected", fell))[0].title).toBe("Drop collector");
    expect(earnedAwards(run("jelly_ejected", { ...fell, drops: 0 }))[0]).toMatchObject({ title: "Full speed", detail: "Touched 72 km/h in an auto" });
    expect(earnedAwards(run("jelly_ejected", { riskyRoutes: 2 }))[0].title).not.toBe("Shortcut boss");
  });
  it("roasts with the real numbers", () => {
    expect(earnedAwards(run("destination", { turboHits: 1 }))[1].detail).toBe("1 crash at full blast");
    expect(earnedAwards(run("jelly_ejected"))[1].title).toBe("Butterfingers");
    expect(earnedAwards(run("destination", { minorHits: 9 }))[1].detail).toContain("9 bumps");
    expect(earnedAwards(run("destination"))[1].title).toBe("Nothing to roast");
  });
  it("does not pick on the person it just praised when someone else earned a joke", () => {
    const [best, roast] = earnedAwards(run("destination", { perfectBounces: 0, closeCalls: 8, minorHits: 12, pings: 0 }));
    expect(best.role).toBe("driver");
    expect(roast.role).not.toBe("driver");
  });
});
