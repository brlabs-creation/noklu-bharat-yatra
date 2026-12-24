import "server-only";
import { randomBytes } from "node:crypto";
import { RULES, isPlace } from "@auto-chaos/game-core";
import { CHALLENGE_ID, compare, validate, type Challenge, type Comparison, type MatchRecord, type Validation, type Verdict } from "@auto-chaos/shared";
import { db, json, type Query } from "./db";
import { env } from "./env";
import { recordEvent } from "./events";

export const MAX_AUTOPILOT_SECONDS = 15;

type ChallengeRow = {
  id: string;
  source_match_id: string;
  crew_name: string;
  score: number;
  duration_ms: number;
  end_reason: Challenge["endReason"];
  map_id: string;
  ruleset_version: string;
  seed: string;
  max_autopilot_seconds: number;
  status: Challenge["status"];
  created_at: Date;
  expires_at: Date;
};

const toChallenge = (r: ChallengeRow, now = Date.now()): Challenge => ({
  id: r.id,
  crewName: r.crew_name,
  score: r.score,
  durationMs: r.duration_ms,
  endReason: r.end_reason,
  mapId: r.map_id,
  rulesetVersion: r.ruleset_version,
  seed: r.seed,
  maxAutopilotSeconds: r.max_autopilot_seconds,
  // Expiry follows from the clock, so nothing has to run at that moment.
  status: r.status !== "cancelled" && r.expires_at.getTime() <= now ? "expired" : r.status,
  createdAt: r.created_at.getTime(),
  expiresAt: r.expires_at.getTime(),
});

export async function getChallenge(id: string): Promise<Challenge | null> {
  if (!CHALLENGE_ID.test(id)) return null;
  const [row] = await (await db()).query<ChallengeRow>("select * from challenges where id = $1", [id]);
  return row ? toChallenge(row) : null;
}

/** Whether today's game can still give a comparable score. */
export const sameRules = (c: Challenge) => c.rulesetVersion === RULES.version && isPlace(c.mapId);

export type Attempt = { crewName: string; score: number; outcome: Comparison["outcome"]; scoreDelta: number };

/** The best few crews that took it on, for the challenge page. */
export async function bestAttempts(id: string): Promise<{ count: number; best: Attempt[] }> {
  const rows = await (await db()).query<{ crew_name: string; score: number; outcome: Attempt["outcome"]; score_delta: number; total: number }>(
    `select a.crew_name, m.score, a.outcome, a.score_delta, (count(*) over ())::int as total
       from challenge_attempts a join game_matches m on m.id = a.rival_match_id
      where a.challenge_id = $1 and a.outcome <> 'void' and not m.flagged order by m.score desc, a.created_at limit 3`,
    [id],
  );
  return { count: rows[0]?.total ?? 0, best: rows.map((r) => ({ crewName: r.crew_name, score: r.score, outcome: r.outcome, scoreDelta: r.score_delta })) };
}

/** A crew has made a room for this challenge. */
export async function claimChallenge(id: string): Promise<Challenge | null> {
  if (!CHALLENGE_ID.test(id)) return null;
  const { query } = await db();
  await query("update challenges set status = 'claimed' where id = $1 and status = 'open' and expires_at > now()", [id]);
  return getChallenge(id);
}

/**
 * Stores a finished run and, if it took on a challenge, compares it. Safe to repeat: the first delivery decides,
 * and every later one gets the same answer.
 */
