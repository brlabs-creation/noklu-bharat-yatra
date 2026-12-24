import type { SimEvent } from "@auto-chaos/game-core";
import { describe, expect, it } from "vitest";
import { concerns, describe as say, hazardName } from "../notices";
import type { SeatMode } from "../store";

const event = (type: SimEvent["type"]) => ({ type, points: 0 }) as SimEvent;
const seats: SeatMode[] = ["driver", "navigator", "jelly_master", "chaos_manager", "all", "watch"];
const who = (type: SimEvent["type"]) => seats.filter((seat) => concerns(event(type), seat));

describe("who sees a message", () => {
  it("shows a refused power only to the Chaos Manager, and an empty ping only to the Navigator", () => {
    expect(who("ability_denied")).toEqual(["chaos_manager", "all"]);
    expect(who("ping_empty")).toEqual(["navigator", "all"]);
    expect(who("bounce_early")).toEqual(["jelly_master", "all"]);
  });
  it("shows everything else to everyone", () => {
    for (const type of ["ability_on", "ping", "mark", "recharge", "major_hit", "perfect_bounce", "fork_entered"] as const) expect(who(type)).toEqual(seats);
  });
});

describe("what an obstacle is called", () => {
  it("uses its local clothes, and falls back to the plain kind", () => {
    expect(hazardName("traffic", "camel_cart")).toBe("Camel cart");
    expect(hazardName("water", "not_painted_yet")).toBe("Water");
    expect(hazardName("breaker")).toBe("Speed breaker");
  });
  it("has words for every new event", () => {
    expect(say({ type: "pit_stop", points: 75 } as SimEvent)?.text).toBe("Pit stop!");
    for (const zone of ["bridge", "roundabout", "market"] as const) expect(say({ type: "zone_clear", points: 100, zone } as SimEvent)?.text).toBeTruthy();
  });
});
