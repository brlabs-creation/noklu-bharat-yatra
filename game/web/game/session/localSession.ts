import {
  Autopilot,
  DT,
  ROLES,
  SeatMap,
  autoOffset,
  createCourse,
  createSim,
  neutralControls,
  stepSim,
  toResult,
  type Course,
  type InputRejection,
  type Role,
  type RoleInputs,
  type RunResult,
  type SimEvent,
  type SimState,
} from "@auto-chaos/game-core";
import type { GameSession, ViewState } from "./session";

const LOCAL_PLAYER = "local-player";
const AUTOPILOT = "autopilot";

const snapshot = (course: Course, st: SimState): ViewState => ({
  s: st.s,
  offset: autoOffset(course, st),
  x: st.x,
  lateralVelocity: st.lateralVelocity,
  speed: st.speed,
  lean: st.lean,
  air: st.air,
});

/** Runs a match in the browser. Seats you do not take are driven by the autopilot. */
export class LocalSession implements GameSession {
  readonly course: Course;
  readonly state: SimState;
  readonly view: ViewState;
  private readonly controls = neutralControls();
  private readonly seats = new SeatMap(true);
  private readonly autopilot = new Autopilot();
  private previous: ViewState;
  private current: ViewState;
  private debt = 0;
  private seq = 0;

  constructor(seed: string, myRoles: readonly Role[], placeId?: string) {
    this.course = createCourse(seed, placeId);
    this.state = createSim(this.course);
    this.current = snapshot(this.course, this.state);
    this.previous = this.current;
    this.view = { ...this.current };
    for (const role of ROLES) this.seats.claim(role, myRoles.includes(role) ? LOCAL_PLAYER : AUTOPILOT);
  }

  send<R extends Role>(role: R, input: RoleInputs[R]): InputRejection | null {
    return this.sendAs(LOCAL_PLAYER, role, input);
  }

  private sendAs<R extends Role>(playerId: string, role: R, input: RoleInputs[R]) {
    if (this.state.finished) return "wrong_phase";
    return this.seats.accept(this.controls, { playerId, role, seq: this.seq++, input });
  }

  advance(seconds: number): SimEvent[] {
    const events: SimEvent[] = [];
    // A long stall (tab switch, slow frame) is dropped instead of fast-forwarding the crew into a wall.
    this.debt = Math.min(this.debt + seconds, 0.2);
    while (this.debt >= DT && !this.state.finished) {
      this.debt -= DT;
      for (const role of ROLES) {
        if (this.seats.ownerOf(role) !== AUTOPILOT) continue;
        const input = this.autopilot.think(role, this.course, this.state);
        if (input) this.sendAs(AUTOPILOT, role, input);
      }
      events.push(...stepSim(this.course, this.state, this.controls));
      this.previous = this.current;
      this.current = snapshot(this.course, this.state);
    }
    const t = this.state.finished ? 1 : this.debt / DT;
    for (const key of Object.keys(this.view) as (keyof ViewState)[]) {
      this.view[key] = this.previous[key] + (this.current[key] - this.previous[key]) * t;
    }
    return events;
  }

  result(): RunResult | null {
    return this.state.finished ? toResult(this.course, this.state) : null;
  }
}
