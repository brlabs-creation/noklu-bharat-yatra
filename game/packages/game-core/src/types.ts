import type { ZoneKind } from "./places/types";

export const ROLES = ["driver", "navigator", "jelly_master", "chaos_manager"] as const;
export type Role = (typeof ROLES)[number];

export const ABILITIES = ["shield", "turbo", "magnet"] as const;
export type AbilityId = (typeof ABILITIES)[number];

export type Side = "left" | "right";
/** -1 = left branch, 1 = right branch, 0 = the main road. */
export type Branch = -1 | 0 | 1;

/** Left, middle or right third of the road. */
export type Lane = -1 | 0 | 1;

/** What each role may send. No field appears in two roles, so two players can never fight over one value. */
export type RoleInputs = {
  driver: { steer?: number; brake?: boolean };
  navigator: { routeChoice?: Side; ping?: boolean; mark?: Lane };
  jelly_master: { balance?: number; bounce?: boolean };
  chaos_manager: { abilityId?: AbilityId; activate?: boolean };
};

export type HazardKind = "pothole" | "breaker" | "water" | "barrier" | "traffic";
/** A stretch of road with a rule of its own: cross it without a wobble and without a hit. */
export type Zone = { kind: ZoneKind; from: number; to: number };
/** A stall beside the road. The outer lane on its side is close enough to be served. */
export type Stop = { s: number; side: -1 | 1 };

export type Hazard = {
  id: number;
  kind: HazardKind;
  /** Distance along the road where the auto meets it. */
  s: number;
  x: number;
  branch: Branch;
  halfWidth: number;
  halfLength: number;
  major: boolean;
  /** Traffic only: how fast the gap closes. Below 1 it drives our way, above 1 it is oncoming. */
  closing: number;
  /** The local shape of this obstacle, such as "camel". It says nothing about its size. */
  skin?: string;
  /** Something that crosses the road starts this many metres to the side, and is in its lane when the auto arrives. */
  cross?: number;
};

export type Drop = { id: number; s: number; x: number; branch: Branch; high: boolean; /** The treat this place is known for. */ special?: true };

export type Fork = { id: number; start: number; end: number; risky: Side };

export type ObjectiveKind = "drops" | "bounces" | "close_calls" | "specials" | "dodges" | "stops" | "steady";
export type Objective = { kind: ObjectiveKind; target: number; name: string; skin?: string };

export type EndReason = "destination" | "jelly_ejected" | "time_up";

export type SimEventType =
  | "drop"
  | "minor_hit"
  | "major_hit"
  | "splash"
  | "perfect_bounce"
  | "smooth_breaker"
  | "shield_block"
  | "avoid_major"
  | "bounce"
  | "bounce_early"
  | "ping"
  | "ping_empty"
  | "mark"
  | "fork_open"
  | "route_chosen"
  | "fork_entered"
  | "risky_complete"
  | "safe_complete"
  | "recharge"
  | "ability_on"
  | "ability_off"
  | "ability_denied"
  | "pit_stop"
  | "zone_clear"
  | "landmark"
  | "objective"
  | "finish";

export type SimEvent = {
  id: number;
  type: SimEventType;
  t: number;
  points: number;
  hazardId?: number;
  dropId?: number;
  hazard?: HazardKind;
  skin?: string;
  special?: true;
  zone?: ZoneKind;
  ability?: AbilityId;
  side?: Side;
  risky?: boolean;
  /** True when nobody chose a route and the fallback was used. */
  fallback?: boolean;
  reason?: EndReason;
  /** The Navigator had called this hazard out, so the hit did less damage. */
  braced?: boolean;
  /** Which perfect bounce in a row this was, starting at 1. */
  streak?: number;
  lane?: Lane;
};

/** `used` is the tick it was last fired, or 0. */
export type AbilityState = { charges: number; cooldown: number; active: number; used: number };

export type RunStats = {
  drops: number;
  minorHits: number;
  majorHits: number;
  closeCalls: number;
  perfectBounces: number;
  pings: number;
  riskyRoutes: number;
  abilitiesUsed: number;
  shieldBlocks: number;
  /** Local treats among the drops. */
  specials: number;
  stops: number;
  zones: number;
  turboHits: number;
  topSpeed: number;
  lowestStability: number;
};

/** 0 waiting, 1 hit, 2 passed, 3 absorbed (shield, bounce or braking). */
export type HazardStatus = 0 | 1 | 2 | 3;

export type SimState = {
  tick: number;
  elapsed: number;
  s: number;
  x: number;
  lateralVelocity: number;
  speed: number;
  lean: number;
  leanVelocity: number;
  stability: number;
  air: number;
  bounceCooldown: number;
  /** Perfect bounces in a row. */
  streak: number;
  hitCooldown: number;
  slip: number;
  branch: Branch;
  forkIndex: number;
  routeChoice: Side | null;
  pingCooldown: number;
  /** The lane the Navigator marked for everybody, until the auto has driven to `markUntil`. */
  mark: Lane | null;
  markUntil: number;
  markCooldown: number;
  abilities: Record<AbilityId, AbilityState>;
  selectedAbility: AbilityId;
  hazards: HazardStatus[];
  pinged: number[];
  drops: boolean[];
  score: number;
  surviveSeconds: number;
  /** How far the crew is with its mission. */
  goal: number;
  objectiveDone: boolean;
  /** Next stop, zone and landmark. */
  stopIndex: number;
  zoneIndex: number;
  /** True while the current zone has gone without a wobble or a hit. */
  zoneClean: boolean;
  landmarkSeen: boolean;
  stats: RunStats;
  finished: EndReason | null;
  nextEventId: number;
};

export type RunResult = {
  seed: string;
  mapId: string;
  rulesVersion: string;
  score: number;
  durationMs: number;
  reason: EndReason;
  intact: boolean;
  stability: number;
  objective: Objective;
  objectiveDone: boolean;
  stats: RunStats;
};
