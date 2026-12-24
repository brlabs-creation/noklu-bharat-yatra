import { PhaseMachine, isPlace, placeById, ROLES, RULES, objectiveProgress, openFork, type Branch, type Course, type Role, type SimEvent, type SimState } from "@auto-chaos/game-core";
import { audio, type Ambience } from "./audio/engine";
import { NET, type CrewState } from "@auto-chaos/shared";
import { ControlPad, actionForKey } from "./controls";
import { concerns, describe } from "./notices";
import { online } from "./online/client";
import { me, serverNow, useOnline } from "./online/store";
import { LocalSession } from "./session/localSession";
import type { GameSession } from "./session/session";
import { brandLogoUrl } from "@game/brand/brand";
import { track } from "@game/lib/track";
import { stamp } from "./india/passport";
import { useGame, type Fault, type Hud, type LaneMap, type Quality, type SeatMode, type Steering, type Tier } from "./store";

const COUNTDOWN_S = 3;
const HUD_INTERVAL_S = 0.1;
/** How long each last picture plays before the results. A tap skips it. */
const ENDING_S = { destination: 3.2, jelly_ejected: 3.7, time_up: 2.2 } as const;
const ENDING_CALM_S = 2;
const HEARTBEAT_S = 1;
/** Below this much jelly it is in danger: it leans, looks scared and everyone hears its heart. */
export const DANGER = 35;
const SETTINGS_KEY = "auto-chaos:settings";

const rolesFor = (mode: SeatMode): readonly Role[] => (mode === "all" ? ROLES : mode === "watch" ? [] : [mode]);

/** What has to happen before the 3D scene can be shown. */
const STEPS = ["code", "auto", "jellies", "hazards", "roadside", "place", "graphics", "first frame"] as const;
export type LoadStep = (typeof STEPS)[number];
const QUALITIES: readonly Quality[] = ["auto", "high", "medium", "low"];

/** How far the Navigator's lane map looks ahead. The others can hardly make out an obstacle beyond 80 metres. */
export const MAP_REACH = 170;

/** What the Navigator's lane map shows. It is drawn from the road every player already has, so it is a hint, not a secret. */
function laneMap(course: Course, st: Readonly<SimState>): LaneMap {
  const fork = course.forks[st.forkIndex];
  const chosen = st.branch !== 0 ? st.branch : st.routeChoice === "left" ? -1 : st.routeChoice === "right" ? 1 : 0;
  // Nothing is shown past a split until the road is chosen.
  const end = fork && st.branch === 0 && chosen === 0 ? Math.min(st.s + MAP_REACH, fork.start) : st.s + MAP_REACH;
  const near = (i: { s: number; branch: Branch }) => i.s > st.s + 4 && i.s < end && (i.branch === 0 || i.branch === chosen);
  return {
    hazards: course.hazards.filter((h) => near(h) && st.hazards[h.id] === 0).map((h) => ({ id: h.id, kind: h.kind, x: h.x, ahead: h.s - st.s })),
    drops: course.drops.filter((d) => near(d) && !d.high && !st.drops[d.id]).map((d) => ({ id: d.id, x: d.x, ahead: d.s - st.s })),
    split: fork && st.branch === 0 && fork.start < st.s + MAP_REACH ? fork.start - st.s : null,
    markedUntil: st.mark === null ? 0 : st.markUntil - st.s,
  };
}

const newSeed = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

/** Storage can be blocked in private windows. The game must still run. */
const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};

/** Runs the round: phases, clock, sounds, HUD updates and settings. The scene calls tick() once per frame. */
/** The sound of a place follows from how it looks. */
function ambienceOf(place: string): Ambience {
  const { weather, packs, water } = placeById(place).scenery;
  if (weather === "rain") return "rain";
  if (weather === "snow" || weather === "dust") return "wind";
  if (water?.kind === "sea") return "sea";
  return packs.includes("city") ? "city" : "fields";
}

class Director {
  session: GameSession | null = null;
  readonly pad = new ControlPad((role, input) => {
    if (this.phases.phase === "playing" && !this.away) this.session?.send(role, input);
  });
  /** Frame timings for the developer panel. */
  readonly perf = { fps: 0, worstMs: 0, workMs: 0, calls: 0, triangles: 0, sharpness: 1, even: false, /** Milliseconds between the latest frames. */ gaps: [] as number[] };
  private readonly phases = new PhaseMachine((phase) => useGame.setState({ phase }));
  private countdownLeft = 0;
  private hudIn = 0;
  private endIn = 0;
  private heartIn = 0;
  /** Server time when an online match starts. 0 in practice. */
  private startAt = 0;
  private beatIn = 0;
  /** True while a screen covers the controls of an online run. This browser then stays silent, and the server lets autopilot take the seat. */
  private away = false;
  private readonly steps = new Set<LoadStep>();

