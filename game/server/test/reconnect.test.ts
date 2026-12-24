import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cut, drivingCrew, readyCrew, startServer, until, wait } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2603)));
afterAll(() => server.shutdown());

// RECONNECT_SECONDS is 3 in tests.
describe.concurrent("losing the connection", () => {
  it("covers the seat with autopilot, then gives it back to the same player", async () => {
    const players = await drivingCrew(server);
    const [driver, friend] = players as [(typeof players)[0], (typeof players)[0]];
    const seen = () => friend.state.players.get(driver.id)!;
    let drops = 0;
    let returns = 0;
    driver.room.onDrop(() => drops++);
    driver.room.onReconnect(() => returns++);
    const seat = driver.id;
    driver.room.reconnection.minDelay = 600;
    driver.room.reconnection.delay = 600;
    cut(driver);
    await until("friends see it", () => seen().status === "away" && seen().autopilot);
    expect(seen().graceEndsAt).toBeGreaterThan(Date.now());
    const tick = friend.state.sim.tick;
    await until("the match goes on", () => friend.state.sim.tick > tick + 5);
    await until("back in the seat", () => returns === 1 && seen().status === "online" && !seen().autopilot);
    expect(drops).toBe(1);
    expect(driver.id).toBe(seat);
    expect(seen().role).toBe("driver");
    await until("caught up", () => Math.abs(driver.state.sim.tick - friend.state.sim.tick) < 6);
    driver.send({ steer: -1 });
    await until("in control again", () => friend.state.sim.steer === -1);
  });

  it("lets a reloaded page take its seat back with the saved token", async () => {
    const players = await drivingCrew(server);
    const [driver, friend] = players as [(typeof players)[0], (typeof players)[0]];
    const token = driver.room.reconnectionToken;
    driver.room.reconnection.enabled = false;
    cut(driver);
    await until("away", () => friend.state.players.get(driver.id)!.status === "away");
    const back = await server.sdk.reconnect(token);
    expect(back.sessionId).toBe(driver.id);
    await until("online", () => friend.state.players.get(driver.id)!.status === "online");
  });

  it("keeps autopilot in the seat when the player never returns", async () => {
    const players = await drivingCrew(server);
    const [driver, friend] = players as [(typeof players)[0], (typeof players)[0]];
    const token = driver.room.reconnectionToken;
    driver.room.reconnection.enabled = false;
    cut(driver);
    await until("gone", () => friend.state.players.get(driver.id)!.status === "gone", 6000);
    expect(friend.state.players.get(driver.id)!.autopilot).toBe(true);
    expect(friend.state.phase).toBe("playing");
    expect(friend.state.hostId).not.toBe(driver.id);
    await expect(server.sdk.reconnect(token)).rejects.toThrow();
  });

  it("stops the countdown, and frees the seat in the lobby when time runs out", async () => {
    const players = await readyCrew(server);
    const [host, friend] = players as [(typeof players)[0], (typeof players)[0]];
    await host.ask("start");
    friend.room.reconnection.enabled = false;
    cut(friend);
    await until("no countdown", () => host.state.phase === "waiting" && host.state.players.get(friend.id)?.status === "away");
    expect(host.state.startAt).toBe(0);
    await until("seat freed", () => host.state.players.size === 3, 6000);
    const late = await server.sdk.joinById(host.room.roomId, { name: "Late" });
    await until("a new friend fits", () => host.state.players.size === 4);
    expect(late.sessionId).not.toBe(friend.id);
    await wait(0);
  });
});
