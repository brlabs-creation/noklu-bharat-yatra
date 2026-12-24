import { ABILITIES, ROLES, type AbilityId, type Lane, type Role, type RoleInputs, type Side } from "./types";

/** One message from one player, with the sender filled in by whoever received it. */
export type InputEnvelope<R extends Role = Role> = {
  playerId: string;
  role: R;
  seq: number;
  input: RoleInputs[R];
};

export type InputRejection = "not_role_owner" | "stale_sequence" | "bad_payload" | "wrong_phase" | "rate_limited";

/** The merged controls the simulation reads each tick. Held values persist, one-shot values are consumed. */
export type Controls = {
  steer: number;
  brake: boolean;
  balance: number;
  routeChoice: Side | null;
  ping: boolean;
  mark: Lane | null;
  bounce: boolean;
  select: AbilityId | null;
  activate: boolean;
};

export const neutralControls = (): Controls => ({
  steer: 0,
  brake: false,
  balance: 0,
  routeChoice: null,
  ping: false,
  mark: null,
  bounce: false,
  select: null,
  activate: false,
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isAxis = (v: unknown): v is number => typeof v === "number" && v >= -1 && v <= 1;
const isFlag = (v: unknown): v is boolean => typeof v === "boolean";

const FIELDS: { [R in Role]: { [K in keyof Required<RoleInputs[R]>]: (v: unknown) => boolean } } = {
  driver: { steer: isAxis, brake: isFlag },
  navigator: { routeChoice: (v) => v === "left" || v === "right", ping: isFlag, mark: (v) => v === -1 || v === 0 || v === 1 },
  jelly_master: { balance: isAxis, bounce: isFlag },
  chaos_manager: { abilityId: (v) => ABILITIES.includes(v as AbilityId), activate: isFlag },
};

/** Accepts only the fields that belong to `role`, with values in range. Returns null for anything else. */
export function parseRoleInput<R extends Role>(role: R, raw: unknown): RoleInputs[R] | null {
  if (!isObject(raw)) return null;
  const fields = FIELDS[role] as Record<string, (v: unknown) => boolean>;
  const keys = Object.keys(raw);
  if (keys.length === 0) return null;
  for (const key of keys) {
    if (!Object.hasOwn(fields, key) || !fields[key]!(raw[key])) return null;
  }
  return raw as RoleInputs[R];
}

export function applyRoleInput(c: Controls, role: Role, input: RoleInputs[Role]): void {
  const i = input as RoleInputs["driver"] & RoleInputs["navigator"] & RoleInputs["jelly_master"] & RoleInputs["chaos_manager"];
  switch (role) {
    case "driver":
      if (i.steer !== undefined) c.steer = i.steer;
      if (i.brake !== undefined) c.brake = i.brake;
      break;
    case "navigator":
      if (i.routeChoice) c.routeChoice = i.routeChoice;
      if (i.ping) c.ping = true;
      if (i.mark !== undefined) c.mark = i.mark;
      break;
    case "jelly_master":
      if (i.balance !== undefined) c.balance = i.balance;
      if (i.bounce) c.bounce = true;
      break;
    case "chaos_manager":
      if (i.abilityId) c.select = i.abilityId;
      if (i.activate) c.activate = true;
      break;
  }
}

export function clearOneShots(c: Controls): void {
  c.routeChoice = null;
  c.ping = false;
  c.mark = null;
  c.bounce = false;
  c.select = null;
  c.activate = false;
}

/** Who owns which role. Local practice and the game server both use this to accept or reject inputs. */
export class SeatMap {
  private owners = new Map<Role, string>();
  private lastSeq = new Map<Role, number>();

  /** `multiSeat` lets one developer hold several seats. A real room leaves it off. */
  constructor(private readonly multiSeat = false) {}

  claim(role: Role, playerId: string): boolean {
    const owner = this.owners.get(role);
    if (owner !== undefined && owner !== playerId) return false;
    if (!this.multiSeat && ROLES.some((r) => r !== role && this.owners.get(r) === playerId)) return false;
    this.owners.set(role, playerId);
    this.lastSeq.delete(role);
    return true;
  }

  release(role: Role, playerId: string): boolean {
    if (this.owners.get(role) !== playerId) return false;
    this.lastSeq.delete(role);
    return this.owners.delete(role);
  }

  /** The last sequence number used for a role, or -1. */
  seqOf(role: Role): number {
    return this.lastSeq.get(role) ?? -1;
  }

  ownerOf(role: Role): string | undefined {
    return this.owners.get(role);
  }

  accept(controls: Controls, message: InputEnvelope): InputRejection | null {
    if (this.owners.get(message.role) !== message.playerId) return "not_role_owner";
    if (!Number.isInteger(message.seq) || message.seq <= this.seqOf(message.role)) return "stale_sequence";
    const input = parseRoleInput(message.role, message.input);
    if (!input) return "bad_payload";
    this.lastSeq.set(message.role, message.seq);
    applyRoleInput(controls, message.role, input);
    return null;
  }
}
