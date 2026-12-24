import { NAME_MAX, ROOM_NAME, type CrewState } from "@auto-chaos/shared";
import type { Room } from "@colyseus/sdk";
import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { website } from "../src/crewRoom";
import { env } from "../src/env";
import { metrics } from "../src/metrics";
import { Player, cut, startServer, until, wait } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2608)));
afterAll(() => server.shutdown());

const post = (method: string, name: string = ROOM_NAME, body: object = {}) =>
  fetch(`http://localhost:2608/matchmake/${method}/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.status);

describe("the room limit", () => {
  const usual = env.maxRooms;
  const openChallenge = website.openChallenge;
  afterEach(() => {
    env.maxRooms = usual;
    website.openChallenge = openChallenge;
  });

  it("holds when several people make a room at the same moment", async () => {
    env.maxRooms = metrics.rooms + 1;
    // A challenge room has to ask the website first. That is when a second room could slip in.
    website.openChallenge = async () => {
      await wait(900);
      return "challenge_not_found";
    };
    const [first, second] = await Promise.all([post("create", ROOM_NAME, { challenge: "A".repeat(22) }), wait(200).then(() => post("create"))]);
    expect(first).not.toBe(200);
    expect(second).toBe(503);
    const replies = await Promise.all([post("create"), post("create"), post("create")]);
    expect(replies.filter((s) => s === 200)).toHaveLength(1);
    expect(metrics.rooms).toBe(env.maxRooms);
  });

  it("cannot be walked around with another way of matchmaking", async () => {
    const before = metrics.rooms;
    env.maxRooms = 1;
    for (const method of ["joinOrCreate", "join"]) expect(await post(method), method).not.toBe(200);
    expect(metrics.rooms).toBe(before);
  });

  it("counts only rooms that opened", async () => {
    const before = metrics.rooms;
    for (let i = 0; i < 4; i++) expect(await post("create", ROOM_NAME, { road: "../../etc" })).not.toBe(200);
    await wait(100);
    expect(metrics.rooms).toBe(before);
    expect(String((await server.http.get("/metrics")).data)).toContain(`auto_chaos_rooms ${before}`);
  });
});

describe("names", () => {
  it("tells players with the same name apart, and never renames someone who comes back", async () => {
    const join = async (name: string, code?: string) => (code ? server.sdk.joinById(code, { name }) : server.sdk.create(ROOM_NAME, { name })) as unknown as Promise<Room<unknown, CrewState>>;
    const host = await join("Asha");
    const rooms = [host, await join("Asha", host.roomId), await join(" asha ", host.roomId), await join("Venkatanarasimha", host.roomId)];
    const [a, b, c, d] = rooms.map((room, i) => new Player(room, (["driver", "navigator", "jelly_master", "chaos_manager"] as const)[i]!));
    await until("everyone is in", () => a!.state.players?.size === 4);
    const names = () => [a, b, c, d].map((p) => a!.state.players.get(p!.id)?.name);
    expect(names()).toEqual(["Asha", "Asha 2", "asha 3", "Venkatanarasim"]);

    expect(await a!.ask("rename", { name: "Venkatanarasim" })).toBe("ok");
    await until("renamed", () => names()[0] !== "Asha");
    expect(names()[0]).toBe("Venkatanaras 2");
    expect(Array.from(names()[0]!).length).toBeLessThanOrEqual(NAME_MAX);
    // Saving the name you already have keeps it.
    expect(await b!.ask("rename", { name: "Asha 2" })).toBe("ok");
    expect(names()[1]).toBe("Asha 2");

    let back = false;
    c!.room.onReconnect(() => (back = true));
    cut(c!);
    await until("back", () => back);
    expect(names()[2]).toBe("asha 3");
  });
});
