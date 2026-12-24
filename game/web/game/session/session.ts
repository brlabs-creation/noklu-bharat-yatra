import type { Course, InputRejection, Role, RoleInputs, RunResult, SimEvent, SimState } from "@auto-chaos/game-core";

/** Smoothed values for drawing. Refreshed every frame, never put in React state. */
export type ViewState = {
  s: number;
  /** Sideways distance from the main centre line, including the current branch. */
  offset: number;
  x: number;
  lateralVelocity: number;
  speed: number;
  lean: number;
  air: number;
};

/**
 * The only thing the scene, HUD and controls know about a match.
 * LocalSession runs the rules in the browser. A Colyseus session can implement the same interface
 * by sending `send()` over the socket and filling `state` from server snapshots.
 */
export interface GameSession {
  readonly course: Course;
  readonly state: Readonly<SimState>;
  readonly view: Readonly<ViewState>;
  /** Sends one role's input. Returns the reason if the seat owner check or validation rejects it. */
  send<R extends Role>(role: R, input: RoleInputs[R]): InputRejection | null;
  /** Moves the session on by real seconds and returns everything that happened. */
  advance(seconds: number): SimEvent[];
  result(): RunResult | null;
}