  constructor() {
    online.events = {
      onRoad: (session) => this.show(session, session.seed),
      onChange: (state) => this.follow(state),
      onEnd: () => this.stopOnline(),
    };
  }

  get isOnline() {
    return useOnline.getState().link !== "off";
  }

  /** Called once by the page. `road` replays a shared road. */
  boot(options: { road?: string | null; place?: string | null; calm: boolean; tier: Tier; touch: boolean }) {
    if (this.phases.phase !== "boot") return;
    let saved: Partial<{ muted: boolean; volume: number; calm: boolean; quality: Quality; steering: Steering }> = {};
    try {
      const parsed: unknown = JSON.parse(storage.get(SETTINGS_KEY) ?? "{}");
      if (parsed && typeof parsed === "object") saved = parsed;
    } catch {}
    const quality = QUALITIES.includes(saved.quality!) ? saved.quality! : "auto";
    const volume = typeof saved.volume === "number" && saved.volume >= 0 && saved.volume <= 1 ? saved.volume : 0.8;
    const muted = saved.muted === true;
    useGame.setState({
      calm: typeof saved.calm === "boolean" ? saved.calm : options.calm,
      muted,
      volume,
      quality,
      steering: saved.steering === "slide" || saved.steering === "buttons" ? saved.steering : options.touch ? "slide" : "buttons",
      tier: quality === "auto" ? options.tier : quality,
    });
    audio.setVolume(muted ? 0 : volume);
    const seed = /^[A-Z0-9]{3,12}$/.test(options.road ?? "") ? options.road! : newSeed();
    if (isPlace(options.place)) useGame.setState({ place: options.place });
    this.prepare(seed, "watch");
    this.phases.go("loading");
    // The menus work without the 3D scene, which loads behind them.
    this.phases.go("role_select");
  }

  /** One more part of the 3D scene is in place. After the last one it can be shown. */
  progress(step: LoadStep) {
    this.steps.add(step);
    const ready = this.steps.size === STEPS.length;
    const { waiting } = useGame.getState();
    useGame.setState({ loaded: this.steps.size / STEPS.length, ready, waiting: waiting && !ready });
    if (ready && waiting) this.beginCountdown();
  }

  /** Something has to be fetched again, for example the models of another place. */
  waitFor(step: LoadStep) {
    this.steps.delete(step);
    useGame.setState({ loaded: this.steps.size / STEPS.length, ready: false });
  }

  fail(fault: Fault) {
    if (this.phases.phase === "playing" || this.phases.phase === "countdown") this.pause();
    // Taking the broken scene down also stops the graphics. That must not hide the real reason.
    if (useGame.getState().fault !== "load_failed") useGame.setState({ fault });
  }

  recovered() {
    useGame.setState({ fault: null });
  }

  private prepare(seed: string, mode: SeatMode) {
    this.show(new LocalSession(seed, rolesFor(mode), useGame.getState().place), seed);
  }

  private show(session: GameSession, seed: string) {
    this.session = session;
    this.endIn = 0;
    audio.setPlace(ambienceOf(session.course.placeId));
    useGame.setState((s) => ({ seed, place: session.course.placeId, runId: s.runId + 1, hud: this.readHud(), result: null, ending: null, newBest: false, newStamp: false, menuOpen: false, announcement: "" }));
  }

  /** Moves this browser to whatever phase the server's room is in. */
  private follow(state: CrewState) {
    const here = this.phases.phase;
    this.startAt = state.startAt;
    if (state.phase === "countdown" || state.phase === "playing" || state.phase === "results") {
      if (here !== "role_select") return;
      useGame.setState({ mode: me(useOnline.getState().room)?.role || "watch", menuOpen: false });
      // Coming back after a reload lands in the middle of a match, or right at its results.
      if (state.phase !== "countdown") this.phases.go("playing");
      else if (this.phases.go("countdown")) {
        this.countdownLeft = COUNTDOWN_S + 1;
        useGame.setState({ countdown: COUNTDOWN_S, announcement: "Starting soon" });
      }
    } else if (here !== "role_select") this.stopOnline();
  }

  private stopOnline() {
    this.pad.releaseAll();
    useGame.setState({ menuOpen: false });
    this.phases.go("role_select");
  }

