import { randomUUID } from "node:crypto";
import { RULES } from "@auto-chaos/game-core";
import { CHALLENGE_ID, type Challenge, type MatchRecord } from "@auto-chaos/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { acceptMatch, bestAttempts, claimChallenge, createChallenge, getChallenge } from "../challenges";
import { db } from "../db";

const record = (score: number, change: Partial<MatchRecord> = {}, autopilotTicks = 0): MatchRecord =>
  ({
    matchId: randomUUID(),
    roomIdHash: "0123456789ab",
    rulesetVersion: RULES.version,
    mapId: RULES.mapId,
    seed: "ROAD01",
    seedSource: "random",
    startedAt: Date.now() - 60000,
    endedAt: Date.now(),
    crewStatus: "full_crew",
    crew: ["driver", "navigator", "jelly_master", "chaos_manager"].map((role) => ({ role, name: "Secret Asha", reconnects: 0, autopilotTicks, stats: {} })),
    result: { score, durationMs: 60000.4, reason: "destination" },
    ...change,
  }) as unknown as MatchRecord;

const rows = async (text: string, params: unknown[] = []) => (await db()).query<Record<string, never>>(text, params);
const made = async (score = 5000) => {
  const source = record(score);
  await acceptMatch(source, null);
  return { source, challenge: (await createChallenge(source.matchId, "Chai Crew")) as Challenge };
};
const attempt = (c: Challenge) => ({ challengeId: c.id, crewName: "Rivals" });

beforeAll(async () => void (await db()));
afterAll(async () => (await db()).close());

describe("challenges in the database", () => {
  it("makes one unguessable link per match, from the stored score", async () => {
    const { source, challenge } = await made();
    expect(challenge.id).toMatch(CHALLENGE_ID);
    expect(challenge).toMatchObject({ score: 5000, seed: "ROAD01", crewName: "Chai Crew", status: "open", rulesetVersion: RULES.version });
    expect(await createChallenge(source.matchId, "Other name")).toMatchObject({ id: challenge.id, crewName: "Chai Crew" });
    expect(await createChallenge(randomUUID(), "x")).toBe("no_match");
  });

  it("refuses a run that autopilot helped too much, and one without points", async () => {
    const helped = record(9000, {}, 15 * RULES.tickRate + 1);
    expect((await acceptMatch(helped, null)).validation).toBe("assisted");
    expect(await createChallenge(helped.matchId, "x")).toBe("not_valid");
    const zero = record(0);
    await acceptMatch(zero, null);
    expect(await createChallenge(zero.matchId, "x")).toBe("no_score");
  });

  it("goes from open to claimed to completed, and opening it wins nothing", async () => {
    const { challenge } = await made();
    expect((await claimChallenge(challenge.id))?.status).toBe("claimed");
    expect((await bestAttempts(challenge.id)).count).toBe(0);
    expect((await acceptMatch(record(4000), attempt(challenge))).versus).toMatchObject({ outcome: "lost", scoreDelta: -1000 });
    expect((await acceptMatch(record(5000), attempt(challenge))).versus).toMatchObject({ outcome: "tied", scoreDelta: 0 });
    expect((await acceptMatch(record(6000), attempt(challenge))).versus).toMatchObject({ outcome: "won", scoreDelta: 1000, crewName: "Chai Crew", score: 5000 });
    expect((await getChallenge(challenge.id))?.status).toBe("completed");
    expect((await bestAttempts(challenge.id)).best.map((a) => a.score)).toEqual([6000, 5000, 4000]);
  });

  it("compares a match once, even when it is delivered again with another score", async () => {
    const { challenge } = await made();
    const first = record(4000);
    const verdict = await acceptMatch(first, attempt(challenge));
    const again = await Promise.all([1, 2, 3].map(() => acceptMatch({ ...first, result: { ...first.result, score: 99999 } }, attempt(challenge))));
    for (const v of again) expect(v).toEqual(verdict);
    expect((await rows("select 1 from challenge_attempts where challenge_id = $1", [challenge.id])).length).toBe(1);
    expect((await rows("select 1 from analytics_events where name = 'challenge_completed' and props->>'challenge_id' = $1", [challenge.id])).length).toBe(1);
    await expect(rows("update game_matches set score = 99999 where id = $1", [first.matchId])).rejects.toThrow(/cannot be changed/);
  });

  it("does not count an expired or cancelled challenge, or a different road", async () => {
    const { challenge } = await made();
    expect((await acceptMatch(record(9000, { seed: "OTHER1" }), attempt(challenge))).versus).toMatchObject({ outcome: "void", why: "wrong_road" });
    await rows("update challenges set created_at = now() - interval '9 days', expires_at = now() - interval '2 days' where id = $1", [challenge.id]);
    expect((await getChallenge(challenge.id))?.status).toBe("expired");
    expect((await claimChallenge(challenge.id))?.status).toBe("expired");
    expect((await acceptMatch(record(9000), attempt(challenge))).versus).toMatchObject({ outcome: "void", why: "expired" });
    const other = (await made()).challenge;
    await rows("update challenges set status = 'cancelled' where id = $1", [other.id]);
    expect((await acceptMatch(record(9000), attempt(other))).versus).toMatchObject({ outcome: "void", why: "cancelled" });
    expect((await bestAttempts(other.id)).count).toBe(0);
  });

  it("stores no player names", async () => {
    await made();
    const [found] = await rows("select count(*)::int as n from game_matches where record::text like '%Asha%'");
    expect(found!.n).toBe(0);
  });

  it("has row level security on every table", async () => {
    expect(await rows("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity")).toEqual([]);
  });
});
