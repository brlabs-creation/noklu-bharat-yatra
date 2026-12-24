import { ROLES } from "@auto-chaos/game-core";
import { CLOSE, ROOM_CODE, ROOM_NAME, cleanName } from "@auto-chaos/shared";
import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { metrics } from "../src/metrics";
import { joinCrew, readyCrew, serverRoom, startServer, until, wait } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2601)));
afterAll(() => server.shutdown());

const lobbyOf = (p: { state: { players: { toJSON(): unknown }; hostId: string; phase: string; seed: string } }) =>
  JSON.stringify([p.state.players.toJSON(), p.state.hostId, p.state.phase, p.state.seed]);

describe("lobby", () => {
  it("shows four clients the same lobby and the same role owners", async () => {
    const players = await readyCrew(server);
    expect(players[0]!.room.roomId).toMatch(ROOM_CODE);
    expect(new Set(players.map((p) => p.id)).size).toBe(4);
    await until("the same lobby everywhere", () => new Set(players.map(lobbyOf)).size === 1);
    for (const p of players) expect(p.me.role).toBe(p.role);
    expect(players[3]!.state.hostId).toBe(players[0]!.id);
  });

  it("gives a role to one player only, even when all four ask at once", async () => {
    const players = await joinCrew(server);
    const replies = await Promise.all(players.map((p) => p.ask("claim_role", { role: "driver" })));
    expect(replies.filter((r) => r === "ok")).toHaveLength(1);
    expect(replies.filter((r) => r === "role_taken")).toHaveLength(3);
  });

  it("lets a player swap and release a role, which cancels their ready", async () => {
    const players = await readyCrew(server);
    const [a, b] = players as [(typeof players)[0], (typeof players)[0]];
    expect(await a.ask("release_role")).toBe("ok");
    await until("waiting again", () => b.state.phase === "waiting");
    expect(await b.ask("claim_role", { role: "driver" })).toBe("ok");
    expect(await a.ask("claim_role", { role: "navigator" })).toBe("ok");
    await until("swapped", () => b.me.role === "driver" && a.me.role === "navigator");
    expect(b.me.ready).toBe(false);
    expect(await a.ask("release_role")).toBe("ok");
    expect(await a.ask("ready", { ready: true })).toBe("no_role");
  });

  it("only lets the host reassign seats and start", async () => {
    const players = await readyCrew(server);
    const [host, guest] = players as [(typeof players)[0], (typeof players)[0]];
    expect(await guest.ask("start")).toBe("not_host");
    expect(await guest.ask("assign_role", { playerId: host.id, role: null })).toBe("not_host");
    expect(await host.ask("assign_role", { playerId: guest.id, role: null })).toBe("ok");
    expect(await host.ask("start")).toBe("crew_not_ready");
    expect(await host.ask("assign_role", { playerId: "nobody", role: "driver" })).toBe("unknown_player");
  });

  it("refuses a fifth player and unknown codes", async () => {
    const [host] = await joinCrew(server);
    await expect(server.sdk.joinById(host!.room.roomId, {})).rejects.toThrow();
    await expect(server.sdk.joinById("AAAAAA", {})).rejects.toThrow();
    const full = await server.http.get(`/rooms/${host!.room.roomId}`);
    expect(full.data).toEqual({ phase: "waiting", players: 4, capacity: 4 });
    await expect(server.http.get("/rooms/AAAAAA")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("passes the host role on when the host leaves", async () => {
    const [host, ...friends] = await joinCrew(server);
    // The friends join at the same moment, so the server decides who was first.
    const next = [...friends].sort((a, b) => a.me.order - b.me.order)[0]!;
    await host!.room.leave();
    await until("new host", () => friends.every((p) => p.state.hostId === next.id));
    expect(next.state.players.size).toBe(3);
  });

  it("gives everyone the same start time", async () => {
    const players = await readyCrew(server);
    await players[0]!.ask("start");
    await until("countdown", () => players.every((p) => p.state.phase === "countdown"));
    expect(new Set(players.map((p) => p.state.startAt)).size).toBe(1);
    expect(players[0]!.state.startAt - Date.now()).toBeGreaterThan(2000);
    // Leaving now stops the countdown for everyone.
    await players[2]!.room.leave();
    await until("waiting", () => players[0]!.state.phase === "waiting" && players[0]!.state.startAt === 0);
  });

  it("refuses broken payloads and too many requests without dropping the player", async () => {
    const [p] = await joinCrew(server);
    expect(await p!.ask("claim_role", { role: "boss" })).toBe("bad_payload");
    expect(await p!.ask("ready", { ready: true, score: 99999 })).toBe("bad_payload");
    expect(await p!.ask("rename", { name: "\u202e  \u0000 " })).toBe("bad_payload");
    const replies = await Promise.all(Array.from({ length: 20 }, () => p!.ask("release_role")));
    expect(replies).toContain("rate_limited");
    expect(p!.me.status).toBe("online");
  });

  it("closes an idle room and frees it", async () => {
    const [p, ...rest] = await joinCrew(server);
    const id = p!.room.roomId;
    const before = metrics.rooms;
    const codes: number[] = [];
    for (const q of [p!, ...rest]) q.room.onLeave((code) => codes.push(code));
    serverRoom(server, id).state.expiresAt = Date.now();
    await until("everyone is told", () => codes.length === 4);
    expect(new Set(codes)).toEqual(new Set([CLOSE.roomExpired]));
    await until("the room is gone", () => metrics.rooms === before - 1);
    expect(serverRoom(server, id)).toBeUndefined();
  });

  it("serves health and metrics", async () => {
    expect((await server.http.get("/healthz")).data).toMatchObject({ ok: true });
    const text = String((await server.http.get("/metrics")).data);
    for (const name of ["rooms", "players", "tick_ms", "messages_total", "disconnects_total", "errors_total"]) expect(text).toContain(`auto_chaos_${name}`);
  });

  it("cleans names", () => {
    expect(cleanName("  Asha \u200b\n Rao  ")).toBe("Asha Rao");
    expect(cleanName("🛺".repeat(30))).toBe("🛺".repeat(14));
    expect(cleanName({})).toBe("");
    expect(ROLES).toHaveLength(4);
  });

  it("offers a room option for a fixed road, and refuses junk", async () => {
    const room = await server.sdk.create(ROOM_NAME, { road: "CHAOS" });
    await until("state", () => (room.state as { seed?: string }).seed === "CHAOS");
    await expect(server.sdk.create(ROOM_NAME, { road: "../../etc" })).rejects.toThrow();
    await wait(0);
  });
});
