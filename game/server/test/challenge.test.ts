import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOM_NAME, type Challenge, type MatchRecord, type Verdict } from "@auto-chaos/shared";
import type { ColyseusTestServer } from "@colyseus/testing";
import { RULES } from "@auto-chaos/game-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { website } from "../src/crewRoom";
import { Outbox, WebsiteError } from "../src/website";
import { joinCrew, startServer, until } from "./crew";

let server: ColyseusTestServer;
beforeAll(async () => void ({ server } = await startServer(2611)));
afterAll(() => server.shutdown());

const base: Challenge = { id: "A".repeat(22), crewName: "Chai Crew", score: 5000, durationMs: 60000, endReason: "destination", mapId: RULES.mapId, rulesetVersion: RULES.version, seed: "ROAD42", maxAutopilotSeconds: 15, status: "open", createdAt: 0, expiresAt: Date.now() + 1e9 };
const create = (extra: object) => server.sdk.create(ROOM_NAME, { name: "Host", challenge: base.id, ...extra });

describe("a room for a challenge", () => {
  it("takes the road and score from the website, not from the player", async () => {
    website.openChallenge = async () => base;
    const room = await create({ road: "MYROAD" });
    await until("state", () => (room.state as { seed?: string }).seed);
    const state = room.state as { seed: string; challenge: string };
    expect(state.seed).toBe("ROAD42");
    expect(JSON.parse(state.challenge)).toMatchObject({ score: 5000, crewName: "Chai Crew" });
    await room.leave();
  });
  it.each([
    ["challenge_over", { ...base, status: "expired" as const }],
    ["challenge_over", { ...base, status: "cancelled" as const }],
    ["challenge_rules", { ...base, rulesetVersion: "older" }],
    ["challenge_not_found", "challenge_not_found" as const],
    ["challenge_unavailable", "challenge_unavailable" as const],
  ])("is refused with %s", async (code, found) => {
    website.openChallenge = async () => found;
    await expect(create({})).rejects.toThrow(code);
  });
});

describe("crew name and looks", () => {
  it("lets only the host name the crew, and refuses rude names", async () => {
    const [host, friend] = await joinCrew(server);
    expect(host!.state.crewName).toBe("Host's crew");
    expect(await friend!.ask("crew_name", { name: "Mine" })).toBe("not_host");
    expect(await host!.ask("crew_name", { name: "chutiya gang" })).toBe("rude_name");
    expect(await host!.ask("crew_name", { name: "Chai Crew" })).toBe("ok");
    expect(await friend!.ask("look", { look: "shades" })).toBe("ok");
    expect(await friend!.ask("look", { look: "crown" })).toBe("bad_payload");
    await until("everyone sees both", () => host!.state.crewName === "Chai Crew" && host!.state.players.get(friend!.id)?.look === "shades");
    expect(await host!.ask("make_challenge")).toBe("wrong_phase");
  });
});

describe("the outbox", () => {
  const record = { matchId: "0b0e7a52-7c0e-4c8e-9d8e-3f6c1a2b4d5e", crew: [{ name: "Asha" }] } as unknown as MatchRecord;
  const verdict: Verdict = { validation: "valid", versus: null };
  const files = (dir: string) => readdir(join(dir, "outbox"));

  it("keeps a result until the website has it, also after a restart, and never sends names", async () => {
    const dir = await mkdtemp(join(tmpdir(), "outbox-"));
    const sent: string[] = [];
    let up = false;
    const send = async (d: unknown) => {
      sent.push(JSON.stringify(d));
      if (!up) throw new Error("website down");
      return verdict;
    };
    const first = new Outbox(dir, send);
    let answer: Verdict | null = null;
    await first.add({ record, attempt: null }, (v) => (answer = v));
    expect(answer).toBeNull();
    expect(await files(dir)).toHaveLength(1);
    up = true;
    await new Outbox(dir, send).retry();
    expect(await files(dir)).toHaveLength(0);
    expect(sent.join("")).not.toContain("Asha");
  });
  it("tells the room once a retry works", async () => {
    let tries = 0;
    const box = new Outbox(await mkdtemp(join(tmpdir(), "outbox-")), async () => {
      if (++tries < 3) throw new Error("down");
      return verdict;
    });
    let answer: Verdict | null = null;
    await box.add({ record, attempt: null }, (v) => (answer = v));
    await box.retry();
    expect(answer).toBeNull();
    await box.retry();
    expect(answer).toEqual(verdict);
  });
  it("sets a refused result aside instead of asking for ever", async () => {
    const dir = await mkdtemp(join(tmpdir(), "outbox-"));
    let tries = 0;
    const box = new Outbox(dir, async () => {
      tries++;
      throw new WebsiteError(400, "bad_payload");
    });
    await box.add({ record, attempt: null }, () => {});
    await box.retry();
    expect(tries).toBe(1);
    expect((await files(dir))[0]).toMatch(/refused$/);
  });
});
