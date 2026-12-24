import { RULES } from "@auto-chaos/game-core";
import { validate, type MatchRecord } from "@auto-chaos/shared";
import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { website } from "../src/crewRoom";
import { Match } from "../src/match";
import { joinCrew, serverRoom, startServer, until, type Player } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2609)));
afterAll(() => server.shutdown());
const openChallenge = website.openChallenge;
afterEach(() => void (website.openChallenge = openChallenge));

const seated = async (players: Player[]) => {
  for (const p of players) await p.ask("claim_role", { role: p.role });
  for (const p of players) await p.ask("ready", { ready: true });
};

describe("two or three friends", () => {
  it("start with autopilot in the empty seats, but only once the host says so", async () => {
    const players = await joinCrew(server, { road: "CHAOS" }, 2);
    const [host, guest] = players as [Player, Player];
    await seated(players);
    expect(host.state.phase).toBe("waiting");
    expect(await host.ask("start")).toBe("crew_not_ready");
    expect(await guest.ask("autofill", { on: true })).toBe("not_host");
    expect(await host.ask("autofill", { on: "yes" })).toBe("bad_payload");
    expect(await host.ask("autofill", { on: true })).toBe("ok");
    await until("ready", () => guest.state.phase === "ready" && guest.state.autofill);
    expect(await host.ask("start")).toBe("ok");
    await until("playing", () => host.state.phase === "playing", 8000);

    // Autopilot really plays: the empty Jelly Master seat balances, and no person can use it.
    guest.send({ balance: 1 }, { role: "jelly_master" });
    await until("refused", () => guest.rejected.some((r) => r.reason === "not_role_owner"));
    const match = serverRoom(server, host.room.roomId)["match"] as Match;
    await until("autopilot has the seats", () => match.crewRecords().filter((c) => c.empty && c.autopilotTicks > 60).length === 2);
    expect(match.inputs.some((i) => i.role === "jelly_master")).toBe(true);
    const crew = match.crewRecords();
    expect(crew.map((c) => c.name)).toEqual(["Host", "Friend 1", "Autopilot", "Autopilot"]);
    // One second in, far below the 15 seconds that usually decide this.
    expect(validate({ crew } as MatchRecord, RULES.tickRate, 15)).toBe("assisted");
  });

  it("cannot start alone, or with someone who is not ready", async () => {
    const [alone] = await joinCrew(server, {}, 1);
    await alone!.ask("autofill", { on: true });
    await seated([alone!]);
    expect(await alone!.ask("start")).toBe("crew_not_ready");
    const three = await joinCrew(server, {}, 3);
    await three[0]!.ask("autofill", { on: true });
    await seated(three);
    await until("ready", () => three[0]!.state.phase === "ready");
    await three[2]!.ask("ready", { ready: false });
    await until("waiting", () => three[0]!.state.phase === "waiting");
  });

  it("still need four people for a challenge", async () => {
    website.openChallenge = async (id) => ({ id, crewName: "Rivals", score: 900, durationMs: 60000, endReason: "destination", status: "open", createdAt: 0, expiresAt: Date.now() + 60000, mapId: RULES.mapId, rulesetVersion: RULES.version, seed: "CHAOS", maxAutopilotSeconds: 15 });
    const players = await joinCrew(server, { challenge: "A".repeat(22) }, 3);
    await seated(players);
    expect(await players[0]!.ask("autofill", { on: true })).toBe("needs_four");
    expect(await players[0]!.ask("start")).toBe("crew_not_ready");
  });

  it("gets a run with a full autopilot seat marked as assisted by the ordinary 15 second rule too", () => {
    const crew = [{ autopilotTicks: 15 * RULES.tickRate + 1 }, { autopilotTicks: 0 }] as MatchRecord["crew"];
    expect(validate({ crew }, RULES.tickRate, 15)).toBe("assisted");
    expect(validate({ crew: [{ autopilotTicks: 15 * RULES.tickRate }] as MatchRecord["crew"] }, RULES.tickRate, 15)).toBe("valid");
  });
});
