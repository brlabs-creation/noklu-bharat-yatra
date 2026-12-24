import type { EndReason } from "@auto-chaos/game-core";
import type { MatchRecord } from "./protocol";

/** 128 random bits in base64url, so nobody can guess or count challenges. */
export const CHALLENGE_ID = /^[A-Za-z0-9_-]{22}$/;

/** What a rival crew must share with the original run for the scores to mean the same thing. */
export type ChallengeRules = {
  mapId: string;
  rulesetVersion: string;
  seed: string;
  /** Longest time autopilot may hold any one seat. A short reconnect is fine, a missing player is not. */
  maxAutopilotSeconds: number;
};

/** `claimed`: a crew has made a room for it. `completed`: at least one valid run was compared. Both can still be played. */
export type ChallengeStatus = "open" | "claimed" | "completed" | "expired" | "cancelled";

export type Challenge = ChallengeRules & {
  id: string;
  crewName: string;
  score: number;
  durationMs: number;
  endReason: EndReason;
  status: ChallengeStatus;
  createdAt: number;
  expiresAt: number;
};

export const isPlayable = (c: Pick<Challenge, "status">) => c.status !== "expired" && c.status !== "cancelled";

export type Validation = "valid" | "assisted";

/** Whether a finished run counts for challenges and the leaderboard. */
export function validate(record: Pick<MatchRecord, "crew">, tickRate: number, maxAutopilotSeconds: number): Validation {
  return record.crew.every((c) => !c.empty && c.autopilotTicks <= maxAutopilotSeconds * tickRate) ? "valid" : "assisted";
}

/** `void` runs finished, but do not count: `why` says what was different. */
export type Outcome = "won" | "lost" | "tied" | "void";
export type VoidReason = "expired" | "cancelled" | "rules_changed" | "wrong_road" | "autopilot" | "same_match";
export type Comparison = { outcome: Outcome; scoreDelta: number; why: VoidReason | null };

/** The only place that decides who won. A tie does not beat a crew. */
export function compare(c: Challenge, rival: Pick<MatchRecord, "matchId" | "mapId" | "rulesetVersion" | "seed" | "startedAt"> & { score: number }, validation: Validation, sourceMatchId: string): Comparison {
  const nope = (why: VoidReason): Comparison => ({ outcome: "void", scoreDelta: 0, why });
  if (rival.matchId === sourceMatchId) return nope("same_match");
  if (c.status === "cancelled") return nope("cancelled");
  // A run that started in time counts, even if it ended a little later.
  if (rival.startedAt > c.expiresAt) return nope("expired");
  if (rival.rulesetVersion !== c.rulesetVersion || rival.mapId !== c.mapId) return nope("rules_changed");
  if (rival.seed !== c.seed) return nope("wrong_road");
  if (validation !== "valid") return nope("autopilot");
  const scoreDelta = rival.score - c.score;
  return { outcome: scoreDelta > 0 ? "won" : scoreDelta < 0 ? "lost" : "tied", scoreDelta, why: null };
}

/** What the website answers when the game server hands in a finished run. */
export type Verdict = {
  validation: Validation;
  /** Only for a run that took on a challenge. */
  versus: (Comparison & { challengeId: string; crewName: string; score: number }) | null;
};
