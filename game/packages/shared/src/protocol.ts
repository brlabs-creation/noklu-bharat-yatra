import type { Verdict } from "./challenge";
import type { InputRejection, Role, RoleInputs, RunResult, SimEvent } from "@auto-chaos/game-core";

/** Everything the browser and the game server agree on, apart from the synced state in state.ts. */
export const ROOM_NAME = "crew";

export const ROOM_PHASES = ["waiting", "ready", "countdown", "playing", "results", "closed"] as const;
export type RoomPhase = (typeof ROOM_PHASES)[number];

/** `gone` players left for good during a match. Their row stays until the crew is back in the lobby. */
export type PlayerStatus = "online" | "away" | "gone";

export const NET = {
  crewSize: 4,
  /** With this many people, the host can let autopilot fill the other seats. */
  minCrew: 2,
  countdownMs: 3500,
  reconnectSeconds: 15,
  /** A held control goes back to neutral when its player has been silent for this long. */
  inputExpiryMs: 700,
  /** Autopilot covers a connected player who has sent nothing for this long, for example a phone in a dead spot. */
  silentMs: 2500,
  /** How often the browser repeats held controls. Must stay well below inputExpiryMs. */
  heartbeatMs: 200,
  patchMs: 50,
  waitingExpiryMs: 10 * 60_000,
  resultsExpiryMs: 2 * 60_000,
  inputsPerSecond: 40,
  actionsPerSecond: 5,
  /** Hard limit. A client above it is disconnected. */
  messagesPerSecond: 120,
} as const;

/** No 0, O, 1 or I, because people read codes out loud. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;
export const ROOM_CODE = /^[A-HJ-NP-Z2-9]{6}$/;
export const ROAD_CODE = /^[A-Z0-9]{3,12}$/;

export const NAME_MAX = 14;
export const CREW_NAME_MAX = 22;
/** Removes control and direction-changing characters and trims to length. May return an empty string. */
export const cleanName = (raw: unknown, max = NAME_MAX): string =>
  typeof raw === "string"
    ? Array.from(raw.normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim()).slice(0, max).join("").trim()
    : "";

/** The same name, or with a number when somebody already uses it: "Asha 2". Never longer than NAME_MAX. */
export function freeName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  let free = name;
  for (let n = 2; used.has(free.toLowerCase()); n++) free = `${cleanName(name, NAME_MAX - String(n).length - 1)} ${n}`;
  return free;
}

/** Close codes 4011 and up are free for applications. */
export const CLOSE = { roomExpired: 4011, serverError: 4012 } as const;

/** Why the server said no to a lobby action. */
export type ActionError = "bad_payload" | "rate_limited" | "wrong_phase" | "not_host" | "role_taken" | "no_role" | "crew_not_ready" | "needs_four" | "unknown_player" | "rude_name" | "not_counted" | "no_score" | "switched_off" | "place_fixed" | "unavailable";

/** Why a room could not be created or joined. */
export type JoinError = "not_found" | "full" | "playing" | "too_many_requests" | "server_full" | "unreachable" | ChallengeError;

/** Why a room could not be made for a challenge. */
export type ChallengeError = "challenge_not_found" | "challenge_over" | "challenge_rules" | "challenge_unavailable";

/** What happened to a result after the match. `saving` is retried until the website has it. */
export type ResultStatus = { state: "saving" } | ({ state: "saved" } & Verdict);

export type InputMessage<R extends Role = Role> = { role: R; seq: number; input: RoleInputs[R] };
export type MatchEventMessage = { matchId: string; tick: number; serverTime: number; events: SimEvent[] };
export type InputRejectedMessage = { seq: number; reason: InputRejection };

export type CrewRecord = {
  role: Role;
  name: string;
  reconnects: number;
  /** Simulation ticks during which autopilot held this seat. */
  autopilotTicks: number;
  /** Nobody ever had this seat. Such a run never counts for challenges, however short it was. */
  empty?: true;
  stats: Record<string, number>;
};

/** The one immutable record of a finished match. Written by the server only. */
export type MatchRecord = {
  matchId: string;
  roomIdHash: string;
  rulesetVersion: string;
  mapId: string;
  seed: string;
  /** `requested` when the host asked for this exact road. */
  seedSource: "random" | "requested";
  startedAt: number;
  endedAt: number;
  /** `assisted` when autopilot covered a seat for any part of the match. */
  crewStatus: "full_crew" | "assisted";
  crew: CrewRecord[];
  result: RunResult;
};

export type RoomInfo = { phase: RoomPhase; players: number; capacity: number };