export async function acceptMatch(record: MatchRecord, attempt: { challengeId: string; crewName: string } | null): Promise<Verdict> {
  const { tx } = await db();
  const validation = validate(record, RULES.tickRate, MAX_AUTOPILOT_SECONDS);
  const { result } = record;
  const stored = { ...record, crew: record.crew.map((c) => ({ ...c, name: undefined })) };
  let fresh: { challenge_id: string; outcome: Comparison["outcome"]; score_delta: number } | null = null;

  const verdict = await tx(async (query): Promise<Verdict> => {
    await query(
      `insert into game_matches (id, room_id_hash, map_id, ruleset_version, seed, started_at, ended_at, score, duration_ms, end_reason, validation_status, record)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::text::jsonb) on conflict (id) do nothing`,
      [record.matchId, record.roomIdHash, record.mapId, record.rulesetVersion, record.seed, new Date(record.startedAt).toISOString(), new Date(record.endedAt).toISOString(), result.score, Math.round(result.durationMs), result.reason, validation, json(stored)],
    );
    const [match] = await query<{ score: number; validation_status: Validation }>("select score, validation_status from game_matches where id = $1", [record.matchId]);
    if (!attempt) return { validation: match!.validation_status, versus: null };

    // The lock makes two deliveries at the same moment take turns.
    const [row] = await query<ChallengeRow>("select * from challenges where id = $1 for update", [attempt.challengeId]);
    if (!row) return { validation: match!.validation_status, versus: null };
    const challenge = toChallenge(row);
    const judged = compare(challenge, { matchId: record.matchId, mapId: record.mapId, rulesetVersion: record.rulesetVersion, seed: record.seed, startedAt: record.startedAt, score: match!.score }, match!.validation_status, row.source_match_id);
    const [added] = await query(
      `insert into challenge_attempts (rival_match_id, challenge_id, crew_name, outcome, void_reason, score_delta) values ($1, $2, $3, $4, $5, $6)
       on conflict (rival_match_id) do nothing returning rival_match_id`,
      [record.matchId, challenge.id, attempt.crewName, judged.outcome, judged.why, judged.scoreDelta],
    );
    if (added && judged.outcome !== "void") {
      await query("update challenges set status = 'completed' where id = $1 and status <> 'cancelled'", [challenge.id]);
      fresh = { challenge_id: challenge.id, outcome: judged.outcome, score_delta: judged.scoreDelta };
    }
    const [kept] = await query<{ outcome: Comparison["outcome"]; void_reason: Comparison["why"]; score_delta: number }>("select outcome, void_reason, score_delta from challenge_attempts where rival_match_id = $1", [record.matchId]);
    return {
      validation: match!.validation_status,
      versus: { challengeId: challenge.id, crewName: challenge.crewName, score: challenge.score, outcome: kept!.outcome, why: kept!.void_reason, scoreDelta: kept!.score_delta },
    };
  });
  if (fresh) await recordEvent({ name: "challenge_completed", props: fresh });
  return verdict;
}

export type CreateError = "no_match" | "not_valid" | "no_score";

/** Only the game server calls this, and only for a match the website already holds. */
export async function createChallenge(matchId: string, crewName: string): Promise<Challenge | CreateError> {
  const { tx } = await db();
  let isNew = false;
  const made = await tx(async (query: Query): Promise<Challenge | CreateError> => {
    const [m] = await query<{ score: number; duration_ms: number; end_reason: string; map_id: string; ruleset_version: string; seed: string; validation_status: Validation }>("select * from game_matches where id = $1", [matchId]);
    if (!m) return "no_match";
    if (m.validation_status !== "valid") return "not_valid";
    if (m.score <= 0) return "no_score";
    const rows = await query(
      `insert into challenges (id, source_match_id, crew_name, score, duration_ms, end_reason, map_id, ruleset_version, seed, max_autopilot_seconds, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() + make_interval(days => $11)) on conflict (source_match_id) do nothing returning id`,
      [randomBytes(16).toString("base64url"), matchId, crewName, m.score, m.duration_ms, m.end_reason, m.map_id, m.ruleset_version, m.seed, MAX_AUTOPILOT_SECONDS, env.challengeDays],
    );
    isNew = rows.length > 0;
    const [row] = await query<ChallengeRow>("select * from challenges where source_match_id = $1", [matchId]);
    return toChallenge(row!);
  });
  if (isNew && typeof made === "object") await recordEvent({ name: "challenge_created", props: { challenge_id: made.id, source_match_id: matchId } });
  return made;
}
