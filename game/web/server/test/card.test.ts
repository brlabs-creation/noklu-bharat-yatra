import type { RunResult } from "@auto-chaos/game-core";
import { access } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { drawCard, printable, verdict, type Card } from "../card";

const result = { reason: "destination", stability: 60, stats: { majorHits: 1, minorHits: 2 } } as unknown as RunResult;
const card = { challenge: { crewName: "Chai Crew", score: 12345, durationMs: 70_000, mapId: "highway-fields" }, result, beaten: null } as unknown as Card;

describe("the share card", () => {
  it("says what really happened and has a picture for it", async () => {
    const fell = verdict({ result: { ...result, reason: "jelly_ejected" }, beaten: null });
    expect([verdict(card).ending, fell.ending, verdict({ result, beaten: { crewName: "Rivals", by: 9 } }).ending]).toEqual(["arrived", "fell", "won"]);
    for (const shape of ["card", "story"]) for (const ending of ["arrived", "fell", "won"]) await access(`game/web/server/art/${shape}-${ending}.jpg`);
  });

  it("leaves off a name it cannot draw", () => {
    expect(printable("Chai Crew")).toBe("Chai Crew");
    expect(printable("चाय गैंग")).toBe("A rival crew");
    expect(verdict({ result, beaten: { crewName: "चाय गैंग", by: 9 } }).words).toBe("Beat A rival crew");
  });

  it("comes in the size chat apps want and the size stories want", async () => {
    for (const [shape, size] of [["wide", [1200, 630]], ["story", [1080, 1920]]] as const) {
      const png = Buffer.from(await (await drawCard(card, "https://example.com/c/abc", {}, shape)).arrayBuffer());
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(size);
      if (process.env.KEEP) await (await import("node:fs/promises")).writeFile(`${process.env.KEEP}/card-${shape}.png`, png);
    }
  }, 30_000);
});
