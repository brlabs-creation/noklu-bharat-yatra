import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RULES, replayRun } from "@auto-chaos/game-core";
import type { MatchRecord } from "@auto-chaos/shared";
import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { finalizer } from "../src/crewRoom";
import { metrics } from "../src/metrics";
import { FileResultStore, MatchFinalizer, MemoryResultStore } from "../src/results";
import { drivingCrew, serverRoom, startServer, until } from "./crew";

let server: ColyseusTestServer;
let store: MemoryResultStore;
beforeAll(async () => void ({ server, store } = await startServer(2604)));
afterAll(() => server.shutdown());

describe.concurrent("finishing", () => {
  it("lets four clients drive a whole road, then stores one record that replays to the same score", { timeout: 120000 }, async () => {
    const told: MatchRecord[] = [];
    const players = await drivingCrew(server, { road: "CHAOS" });
    const id = players[0]!.state.matchId;
    finalizer.onFinalized((r) => void (r.matchId === id && told.push(r)));
    const stops = players.map((p) => p.play());
    await until("everyone has the record", () => players.every((p) => p.record), 100000);
    stops.forEach((stop) => stop());

    const record = players[0]!.record!;
    expect(new Set(players.map((p) => p.state.record)).size).toBe(1);
    expect(record).toMatchObject({ matchId: id, rulesetVersion: RULES.version, mapId: RULES.mapId, seed: "CHAOS", seedSource: "requested", crewStatus: "full_crew" });
    expect(record.result.reason).toBe("destination");
    expect(record.result.score).toBe(players[3]!.state.sim.score);
    expect(record.crew.map((c) => c.role).sort()).toEqual(["chaos_manager", "driver", "jelly_master", "navigator"]);
    // The score can be proved from the inputs alone.
    expect(replayRun(record.seed, store.inputs.get(id)!, record.mapId)).toEqual(record.result);
    expect(told).toHaveLength(1);

    // A later request with a better score changes nothing.
    const cheat = structuredClone(record);
    cheat.result.score = 999999;
    const again = await finalizer.finalizeMatch(cheat, []);
    expect(again.created).toBe(false);
    expect(again.record).toEqual(record);
    expect(told).toHaveLength(1);
    players[1]!.room.send("match_finished" as never, cheat as never);
    expect(await players[0]!.ask("start")).toBe("wrong_phase");

    // Everyone has to agree before the crew goes again on a new road.
    for (const p of players.slice(0, 3)) await p.ask("again");
    expect(players[0]!.state.phase).toBe("results");
    await players[3]!.ask("again");
    await until("back in the lobby", () => players.every((p) => p.state.phase === "ready" && p.state.record === "" && p.state.seed !== "CHAOS"));
    expect(await players[0]!.ask("start")).toBe("ok");
    await until("a new match", () => players.every((p) => p.state.matchId && p.state.matchId !== id));
  });

  it("marks a match as assisted when a crew stops playing, and closes the room when results expire", { timeout: 120000 }, async () => {
    const players = await drivingCrew(server);
    // Only the Jelly Master stays, and tips the jelly over.
    const push = setInterval(() => players[2]!.send({ balance: 1 }), 100);
    await until("the end", () => players.every((p) => p.record), 100000);
    clearInterval(push);
    const record = players[0]!.record!;
    expect(record.crewStatus).toBe("assisted");
    expect(record.crew.find((c) => c.role === "driver")!.autopilotTicks).toBeGreaterThan(0);
    expect(replayRun(record.seed, store.inputs.get(record.matchId)!, record.mapId)).toEqual(record.result);
    const id = players[0]!.room.roomId;
    serverRoom(server, id).state.expiresAt = 0;
    await until("closed", () => !serverRoom(server, id));
  });
});

describe("result store", () => {
  it("writes a match once, also when two writes race", async () => {
    const dir = await mkdtemp(join(tmpdir(), "chaos-"));
    try {
      const once = new MatchFinalizer(new FileResultStore(dir));
      const make = (score: number) => ({ matchId: "m-1", result: { score } }) as MatchRecord;
      const both = await Promise.allSettled([once.finalizeMatch(make(1), []), once.finalizeMatch(make(2), [])]);
      expect(both.filter((r) => r.status === "fulfilled" && r.value.created)).toHaveLength(1);
      const kept = await new FileResultStore(dir).get("m-1");
      expect((await once.finalizeMatch(make(3), [])).record).toEqual(kept);
      await expect(new FileResultStore(dir).get("../secrets")).rejects.toThrow();
      expect(await new FileResultStore(dir).get("m-2")).toBeNull();
    } finally {
      await rm(dir, { recursive: true });
    }
  });

  it("keeps tick work small", () => {
    const t = metrics.tickTimes();
    console.log(`tick work ms: p50 ${t.p50.toFixed(3)}, p95 ${t.p95.toFixed(3)}, p99 ${t.p99.toFixed(3)}, max ${t.max.toFixed(3)}`);
    expect(t.p95).toBeLessThan(5);
  });
});
