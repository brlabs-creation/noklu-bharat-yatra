import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CrewRoom } from "../src/crewRoom";
import { drivingCrew, serverRoom, startServer, until, wait } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2602)));
afterAll(() => server.shutdown());

describe.concurrent("a running match", () => {
  it("only takes a role's controls from the player who holds it", async () => {
    const players = await drivingCrew(server);
    const [driver, navigator, jelly, chaos] = players as [(typeof players)[0], (typeof players)[0], (typeof players)[0], (typeof players)[0]];
    const sim = serverRoom(server, driver.room.roomId).state.sim;
    navigator.send({ steer: 1 }, { role: "driver" });
    navigator.send({ steer: 1 });
    jelly.send({ balance: 5 });
    chaos.send({ activate: true, cooldown: 0 });
    chaos.send({ score: 1_000_000 });
    driver.send({ steer: Number.NaN });
    driver.send("steer left");
    await until("all refused", () => navigator.rejected.length === 2 && jelly.rejected.length === 1 && chaos.rejected.length === 2 && driver.rejected.length === 2);
    expect(navigator.rejected.map((r) => r.reason)).toEqual(["not_role_owner", "bad_payload"]);
    expect([...jelly.rejected, ...chaos.rejected, ...driver.rejected].every((r) => r.reason === "bad_payload")).toBe(true);
    expect(sim.steer).toBe(0);
    expect(sim.score).toBeLessThan(1000);

    driver.send({ steer: 1 });
    await until("everyone sees the wheel turn", () => players.every((p) => p.state.sim.steer === 1));
  });

  it("ignores stale and repeated sequence numbers", async () => {
    const [driver] = await drivingCrew(server);
    driver!.send({ steer: 1 }, { seq: 10 });
    driver!.send({ steer: -1 }, { seq: 10 });
    driver!.send({ steer: -1 }, { seq: 4 });
    driver!.send({ steer: -1 }, { seq: -3 });
    driver!.send({ steer: -1 }, { seq: 1.5 });
    await until("refusals", () => driver!.rejected.length === 4);
    expect(driver!.rejected.map((r) => r.reason)).toEqual(["stale_sequence", "stale_sequence", "bad_payload", "bad_payload"]);
    await until("the first one counted", () => driver!.me.ack === 10 && driver!.state.sim.steer === 1);
  });

  it("holds back a burst of inputs, and drops a client that floods", async () => {
    const players = await drivingCrew(server);
    const [driver, navigator] = players as [(typeof players)[0], (typeof players)[0]];
    for (let i = 0; i < 80; i++) driver.send({ steer: i % 2 ? 1 : -1 });
    await until("rate limited", () => driver.rejected.some((r) => r.reason === "rate_limited"));
    expect(driver.me.status).toBe("online");
    expect(driver.me.ack).toBeLessThan(60);
    for (let i = 0; i < 400; i++) navigator.send({ ping: true });
    await until("the flooder lost the connection", () => driver.state.players.get(navigator.id)?.status !== "online");
  });

  it("returns held controls to neutral when a player goes quiet, then lets autopilot cover", async () => {
    const players = await drivingCrew(server);
    const driver = players[0]!;
    driver.send({ steer: 1, brake: true });
    await until("held", () => players[1]!.state.sim.steer === 1);
    const at = Date.now();
    await until("neutral", () => players[1]!.state.sim.steer === 0 && !players[1]!.state.sim.brake);
    expect(Date.now() - at).toBeLessThan(1200);
    await until("autopilot", () => driver.me.autopilot);
    driver.send({ steer: 0 });
    await until("the seat is back", () => !driver.me.autopilot);
    expect(driver.rejected).toEqual([]);
  });

  it("shows all four clients the same events", async () => {
    const players = await drivingCrew(server, { road: "CHAOS" });
    const stops = players.map((p) => p.play());
    await wait(9000);
    stops.forEach((stop) => stop());
    const last = Math.min(...players.map((p) => p.events.at(-1)?.id ?? 0));
    expect(last).toBeGreaterThan(5);
    const logs = players.map((p) => JSON.stringify(p.events.filter((e) => e.id <= last)));
    expect(new Set(logs).size).toBe(1);
    // Events arrive in order, without gaps or repeats.
    expect(players[0]!.events.map((e) => e.id)).toEqual(players[0]!.events.map((_, i) => i));
  });
});

describe("a slow and uneven network", () => {
  /**
   * Delays what the server sends, but keeps it in order, as a real connection does.
   * Colyseus' own simulator times each message alone, so a falling delay lets new patches overtake old ones.
   */
  function slowNetwork(room: CrewRoom) {
    type Raw = { raw(data: Uint8Array, ...rest: unknown[]): void };
    const proto = Object.getPrototypeOf(room.clients[0]) as Raw;
    const send = proto.raw;
    const lines = new Map<Raw, (() => void)[]>();
    let delay = 0;
    proto.raw = function (this: Raw, data, ...rest) {
      const line = lines.get(this) ?? [];
      lines.set(this, line);
      // The buffer is reused, so keep a copy.
      const copy = Uint8Array.from(data);
      line.push(() => send.call(this, copy, ...rest));
      setTimeout(() => line.shift()!(), delay);
    };
    return { set: (ms: number) => void (delay = ms), stop: () => void (proto.raw = send) };
  }

  it("changes when inputs arrive but never lets clients disagree about the score", async () => {
    const players = await drivingCrew(server, { road: "CHAOS" });
    const room = serverRoom(server, players[0]!.room.roomId);
    const network = slowNetwork(room);
    const stops = players.map((p) => p.play());
    for (const ms of [120, 300, 60, 220, 160]) {
      network.set(ms);
      await wait(1500);
    }
    stops.forEach((stop) => stop());
    network.set(0);
    // Freeze the run, then every client must settle on exactly the server's numbers.
    room.setFixedTimestep(() => {}, 30);
    // Decimals travel as 32-bit numbers, so compare them at that precision.
    const view = (s: { sim: { toJSON(): unknown } }) => JSON.stringify(s.sim.toJSON(), (_, v: unknown) => (typeof v === "number" ? Math.fround(v) : v));
    await until("agreement", () => players.every((p) => view(p.state) === view(room.state)));
    expect(room.state.sim.score).toBeGreaterThan(0);
    // Let the last delayed messages out before the network goes back to normal.
    await wait(200);
    network.stop();
  });
});
