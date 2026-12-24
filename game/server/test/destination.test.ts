import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { joinCrew, readyCrew, startServer, until } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2621)));
afterAll(() => server.shutdown());

describe("choosing where to drive", () => {
  it("starts on the classic road and follows the host's proposal", async () => {
    const [host, ...guests] = await joinCrew(server);
    expect(host!.state.mapId).toBe("highway-fields");
    expect(await host!.ask("destination", { place: "jaipur" })).toBe("ok");
    await until("everyone sees Jaipur", () => guests.every((g) => g.state.mapId === "jaipur"));
  });

  it("lets a majority overrule the host, and gives a tie to the host", async () => {
    const [host, a, b, c] = await joinCrew(server);
    await host!.ask("destination", { place: "jaipur" });
    await a!.ask("destination", { place: "munnar" });
    await until("the tie stays with the host", () => host!.state.mapId === "jaipur" && host!.state.players.get(a!.id)!.vote === "munnar");
    await b!.ask("destination", { place: "munnar" });
    await until("the majority wins", () => host!.state.mapId === "munnar");
    await c!.ask("destination", { place: "jaipur" });
    await until("the host breaks the tie", () => a!.state.mapId === "jaipur");
  });

  it("counts the place a room was made for as the host's vote", async () => {
    const [host, a] = await joinCrew(server, { place: "amritsar" });
    await a!.ask("destination", { place: "munnar" });
    await until("the vote is in", () => host!.state.players.get(a!.id)!.vote === "munnar");
    expect(host!.state.mapId).toBe("amritsar");
  });

  it("asks everybody again after the place changed", async () => {
    const players = await readyCrew(server);
    expect(players[0]!.state.phase).toBe("ready");
    await players[0]!.ask("destination", { place: "leh" });
    await until("nobody is ready", () => players[0]!.state.phase === "waiting" && players.every((p) => !p.me.ready));
    // Voting for the same place again changes nothing.
    await Promise.all(players.map((p) => p.ask("ready", { ready: true })));
    await until("ready again", () => players[0]!.state.phase === "ready");
    await players[1]!.ask("destination", { place: "leh" });
    expect(players[0]!.state.phase).toBe("ready");
  });

  it("refuses unknown places, and any change once the match runs", async () => {
    const players = await readyCrew(server);
    expect(await players[1]!.ask("destination", { place: "atlantis" })).toBe("bad_payload");
    expect(await players[1]!.ask("destination", { place: "jaipur", extra: 1 })).toBe("bad_payload");
    await players[0]!.ask("start");
    await until("countdown", () => players[0]!.state.phase === "countdown");
    expect(await players[0]!.ask("destination", { place: "jaipur" })).toBe("wrong_phase");
  });

  it("counts again when a voter leaves", async () => {
    const [host, a, b] = await joinCrew(server);
    await host!.ask("destination", { place: "jaipur" });
    await a!.ask("destination", { place: "puri" });
    await b!.ask("destination", { place: "puri" });
    await until("Puri", () => host!.state.mapId === "puri");
    await a!.room.leave();
    await until("the host decides again", () => host!.state.mapId === "jaipur");
  });
});