  /** Back to practice mode with a road of our own. */
  leaveRoom() {
    online.leave();
    this.startAt = 0;
    this.stopOnline();
    this.prepare(newSeed(), "watch");
  }

  /** Practice mode: another place, on the road with the same code. */
  travel(place: string) {
    if (this.isOnline || !isPlace(place) || place === useGame.getState().place) return;
    useGame.setState({ place });
    this.prepare(useGame.getState().seed, "watch");
  }

  start(mode: SeatMode, seed = useGame.getState().seed) {
    if (this.phases.phase !== "role_select" && this.phases.phase !== "results") return;
    audio.unlock();
    useGame.setState({ mode });
    this.prepare(seed, mode);
    if (useGame.getState().ready) this.beginCountdown();
    else useGame.setState({ waiting: true });
  }

  /** Same seats, new or repeated road. */
  again(sameRoad: boolean) {
    this.start(useGame.getState().mode, sameRoad ? useGame.getState().seed : newSeed());
  }

  toSeats() {
    this.pad.releaseAll();
    if (this.phases.go("role_select")) this.prepare(useGame.getState().seed, "watch");
  }

  private beginCountdown() {
    if (!this.phases.go("countdown")) return;
    this.countdownLeft = COUNTDOWN_S;
    useGame.setState({ countdown: COUNTDOWN_S, announcement: "Starting in 3" });
    audio.countdown(COUNTDOWN_S);
  }

  pause() {
    if (this.isOnline) return;
    // Once the run has ended there is nothing left to pause.
    if (this.session?.state.finished) return;
    if (this.phases.go("paused")) this.pad.releaseAll();
  }

  resume() {
    if (this.phases.phase !== "paused") return;
    audio.unlock();
    this.beginCountdown();
  }

  /** The player cannot reach the controls now. Alone the run waits, online autopilot covers. */
  stepAway() {
    if (!this.isOnline) return this.pause();
    this.pad.releaseAll();
    this.away = true;
  }

  stepBack() {
    this.away = false;
    if (!this.isOnline) return this.resume();
    // The first sign of life hands the seat back.
    this.beatIn = 0;
  }

  togglePause() {
    if (this.isOnline) return useGame.setState((s) => ({ menuOpen: !s.menuOpen }));
    if (this.phases.phase === "paused") this.resume();
    else this.pause();
  }

  set(settings: Partial<{ muted: boolean; volume: number; calm: boolean; quality: Quality; steering: Steering }>) {
    useGame.setState(settings);
    const { muted, volume, calm, quality, steering } = useGame.getState();
    if (settings.quality && settings.quality !== "auto") useGame.setState({ tier: settings.quality });
    audio.setVolume(muted ? 0 : volume);
    storage.set(SETTINGS_KEY, JSON.stringify({ muted, volume, calm, quality, steering }));
  }

  /** Returns true when the key belongs to the game, so the page can stop it from scrolling. */
  key(code: string, down: boolean, repeat: boolean): boolean {
    const phase = this.phases.phase;
    if (down && !repeat && (code === "Escape" || code === "KeyP") && (phase === "playing" || phase === "countdown" || phase === "paused")) {
      this.togglePause();
      return true;
    }
    if (phase !== "playing" && phase !== "countdown") {
      if (!down) this.pad.releaseSource(`key:${code}`);
      return false;
    }
    if (down && !repeat && code === "KeyM") this.set({ muted: !useGame.getState().muted });
    const action = actionForKey(code, useGame.getState().mode);
    if (!action) return false;
    if (down && !repeat) this.pad.press(action, `key:${code}`);
    if (!down) this.pad.release(action, `key:${code}`);
    return true;
  }

