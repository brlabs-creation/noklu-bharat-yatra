import { describe, expect, it } from "vitest";
import { PhaseMachine, SeatMap, canTransition, neutralControls, parseRoleInput } from "../src";

describe("role inputs", () => {
  it("accepts only the fields and ranges that belong to the role", () => {
    expect(parseRoleInput("driver", { steer: -1, brake: true })).toEqual({ steer: -1, brake: true });
    expect(parseRoleInput("driver", { steer: 2 })).toBeNull();
    expect(parseRoleInput("driver", { steer: NaN })).toBeNull();
    expect(parseRoleInput("driver", { bounce: true })).toBeNull();
    expect(parseRoleInput("navigator", { routeChoice: "up" })).toBeNull();
    expect(parseRoleInput("chaos_manager", { abilityId: "nuke" })).toBeNull();
    expect(parseRoleInput("jelly_master", { toString: true })).toBeNull();
    for (const junk of [null, undefined, 4, "x", [], {}]) expect(parseRoleInput("driver", junk)).toBeNull();
  });

  it("rejects a player who does not own the role, stale messages and bad payloads", () => {
    const seats = new SeatMap();
    const c = neutralControls();
    expect(seats.claim("driver", "asha")).toBe(true);
    const send = (playerId: string, seq: number, input: object) => seats.accept(c, { playerId, role: "driver", seq, input });
    expect(send("ravi", 0, { steer: 1 })).toBe("not_role_owner");
    expect(send("asha", 0, { steer: 1 })).toBeNull();
    expect(c.steer).toBe(1);
    expect(send("asha", 0, { steer: -1 })).toBe("stale_sequence");
    expect(send("asha", 1, { steer: 9 })).toBe("bad_payload");
    expect(c.steer).toBe(1);
  });

  it("gives one role to one player unless the developer harness is on", () => {
    const room = new SeatMap();
    expect(room.claim("driver", "asha")).toBe(true);
    expect(room.claim("driver", "ravi")).toBe(false);
    expect(room.claim("navigator", "asha")).toBe(false);
    expect(room.release("driver", "ravi")).toBe(false);
    expect(room.release("driver", "asha")).toBe(true);
    expect(room.claim("driver", "ravi")).toBe(true);
    const harness = new SeatMap(true);
    expect(harness.claim("driver", "dev") && harness.claim("navigator", "dev")).toBe(true);
  });
});

describe("phases", () => {
  it("walks the normal round and refuses illegal jumps", () => {
    const m = new PhaseMachine();
    expect(m.go("playing")).toBe(false);
    for (const p of ["loading", "role_select", "countdown", "playing", "paused", "countdown", "playing", "results", "countdown"] as const) {
      expect(m.go(p), p).toBe(true);
    }
    expect(canTransition("results", "playing")).toBe(false);
    expect(canTransition("role_select", "results")).toBe(false);
  });
});
