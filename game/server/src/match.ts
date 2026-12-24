import { randomUUID } from "node:crypto";
import {
  Autopilot,
  ROLES,
  RULES,
  SeatMap,
  createCourse,
  createSim,
  neutralControls,
  parseRoleInput,
  stepSim,
  toResult,
  type Course,
  type InputRejection,
  type LoggedInput,
  type Role,
  type RoleInputs,
  type RunResult,
  type SimEvent,
} from "@auto-chaos/game-core";
import { NET, type CrewRecord } from "@auto-chaos/shared";

const AUTOPILOT = "autopilot";

type Seat = { name: string; empty?: true; reconnects: number; autopilotTicks: number; heardAt: number };

/** One run of one crew: the rules, who may touch them, and a log that can reproduce the score. Knows nothing about sockets. */
export class Match {
  readonly id = randomUUID();
  readonly course: Course;
  readonly sim;
  readonly controls = neutralControls();
  readonly inputs: LoggedInput[] = [];
  private readonly seats = new SeatMap();
  private readonly pilots = new Autopilot();
  private readonly crew: Record<Role, Seat>;
  private pilotSeq = 0;

  constructor(
    readonly seed: string,
    readonly mapId: string,
    /** Seats without a player belong to autopilot from the first tick. */
    players: Partial<Record<Role, { playerId: string; name: string }>>,
    /** When the auto starts moving. Nobody can send controls before that, so silence counts from here. */
    startAt: number,
  ) {
    this.course = createCourse(seed, mapId);
    this.sim = createSim(this.course);
    this.crew = Object.fromEntries(ROLES.map((r) => [r, { name: players[r]?.name ?? "Autopilot", ...(!players[r] && { empty: true }), reconnects: 0, autopilotTicks: 0, heardAt: startAt }])) as Record<Role, Seat>;
    for (const role of ROLES) this.seats.claim(role, players[role]?.playerId ?? `${AUTOPILOT}:${role}`);
  }

  /** Uses one player's input, or says why not. */
  accept(playerId: string, role: Role, seq: number, input: unknown, now: number): InputRejection | null {
    if (this.sim.finished) return "wrong_phase";
    const refused = this.seats.accept(this.controls, { playerId, role, seq, input: input as RoleInputs[Role] });
    if (refused) return refused;
    this.crew[role].heardAt = now;
    this.record(role, parseRoleInput(role, input)!);
    return null;
  }

  private record(role: Role, input: RoleInputs[Role]) {
    this.inputs.push({ tick: this.sim.tick, role, input: { ...input } });
  }

  seqOf(role: Role): number {
    return this.seats.seqOf(role);
  }

  onAutopilot(role: Role): boolean {
    return this.seats.ownerOf(role) === `${AUTOPILOT}:${role}`;
  }

  /** Autopilot takes the seat, starting from neutral controls. */
  handOver(role: Role, playerId: string) {
    if (!this.seats.release(role, playerId)) return;
    this.relax(role);
    // Each role gets its own identity, because one player may only own one seat.
    this.seats.claim(role, `${AUTOPILOT}:${role}`);
  }

  /** The player is back. Their sequence numbers start again. */
  handBack(role: Role, playerId: string, now: number, reconnected: boolean) {
    if (!this.seats.release(role, `${AUTOPILOT}:${role}`)) return;
    this.relax(role);
    this.seats.claim(role, playerId);
    this.crew[role].heardAt = now;
    if (reconnected) this.crew[role].reconnects++;
  }

  private relax(role: Role) {
    const c = this.controls;
    if (role === "driver" && (c.steer !== 0 || c.brake)) {
      c.steer = 0;
      c.brake = false;
      this.record(role, { steer: 0, brake: false });
    }
    if (role === "jelly_master" && c.balance !== 0) {
      c.balance = 0;
      this.record(role, { balance: 0 });
    }
  }

  /** Players who still own their seat but have gone quiet. */
  silentRoles(now: number): Role[] {
    return ROLES.filter((r) => !this.onAutopilot(r) && now - this.crew[r].heardAt > NET.silentMs);
  }

  /** Moves the run on by one fixed tick. Returns what happened and which silent seats were reset. */
  step(now: number): { events: SimEvent[]; expired: Role[] } {
    const expired: Role[] = [];
    const c = this.controls;
    for (const role of ROLES) {
      const pilot = `${AUTOPILOT}:${role}`;
      if (this.seats.ownerOf(role) === pilot) {
        this.crew[role].autopilotTicks++;
        const input = this.pilots.think(role, this.course, this.sim);
        if (input && !this.seats.accept(c, { playerId: pilot, role, seq: this.pilotSeq++, input })) this.record(role, input);
      } else if (now - this.crew[role].heardAt > NET.inputExpiryMs) {
        const held = role === "driver" ? c.steer !== 0 || c.brake : role === "jelly_master" && c.balance !== 0;
        if (held) {
          this.relax(role);
          expired.push(role);
        }
      }
    }
    return { events: stepSim(this.course, this.sim, c), expired };
  }

  result(): RunResult {
    return toResult(this.course, this.sim);
  }

  crewRecords(): CrewRecord[] {
    const s = this.sim.stats;
    const stats: Record<Role, Record<string, number>> = {
      driver: { minorHits: s.minorHits, majorHits: s.majorHits, closeCalls: s.closeCalls, topSpeed: Math.round(s.topSpeed * 10) / 10 },
      navigator: { pings: s.pings, riskyRoutes: s.riskyRoutes, stops: s.stops },
      jelly_master: { perfectBounces: s.perfectBounces, lowestStability: Math.round(s.lowestStability), stability: Math.round(this.sim.stability) },
      chaos_manager: { abilitiesUsed: s.abilitiesUsed, shieldBlocks: s.shieldBlocks, turboHits: s.turboHits },
    };
    return ROLES.map((role) => {
      const { name, reconnects, autopilotTicks, empty } = this.crew[role];
      return { role, name, reconnects, autopilotTicks, ...(empty && { empty }), stats: stats[role] };
    });
  }

  get rules() {
    return { rulesetVersion: RULES.version, mapId: this.course.placeId };
  }
}
