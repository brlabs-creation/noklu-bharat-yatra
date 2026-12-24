import {
  DT,
  applyRoleInput,
  autoOffset,
  createCourse,
  createSim,
  neutralControls,
  stepSim,
  type Controls,
  type Course,
  type InputRejection,
  type Role,
  type RoleInputs,
  type RunResult,
  type SimEvent,
  type SimState,
} from "@auto-chaos/game-core";
import { readSim, type MatchEventMessage, type SimSnapshot } from "@auto-chaos/shared";
import type { GameSession, ViewState } from "./session";

const TICK_MS = DT * 1000;
/** Never guess further ahead than this. On a very slow connection controls feel late instead of wrong. */
const MAX_LEAD_TICKS = 9;
/** How fast a wrong guess is blended away, per second. */
const CORRECTION = 10;
/** Older events are not worth showing, for example after coming back from another app. */
const STALE_EVENT_TICKS = 45;

type Pending = { seq: number; tick: number; input: RoleInputs[Role] };

const copySim = (st: SimState): SimState => ({
  ...st,
  abilities: { shield: { ...st.abilities.shield }, turbo: { ...st.abilities.turbo }, magnet: { ...st.abilities.magnet } },
  hazards: st.hazards.slice(),
  pinged: st.pinged.slice(),
  drops: st.drops.slice(),
  stats: { ...st.stats },
});

/**
 * An online match. `state` is always the server's word: score, hits, jelly and power-ups come from there.
 * `view` runs the same rules a few ticks ahead with this player's own controls, so steering feels instant.
 * When the server disagrees, the picture glides to the server's version.
 */
export class NetSession implements GameSession {
  readonly course: Course;
  readonly view: ViewState;
  private authority: SimState;
  private controls: Controls = neutralControls();
  private guess: SimState;
  private guessControls: Controls = neutralControls();
  private previous: ViewState;
  private current: ViewState;
  private error: ViewState;
  private pending: Pending[] = [];
  private events: SimEvent[] = [];
  private lastEventId = -1;
  /** Server tick time minus local time, smoothed over network jitter. */
  private offsetMs: number | null = null;
  private fresh = false;
  private record: RunResult | null = null;
  roundTripMs = 80;
  /** The seat this player holds. It can change until the match starts. */
  role: Role | null = null;

  constructor(
    readonly seed: string,
    readonly placeId: string,
    private readonly transmit: (role: Role, input: RoleInputs[Role]) => number | null,
  ) {
    this.course = createCourse(seed, placeId);
    this.authority = createSim(this.course);
    this.guess = copySim(this.authority);
    this.current = this.look(this.guess);
    this.previous = this.current;
    this.view = { ...this.current };
    this.error = { s: 0, offset: 0, x: 0, lateralVelocity: 0, speed: 0, lean: 0, air: 0 };
  }

  get state(): Readonly<SimState> {
    return this.authority;
  }

  private look(st: SimState): ViewState {
    return { s: st.s, offset: autoOffset(this.course, st), x: st.x, lateralVelocity: st.lateralVelocity, speed: st.speed, lean: st.lean, air: st.air };
  }

  /** Takes the newest authoritative state. `ack` is the last of our inputs already inside it. */
  receive(snapshot: SimSnapshot, ack: number, now = performance.now()) {
    if (snapshot.tick === this.authority.tick) return;
    const { state, controls } = readSim(this.course, snapshot, DT);
    this.authority = state;
    this.controls = controls;
    this.pending = this.pending.filter((p) => p.seq > ack);
    const offset = state.tick * TICK_MS - now;
    // A long gap means a stall or a reconnect: jump. Otherwise follow slowly so jitter does not shake the picture.
    if (this.offsetMs === null || Math.abs(offset - this.offsetMs) > 400) this.offsetMs = offset;
    else this.offsetMs += (offset - this.offsetMs) * 0.1;
    this.fresh = true;
  }

  receiveEvents(message: MatchEventMessage) {
    for (const e of message.events) {
      if (e.id <= this.lastEventId) continue;
      this.lastEventId = e.id;
      this.events.push(e);
    }
  }

  receiveResult(result: RunResult) {
    this.record = result;
  }

  send<R extends Role>(role: R, input: RoleInputs[R]): InputRejection | null {
    if (role !== this.role) return "not_role_owner";
    if (this.authority.finished) return "wrong_phase";
    const seq = this.transmit(role, input);
    if (seq === null) return "wrong_phase";
    this.pending.push({ seq, tick: this.guess.tick, input });
    return null;
  }

  private stepGuess() {
    if (this.role) {
      for (const p of this.pending) {
        if (p.tick === this.guess.tick || (p.tick < this.guess.tick && this.guess.tick === this.authority.tick)) applyRoleInput(this.guessControls, this.role, p.input);
      }
    }
    stepSim(this.course, this.guess, this.guessControls);
  }

  advance(seconds: number): SimEvent[] {
    const events = this.events.filter((e) => e.type === "finish" || this.authority.tick - e.t / DT < STALE_EVENT_TICKS);
    this.events = [];
    if (this.offsetMs === null) return events;

    const lead = Math.min(MAX_LEAD_TICKS, this.roundTripMs / TICK_MS + 1);
    const target = Math.max(this.authority.tick, Math.min((performance.now() + this.offsetMs) / TICK_MS + lead, this.authority.tick + MAX_LEAD_TICKS + 6));
    const whole = Math.floor(target);

    const shown = this.fresh ? { ...this.view } : null;
    if (this.fresh) {
      this.guess = copySim(this.authority);
      this.guessControls = { ...this.controls };
      this.current = this.look(this.guess);
      this.previous = this.current;
    }
    while (this.guess.tick < whole && !this.guess.finished) {
      this.previous = this.current;
      this.stepGuess();
      this.current = this.look(this.guess);
    }
    // The picture sits between the last two ticks, so it is always one tick behind the guess.
    const t = this.guess.finished ? 1 : Math.min(1, target - whole);
    const keep = Math.exp(-CORRECTION * seconds);
    for (const key of Object.keys(this.view) as (keyof ViewState)[]) {
      const next = this.previous[key] + (this.current[key] - this.previous[key]) * t;
      if (shown) {
        // Expected movement since the last frame is not an error, so compare where we would have been.
        const drift = shown[key] + (key === "s" ? this.view.speed * seconds : key === "offset" || key === "x" ? this.view.lateralVelocity * seconds : 0) - next;
        this.error[key] = Math.abs(drift) > (key === "s" ? 8 : 4) ? 0 : drift;
      } else this.error[key] *= keep;
      this.view[key] = next + this.error[key];
    }
    this.fresh = false;
    return events;
  }

  result(): RunResult | null {
    return this.record;
  }
}
