import { ABILITIES, createSim, neutralControls, type AbilityId, type Branch, type Controls, type Course, type EndReason, type HazardStatus, type Lane, type Role, type Side, type SimState } from "@auto-chaos/game-core";
import { schema, t, type SchemaType } from "@colyseus/schema";
import type { Look } from "./looks";
import type { PlayerStatus, RoomPhase } from "./protocol";

const Ability = schema({ charges: t.uint8(), cooldown: t.float32(), active: t.float32(), used: t.uint16() }, "Ability");

const Stats = schema(
  {
    drops: t.uint16(),
    minorHits: t.uint16(),
    majorHits: t.uint16(),
    closeCalls: t.uint16(),
    perfectBounces: t.uint16(),
    pings: t.uint16(),
    riskyRoutes: t.uint8(),
    abilitiesUsed: t.uint8(),
    shieldBlocks: t.uint8(),
    specials: t.uint8(),
    stops: t.uint8(),
    zones: t.uint8(),
    turboHits: t.uint16(),
    topSpeed: t.float32(),
    lowestStability: t.float32(),
  },
  "Stats",
);

/** The authoritative run, plus the controls the server is applying, so a browser can predict from it. */
export const SimSnapshot = schema(
  {
    tick: t.uint32(),
    s: t.float32(),
    x: t.float32(),
    lateralVelocity: t.float32(),
    speed: t.float32(),
    lean: t.float32(),
    leanVelocity: t.float32(),
    stability: t.float32(),
    air: t.float32(),
    bounceCooldown: t.float32(),
    streak: t.uint8(),
    hitCooldown: t.float32(),
    slip: t.float32(),
    branch: t.int8(),
    forkIndex: t.uint8(),
    routeChoice: t.string(),
    pingCooldown: t.float32(),
    /** -1, 0 or 1. 2 means no lane is marked. */
    mark: t.int8(),
    markUntil: t.float32(),
    markCooldown: t.float32(),
    shield: Ability,
    turbo: Ability,
    magnet: Ability,
    selectedAbility: t.string(),
    hazards: t.array("uint8"),
    drops: t.array("uint8"),
    pinged: t.array("uint16"),
    score: t.uint32(),
    surviveSeconds: t.uint8(),
    goal: t.uint16(),
    stopIndex: t.uint8(),
    zoneIndex: t.uint8(),
    zoneClean: t.boolean(),
    landmarkSeen: t.boolean(),
    objectiveDone: t.boolean(),
    stats: Stats,
    finished: t.string(),
    steer: t.float32(),
    brake: t.boolean(),
    balance: t.float32(),
  },
  "SimSnapshot",
);
export type SimSnapshot = SchemaType<typeof SimSnapshot>;

export const Player = schema(
  {
    name: t.string(),
    look: t.string<Look>(),
    /** Empty until a role is claimed. */
    role: t.string<Role | "">(),
    ready: t.boolean(),
    status: t.string<PlayerStatus>(),
    /** True while autopilot drives this player's seat. */
    autopilot: t.boolean(),
    /** Server time when an away player's seat is given up. */
    graceEndsAt: t.float64(),
    /** Last input sequence number the server used. */
    ack: t.int32(),
    order: t.uint16(),
    /** Where this player wants to drive. Empty until they choose. */
    vote: t.string(),
  },
  "Player",
);
export type Player = SchemaType<typeof Player>;

export const CrewState = schema(
  {
    phase: t.string<RoomPhase>(),
    hostId: t.string(),
    players: t.map(Player),
    /** Goes up every time the crew gets a fresh road. */
    round: t.uint16(),
    seed: t.string(),
    crewName: t.string(),
    /** The host lets autopilot take the seats nobody is in. */
    autofill: t.boolean(),
    /** The Challenge this crew is playing, as JSON. Empty for a free run. */
    challenge: t.string(),
    /** ResultStatus as JSON. Empty until a match has finished. */
    saved: t.string(),
    /** The challenge made from this crew's own result. */
    madeChallenge: t.string(),
    /** Where the next run is: the place with the most votes. */
    mapId: t.string(),
    rulesetVersion: t.string(),
    matchId: t.string(),
    /** Server time when the auto starts moving. 0 outside a match. */
    startAt: t.float64(),
    /** How long the server keeps a seat after a lost connection. */
    graceSeconds: t.uint8(),
    /** Server time when an idle room closes. */
    expiresAt: t.float64(),
    sim: SimSnapshot,
    /** The immutable MatchRecord as JSON. Empty until the match is finished. */
    record: t.string(),
  },
  "CrewState",
);
export type CrewState = SchemaType<typeof CrewState>;

const NO_MARK = 2;
const NUMBERS = ["tick", "s", "x", "lateralVelocity", "speed", "lean", "leanVelocity", "stability", "air", "bounceCooldown", "streak", "markUntil", "markCooldown", "hitCooldown", "slip", "forkIndex", "pingCooldown", "score", "surviveSeconds", "goal", "stopIndex", "zoneIndex"] as const;

/** Copies the running simulation into the synced state. Unchanged values cost nothing on the wire. */
export function writeSim(out: SimSnapshot, st: Readonly<SimState>, controls: Readonly<Controls>): void {
  for (const key of NUMBERS) out[key] = st[key];
  out.branch = st.branch;
  out.routeChoice = st.routeChoice ?? "";
  out.mark = st.mark ?? NO_MARK;
  out.selectedAbility = st.selectedAbility;
  out.objectiveDone = st.objectiveDone;
  out.zoneClean = st.zoneClean;
  out.landmarkSeen = st.landmarkSeen;
  out.finished = st.finished ?? "";
  out.steer = controls.steer;
  out.brake = controls.brake;
  out.balance = controls.balance;
  for (const id of ABILITIES) Object.assign(out[id], st.abilities[id]);
  Object.assign(out.stats, st.stats);
  st.hazards.forEach((v, i) => out.hazards[i] !== v && (out.hazards[i] = v));
  st.drops.forEach((v, i) => out.drops[i] !== Number(v) && (out.drops[i] = Number(v)));
  for (let i = out.pinged.length; i < st.pinged.length; i++) out.pinged.push(st.pinged[i]!);
}

/** Rebuilds plain simulation state and controls from a snapshot. */
export function readSim(course: Course, from: SimSnapshot, dt: number): { state: SimState; controls: Controls } {
  const state = createSim(course);
  for (const key of NUMBERS) state[key] = from[key];
  state.elapsed = from.tick * dt;
  state.branch = from.branch as Branch;
  state.routeChoice = (from.routeChoice || null) as Side | null;
  state.mark = from.mark === NO_MARK ? null : (from.mark as Lane);
  state.selectedAbility = (from.selectedAbility || "shield") as AbilityId;
  state.objectiveDone = from.objectiveDone;
  state.zoneClean = from.zoneClean;
  state.landmarkSeen = from.landmarkSeen;
  state.finished = (from.finished || null) as EndReason | null;
  for (const id of ABILITIES) state.abilities[id] = { charges: from[id].charges, cooldown: from[id].cooldown, active: from[id].active, used: from[id].used };
  for (const key of Object.keys(state.stats) as (keyof SimState["stats"])[]) state.stats[key] = from.stats[key];
  state.hazards = Array.from(from.hazards, (v) => v as HazardStatus);
  state.drops = Array.from(from.drops, Boolean);
  state.pinged = Array.from(from.pinged);
  return { state, controls: { ...neutralControls(), steer: from.steer, brake: from.brake, balance: from.balance } };
}