  /** Advances the round by real time and returns the events the scene should show this frame. */
  tick(dt: number): readonly SimEvent[] {
    const session = this.session;
    if (!session) return [];
    const phase = this.phases.phase;
    let events: SimEvent[] = [];

    if (phase === "countdown") {
      const before = Math.ceil(this.countdownLeft);
      // Online everyone counts to the same server time. Alone, a slow first frame must not swallow the countdown.
      if (this.startAt) this.countdownLeft = (this.startAt - serverNow()) / 1000;
      else this.countdownLeft -= Math.min(dt, 0.1);
      const now = Math.min(COUNTDOWN_S, Math.ceil(this.countdownLeft));
      if (now < before) {
        audio.countdown(now);
        useGame.setState({ countdown: Math.max(0, now) });
      }
      if (this.countdownLeft <= 0 && this.phases.go("playing")) {
        useGame.setState({ announcement: "Go!" });
        this.pad.sync();
      }
    } else if (phase === "playing") {
      events = session.advance(dt);
      for (const e of events) {
        this.onEvent(e);
        if (e.type === "pit_stop" && brandLogoUrl("pit_stops")) track("pit_stop_seen", {});
      }
      if (session.state.finished) {
        this.endIn -= dt;
        if (!useGame.getState().ending) this.showEnding(session);
        if (this.endIn <= 0) this.finish(session);
      }
      const { mode } = useGame.getState();
      this.beatIn -= dt;
      if (this.isOnline && this.beatIn <= 0 && !this.away && mode !== "all" && mode !== "watch") {
        this.beatIn = NET.heartbeatMs / 1000;
        this.pad.heartbeat(mode);
      }
      this.heartIn -= dt;
      if (this.heartIn <= 0 && !session.state.finished && session.state.stability < DANGER) {
        this.heartIn = HEARTBEAT_S;
        audio.heartbeat();
      }
      this.hudIn -= dt;
      if (this.hudIn <= 0) {
        this.hudIn = HUD_INTERVAL_S;
        useGame.setState({ hud: this.readHud() });
      }
    }
    audio.update(session.view.speed, phase === "playing" && !session.state.finished, session.state.abilities.turbo.active > 0);
    return events;
  }

  private onEvent(e: SimEvent) {
    if (!concerns(e, useGame.getState().mode)) return;
    audio.play(e);
    if (e.type === "finish") {
      this.endIn = useGame.getState().calm ? ENDING_CALM_S : ENDING_S[e.reason!];
      this.pad.releaseAll();
    }
    if ((e.type === "major_hit" || e.type === "minor_hit") && !useGame.getState().calm) navigator.vibrate?.(e.type === "major_hit" ? 120 : 45);
    if (e.type === "fork_open") useGame.setState({ announcement: "Road splits ahead. Navigator, choose left or right." });
    const info = describe(e);
    if (!info) return;
    if (info.say) useGame.setState({ announcement: info.text });
  }

  private showEnding(session: GameSession) {
    const { finished, s } = session.state;
    const metresLeft = Math.max(1, Math.round(session.course.length - s));
    useGame.setState({ ending: { reason: finished!, metresLeft }, metresLeft: finished === "destination" ? 0 : metresLeft, announcement: finished === "destination" ? "You reached the dhaba" : finished === "time_up" ? "Time is up" : `The jelly fell off, ${metresLeft} metres from the dhaba` });
  }

  /** A tap goes straight to the results. */
  skipEnding() {
    if (useGame.getState().ending) this.endIn = 0;
  }

  private finish(session: GameSession) {
    const result = session.result();
    if (!result || !this.phases.go("results")) return;
    const { mode } = useGame.getState();
    const arrived = result.reason === "destination";
    // Four people score more than one, so a crew's score is no personal best.
    const news = mode === "watch" ? { newStamp: false, newBest: false } : stamp(result.mapId, { best: this.isOnline ? 0 : result.score, arrived, mission: result.objectiveDone });
    // Online runs are counted by the server. This is only for practice.
    if (arrived && !this.isOnline && mode !== "watch") track("place_completed", { map_id: result.mapId });
    useGame.setState({ result, ...news, ending: null, menuOpen: false });
  }

  private readHud(): Hud | null {
    if (!this.session) return null;
    const { state: st, course } = this.session;
    const fork = openFork(course, st);
    const next = course.forks.find((f) => f.start > st.s);
    const ability = (id: "shield" | "turbo" | "magnet") => ({ ...st.abilities[id] });
    return {
      score: st.score,
      secondsLeft: Math.max(0, Math.ceil(RULES.maxDurationS - st.elapsed)),
      stability: st.stability,
      progress: Math.min(1, st.s / course.length),
      lean: st.lean,
      speed: st.speed,
      objective: { kind: course.objective.kind, name: course.objective.name, target: course.objective.target, done: Math.min(objectiveProgress(course, st), course.objective.target), complete: st.objectiveDone },
      abilities: { shield: ability("shield"), turbo: ability("turbo"), magnet: ability("magnet") },
      selected: st.selectedAbility,
      pingCooldown: st.pingCooldown,
      bounceCooldown: st.bounceCooldown,
      fork: fork ? { risky: fork.risky, choice: st.routeChoice, timeLeft: (fork.start - st.s) / Math.max(st.speed, 1) } : null,
      mark: st.mark,
      map: useGame.getState().mode === "navigator" ? laneMap(course, st) : null,
      nextSplit: next ? Math.ceil((next.start - st.s) / 10) * 10 : null,
    };
  }
}

export const director = new Director();
