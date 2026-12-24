import { RULES } from "@auto-chaos/game-core";
import { describe, expect, it } from "vitest";
import { compare, validate, type Challenge } from "../src/challenge";
import { parseEvent } from "../src/analytics";
import { isRude } from "../src/moderation";
import { seal, signRequest, unseal, verifyRequest } from "../src/signing";

const NOW = 1_800_000_000_000;
const challenge: Challenge = { id: "a".repeat(22), crewName: "Chai Crew", score: 5000, durationMs: 60000, endReason: "destination", mapId: "highway-fields", rulesetVersion: RULES.version, seed: "ROAD01", maxAutopilotSeconds: 15, status: "claimed", createdAt: NOW - 1000, expiresAt: NOW + 1000 };
const rival = { matchId: "rival", mapId: "highway-fields", rulesetVersion: RULES.version, seed: "ROAD01", startedAt: NOW, score: 5001 };
const judge = (c: Partial<Challenge>, r: Partial<typeof rival>, v: "valid" | "assisted" = "valid") => compare({ ...challenge, ...c }, { ...rival, ...r }, v, "source");

describe("comparing a rival run", () => {
  it("is won only with a higher score", () => {
    expect(judge({}, { score: 5001 })).toEqual({ outcome: "won", scoreDelta: 1, why: null });
    expect(judge({}, { score: 5000 })).toEqual({ outcome: "tied", scoreDelta: 0, why: null });
    expect(judge({}, { score: 4990 })).toEqual({ outcome: "lost", scoreDelta: -10, why: null });
  });
  it("counts a run that started in time, even if the challenge has expired since", () => {
    expect(judge({ status: "expired" }, { startedAt: challenge.expiresAt }).outcome).toBe("won");
    expect(judge({}, { startedAt: challenge.expiresAt + 1 }).why).toBe("expired");
  });
  it.each([
    ["cancelled", { status: "cancelled" as const }, {}, "valid" as const],
    ["rules_changed", {}, { rulesetVersion: "slice-old" }, "valid" as const],
    ["rules_changed", {}, { mapId: "old-city" }, "valid" as const],
    ["wrong_road", {}, { seed: "OTHER1" }, "valid" as const],
    ["autopilot", {}, {}, "assisted" as const],
    ["same_match", {}, { matchId: "source" }, "valid" as const],
  ])("does not count: %s", (why, c, r, v) => expect(judge(c, r, v)).toEqual({ outcome: "void", scoreDelta: 0, why }));
  it("allows a short reconnect but not a missing player", () => {
    const crew = (ticks: number) => ({ crew: [{ autopilotTicks: ticks }] }) as never;
    // A seat nobody ever had does not count, even if the run was over in five seconds.
    expect(validate({ crew: [{ autopilotTicks: 5 * 60, empty: true }] } as never, 60, 15)).toBe("assisted");
    expect(validate(crew(450), 30, 15)).toBe("valid");
    expect(validate(crew(451), 30, 15)).toBe("assisted");
  });
});

describe("signed calls between the servers", () => {
  const secret = "s".repeat(32);
  const headers = (h: Record<string, string>) => ({ get: (n: string) => h[n] ?? null });
  const good = signRequest(secret, "POST", "/x", "{}", NOW);
  it("accepts its own and refuses anything changed, old or unsigned", () => {
    expect(verifyRequest(secret, "POST", "/x", "{}", headers(good), NOW)).toBe(true);
    expect(verifyRequest(secret, "POST", "/x", '{"score":9}', headers(good), NOW)).toBe(false);
    expect(verifyRequest(secret, "POST", "/y", "{}", headers(good), NOW)).toBe(false);
    expect(verifyRequest(secret, "POST", "/x", "{}", headers(good), NOW + 301_000)).toBe(false);
    expect(verifyRequest("other", "POST", "/x", "{}", headers(good), NOW)).toBe(false);
    expect(verifyRequest("", "POST", "/x", "{}", headers(signRequest("", "POST", "/x", "{}", NOW)), NOW)).toBe(false);
    expect(verifyRequest(secret, "POST", "/x", "{}", headers({}), NOW)).toBe(false);
  });
  it("keeps tokens for one purpose only", () => {
    const token = seal(secret, "qr", { e: 1 });
    expect(unseal(secret, "qr", token)).toEqual({ e: 1 });
    expect(unseal(secret, "admin", token)).toBeNull();
    expect(unseal(secret, "qr", `${token}x`)).toBeNull();
    expect(unseal(secret, "qr", "nonsense")).toBeNull();
  });
});

describe("names other crews can see", () => {
  it.each(["Harshita", "Nazia", "Pornima", "Dixit", "Cassie", "Assam Express", "Rapid Rani", "Therapists", "Chai Crew", "गाड़ी वाले", "MCB Boys", "Shital", "Lunda Bazaar"])("allows %s", (n) => expect(isRude(n)).toBe(false));
  it.each(["fuck", "FuUuCk you", "f.u.c.k", "ch00tiya chutiya", "B1tch crew", "madarchod", "चूतिया", "shit", "bad ass"])("refuses %s", (n) => expect(isRude(n)).toBe(true));
  it("takes extra words from the settings", () => expect(isRude("Team Banana", ["banana"])).toBe(true));
});

describe("analytics events", () => {
  it("refuses unknown names and any extra property, such as a nickname", () => {
    expect(parseEvent({ name: "landing_view", props: {}, device: "phone" })).not.toBeNull();
    expect(parseEvent({ name: "landing_view", props: { nickname: "Asha" } })).toBeNull();
    expect(parseEvent({ name: "landing_view", props: {}, ip: "1.2.3.4" })).toBeNull();
    expect(parseEvent({ name: "made_up", props: {} })).toBeNull();
  });
});
