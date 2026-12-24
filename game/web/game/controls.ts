import type { AbilityId, Role, RoleInputs } from "@auto-chaos/game-core";
import type { SeatMode } from "./store";

export type HeldAction = "steer_left" | "steer_right" | "brake" | "balance_left" | "balance_right";
export type TapAction = "route_left" | "route_right" | "ping" | "mark_left" | "mark_middle" | "mark_right" | "bounce" | "shield" | "turbo" | "magnet";
export type Action = HeldAction | TapAction;

const ROLE_OF: Record<Action, Role> = {
  steer_left: "driver",
  steer_right: "driver",
  brake: "driver",
  route_left: "navigator",
  route_right: "navigator",
  ping: "navigator",
  mark_left: "navigator",
  mark_middle: "navigator",
  mark_right: "navigator",
  balance_left: "jelly_master",
  balance_right: "jelly_master",
  bounce: "jelly_master",
  shield: "chaos_manager",
  turbo: "chaos_manager",
  magnet: "chaos_manager",
};

/** Each role has its own keys, so four roles can be played from one keyboard at the same time. */
const KEYS: Record<string, Action> = {
  KeyA: "steer_left",
  KeyD: "steer_right",
  KeyS: "brake",
  KeyQ: "route_left",
  KeyE: "route_right",
  KeyW: "ping",
  ArrowLeft: "balance_left",
  ArrowRight: "balance_right",
  ArrowUp: "bounce",
  Digit1: "shield",
  Digit2: "turbo",
  Digit3: "magnet",
};

/** With only one role to play, arrows and Space always do the obvious thing. */
const SOLO_KEYS: Record<Role, Record<string, Action>> = {
  driver: { ArrowLeft: "steer_left", ArrowRight: "steer_right", ArrowDown: "brake", Space: "brake" },
  navigator: { ArrowLeft: "route_left", ArrowRight: "route_right", ArrowUp: "ping", Space: "ping", Digit1: "mark_left", Digit2: "mark_middle", Digit3: "mark_right" },
  jelly_master: { KeyA: "balance_left", KeyD: "balance_right", KeyW: "bounce", Space: "bounce" },
  chaos_manager: { ArrowLeft: "shield", ArrowUp: "turbo", ArrowRight: "magnet" },
};

export const actionForKey = (code: string, mode: SeatMode): Action | null => {
  if (mode === "watch") return null;
  const solo = mode === "all" ? undefined : SOLO_KEYS[mode][code];
  const action = solo ?? KEYS[code];
  if (!action) return null;
  return mode === "all" || ROLE_OF[action] === mode ? action : null;
};

const SLIDE_MS = 50;

type Send = <R extends Role>(role: R, input: RoleInputs[R]) => void;

/** Collects keys and touches into role inputs. Two fingers, or a finger and a key, can hold one action. */
export class ControlPad {
  private readonly held = new Map<Action, Set<string>>();

  /** Where the finger is on the slide pad, from -1 to 1. */
  private slid = 0;
  private slideTimer: ReturnType<typeof setTimeout> | undefined;
  private slideWaits = false;

  constructor(private readonly send: Send) {}

  /** At most 20 messages a second. The last value always goes out, so letting go ends at exactly zero. */
  slide(value: number) {
    const next = Math.round(Math.min(1, Math.max(-1, value)) * 100) / 100;
    if (next === this.slid) return;
    this.slid = next;
    if (this.slideTimer) this.slideWaits = true;
    else this.sendSlide();
  }

  private sendSlide() {
    this.slideWaits = false;
    this.sync("driver");
    this.slideTimer = setTimeout(() => {
      this.slideTimer = undefined;
      if (this.slideWaits) this.sendSlide();
    }, SLIDE_MS);
  }

  private isHeld(action: Action) {
    return (this.held.get(action)?.size ?? 0) > 0;
  }

  press(action: Action, source: string) {
    const sources = this.held.get(action) ?? new Set();
    const fresh = sources.size === 0;
    sources.add(source);
    this.held.set(action, sources);
    this.paint(action);
    if (!fresh) return;
    switch (action) {
      case "route_left":
        return this.send("navigator", { routeChoice: "left" });
      case "route_right":
        return this.send("navigator", { routeChoice: "right" });
      case "ping":
        return this.send("navigator", { ping: true });
      case "mark_left":
        return this.send("navigator", { mark: -1 });
      case "mark_middle":
        return this.send("navigator", { mark: 0 });
      case "mark_right":
        return this.send("navigator", { mark: 1 });
      case "bounce":
        return this.send("jelly_master", { bounce: true });
      case "shield":
      case "turbo":
      case "magnet":
        return this.send("chaos_manager", { abilityId: action satisfies AbilityId, activate: true });
      default:
        this.sync(ROLE_OF[action]);
    }
  }

  release(action: Action, source: string) {
    const sources = this.held.get(action);
    if (!sources?.delete(source)) return;
    this.paint(action);
    if (sources.size === 0) this.sync(ROLE_OF[action]);
  }

  releaseSource(source: string) {
    for (const action of this.held.keys()) this.release(action, source);
  }

  releaseAll() {
    this.slide(0);
    for (const [action, sources] of this.held) for (const source of [...sources]) this.release(action, source);
  }

  /** Sends the held values again, for example when the countdown ends while a key is already down. */
  sync(role?: Role) {
    const axis = (negative: Action, positive: Action) => Number(this.isHeld(positive)) - Number(this.isHeld(negative));
    if (!role || role === "driver") this.send("driver", { steer: Math.min(1, Math.max(-1, axis("steer_left", "steer_right") + this.slid)), brake: this.isHeld("brake") });
    if (!role || role === "jelly_master") this.send("jelly_master", { balance: axis("balance_left", "balance_right") });
  }

  /** Repeats what is held, so the server knows this player is still there. */
  heartbeat(role: Role) {
    if (role === "navigator") this.send("navigator", { ping: false });
    else if (role === "chaos_manager") this.send("chaos_manager", { activate: false });
    else this.sync(role);
  }

  /** Shows key presses on the matching on-screen button without a React render. */
  private paint(action: Action) {
    document.querySelectorAll<HTMLElement>(`[data-action="${action}"]`).forEach((el) => el.toggleAttribute("data-pressed", this.isHeld(action)));
  }
}
