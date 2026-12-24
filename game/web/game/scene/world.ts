import { branchOffset, hazardPosition, placeById, sharesRoad, type Course, type Phase, type Role, type SimEvent } from "@auto-chaos/game-core";
import type { Look } from "@auto-chaos/shared";
import { CanvasTexture, type Texture, CircleGeometry, Color, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, RingGeometry, SRGBColorSpace, Vector3 } from "three";
import type { GameSession } from "../session/session";
import type { ModelLibrary } from "./assets";
import { Pool } from "./assets";
import { concerns, describe } from "../notices";
import { useGame } from "../store";
import { AutoRig, FALL_S, HERO_COLOR } from "./auto";
import { DecorSystem, START_GATE } from "./decor";
import { RoadFrame } from "./frame";
import { Land } from "./land";
import { WeatherSystem } from "./weather";
import { HazardSystem, dropColor } from "./hazards";
import { moments } from "./moments";
import { Particles } from "./particles";
import { RoadSystem } from "./road";
import { damp } from "./spring";
import { SIGN_FONT } from "./textures";

const CONFETTI = ["#ff3d8b", "#ffb21a", "#12b5a6", "#9a5cff", "#ffffff", "#6fd32f"];
const DUST = ["#e8cfa8", "#d9b98a", "#fff1d6"];

/** Only the picture stops. The run and the network go on, and the picture then glides to where they are. */
const FREEZE_S = 0.07;
const SLOW_S = 0.9;
const SLOW = 0.4;
/** A big hazard this close, and straight ahead, makes the crew cover its eyes. */
const BRACE_M = 13;

type Flight = { from: Vector3; t: number; color: Color; swirl: number };

/** 3, 2, 1 and CHALO! on a round board under the start gate. */
class StartBoard {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly canvas = document.createElement("canvas");
  private readonly texture: CanvasTexture;
  private shown = -1;
  private pop = 0;

  constructor(frame: RoadFrame) {
    this.canvas.width = this.canvas.height = 256;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(new PlaneGeometry(3.1, 3.1), new MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false }));
    frame.point(START_GATE - 0.7, 0, 3.4, this.mesh.position);
    frame.rotation(START_GATE, 0, this.mesh.quaternion);
    this.mesh.visible = false;
  }

  private paint(n: number) {
    const c = this.canvas.getContext("2d")!;
    const go = n === 0;
    c.clearRect(0, 0, 256, 256);
    const disc = (radius: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(128, 128, radius, 0, Math.PI * 2);
      c.fill();
    };
    disc(126, "#241547");
    disc(116, go ? "#0b7f7c" : "#ffb21a");
    disc(98, "#fff1d6");
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `800 ${go ? 62 : 178}px ${SIGN_FONT}`;
    c.fillStyle = "#8a0f45";
    c.fillText(go ? "CHALO!" : String(n), 128 + 5, (go ? 136 : 146) + 5);
    c.fillStyle = "#d81b6c";
    c.fillText(go ? "CHALO!" : String(n), 128, go ? 136 : 146);
    this.texture.needsUpdate = true;
  }

  update(dt: number, n: number | null, calm: boolean) {
    if (n === null) {
      this.shown = -1;
      this.mesh.visible = false;
      return;
    }
    if (n !== this.shown) {
      this.shown = n;
      this.pop = calm ? 0 : 1;
      this.paint(n);
    }
    this.pop = Math.max(0, this.pop - dt * 4);
    this.mesh.visible = true;
    this.mesh.scale.setScalar(1 + this.pop * this.pop * 0.35);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}

export type WorldInput = {
  session: GameSession;
  events: readonly SimEvent[];
  phase: Phase;
  calm: boolean;
  camera: PerspectiveCamera;
  /** Turns the headlight on in the menus, for example when the whole crew is ready. It is always on during a run. */
  lights?: boolean;
};

/**
 * The whole 3D game world, independent of React. It reads a session and draws it.
 * Nothing in here can change the score or the outcome of a run.
 */
export class GameWorld {
  readonly group = new Group();
  /** World position of the auto. The sun follows it so shadows stay sharp. */
  readonly focus = new Vector3();
  private readonly frame: RoadFrame;
  private readonly road: RoadSystem;
  private readonly decor: DecorSystem;
  private readonly hazards: HazardSystem;
  private readonly auto: AutoRig;
  private readonly particles = new Particles();
  private readonly weather: WeatherSystem;
  private readonly flights: Flight[] = [];
  private readonly flying: Pool;
  private readonly blob: Mesh<CircleGeometry, MeshBasicMaterial>;
  private shadows = "all";
  private time = 0;
  private trauma = 0;
  private ejected: number | null = null;
  private arrived: number | null = null;
  private freeze = 0;
  private slow = 0;
  /** Where the picture was minus where the run is, while it catches up after a freeze. */
  private readonly lag = { s: 0, offset: 0 };
  private readonly shown = { s: 0, offset: 0 };
  private started = 0;
  private wind = 0;
  private steam = 0;
  private nextHazard = 0;
  private readonly board: StartBoard;
  private readonly halo: Mesh<RingGeometry, MeshBasicMaterial>;
  private haloAge = 9;
  private haloSize = 1;
  private splatted = false;
  private rolled = 0;
  private confetti = 0;
  private dust = 0;
  private cameraOffset = 0;
  private cameraReady = false;
  /** Everything that hangs low over the road. */
  private readonly gates: number[];
  private readonly eye = new Vector3();
  private readonly look = new Vector3();
  private readonly lookNow = new Vector3();
  private readonly tmp = new Vector3();
  private readonly q = new Quaternion();
  private readonly m = new Matrix4();

  constructor(private readonly course: Course, models: ModelLibrary, options: { density: number; stallLogo?: Texture | null; autoLogo?: Texture | null }) {
    this.frame = new RoadFrame(course);
    this.gates = [START_GATE, course.length, ...course.forks.flatMap((f) => [f.start - 45, f.start + 6])];
    const land = new Land(course, placeById(course.placeId).scenery);
    this.road = new RoadSystem(course, this.frame, land);
    this.decor = new DecorSystem(course, this.frame, models, land, options.density, options.stallLogo ?? null);
    this.weather = new WeatherSystem(land.look.weather, options.density);
    if (this.weather.object) this.group.add(this.weather.object);
    this.hazards = new HazardSystem(course, this.frame, models);
    this.auto = new AutoRig(models);
    if (options.autoLogo) this.auto.brand(options.autoLogo);
    this.flying = new Pool(models.parts("pickup"), 24, { shadow: false });
    this.blob = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: "#241547", transparent: true, opacity: 0.28, depthWrite: false }));
    this.board = new StartBoard(this.frame);
    this.halo = new Mesh(new RingGeometry(0.84, 1, 40), new MeshBasicMaterial({ color: HERO_COLOR, transparent: true, depthWrite: false, toneMapped: false }));
    this.halo.visible = false;
    this.halo.renderOrder = 3;
    moments.clear();
    this.group.add(this.board.mesh, this.halo, this.particles.streaks.mesh, this.road.group, this.decor.group, this.hazards.group, this.auto.group, this.flying.group, this.blob, this.particles.blobs.mesh, this.particles.planks.mesh);
  }

  /** What each crew member wears. */
  wear(looks: Partial<Record<Role, Look>>) {
    this.auto.wear(looks);
  }

  /** `all` gives everything near the road a real shadow, `auto` only the auto. The soft disc under it stands in for what is missing. */
  setShadows(kind: "all" | "auto" | "none") {
    if (kind === this.shadows) return;
    this.shadows = kind;
    this.blob.material.opacity = kind === "none" ? 0.34 : 0.12;
    this.decor.castShadows(kind === "all");
    this.hazards.castShadows(kind === "all");
  }

  private heroPoint(out: Vector3): Vector3 {
    return out.copy(this.auto.hero.group.getWorldPosition(this.tmp)).setY(this.tmp.y + 0.4);
  }

  private hazardPoint(e: SimEvent, up: number): Vector3 {
    const h = this.course.hazards[e.hazardId ?? 0]!;
    return this.frame.point(h.s, this.hazards.offsetOf(h, h.s), up, new Vector3());
  }

  /** Puts what just happened, and what it was worth, where it happened. */
  private tell(e: SimEvent) {
    if (!concerns(e, useGame.getState().mode) || e.type === "finish") return;
    const info = describe(e);
    const words = info && !info.silent ? info.text : "";
    if (!words && !e.points) return;
    const crash = e.type === "major_hit" || (e.type === "minor_hit" && e.hazardId !== undefined);
    moments.show({ place: crash ? "impact" : "jelly", at: crash ? this.focus.clone().setY(this.focus.y + 1.6) : this.heroPoint(new Vector3()), points: e.points, words, tone: info?.tone ?? (e.points < 0 ? "bad" : "good") });
  }

  private handle(e: SimEvent, session: GameSession, calm: boolean) {
    this.auto.react(e);
    // The last picture starts clean.
    if (e.type === "finish") moments.clear();
    this.tell(e);
    const floor = this.focus.y + 0.05;
    const carry = new Vector3(0, 0, -1).applyQuaternion(this.auto.group.quaternion).multiplyScalar(session.view.speed * 0.75);
    switch (e.type) {
      case "drop": {
        const d = this.course.drops[e.dropId ?? 0]!;
        const from = this.frame.point(d.s, this.hazards.offsetOf(d, d.s), d.high ? 3.5 : 0.95, new Vector3());
        this.flights.push({ from, t: 0, color: dropColor(d), swirl: session.state.abilities.magnet.active > 0 ? (d.x < session.view.x ? -1 : 1) : 0 });
        if (this.flights.length > 24) this.flights.shift();
        break;
      }
      case "major_hit":
        this.trauma = 1;
        if (!calm) this.freeze = FREEZE_S;
        if (e.hazard === "barrier" && !e.skin) this.particles.planks.burst(this.hazardPoint(e, 0.8), floor, { count: 14, colors: ["#e8363d", "#ffffff"], speed: 5, up: 7, size: 0.32, life: 1.3, carry: carry.clone().multiplyScalar(0.6) });
        this.particles.blobs.burst(this.hazardPoint(e, 1), floor, { count: 18, colors: ["#ffd21f", "#ff7a2f", "#ffffff"], speed: 7, up: 5, size: 0.16, life: 0.6, carry });
        break;
      case "minor_hit":
        this.trauma = Math.max(this.trauma, 0.6);
        this.particles.blobs.burst(this.focus, floor, { count: 14, colors: DUST, speed: 4, up: 3, size: 0.26, life: 0.6, gravity: 5, carry });
        break;
      case "splash":
        this.trauma = Math.max(this.trauma, 0.2);
        this.particles.blobs.burst(this.focus, floor, { count: 26, colors: ["#8fe0ff", "#ffffff", "#3fb7ee"], speed: 5, up: 6, size: 0.15, life: 0.7, carry });
        break;
      case "shield_block":
        this.trauma = Math.max(this.trauma, 0.35);
        if (e.hazard === "barrier" && !e.skin) this.particles.planks.burst(this.hazardPoint(e, 0.8), floor, { count: 14, colors: ["#e8363d", "#ffffff"], speed: 6, up: 8, size: 0.32, life: 1.3, carry });
        this.particles.blobs.burst(this.heroPoint(new Vector3()), floor, { count: 26, colors: ["#7ff3ff", "#ffffff"], speed: 7, up: 3, size: 0.13, life: 0.6, gravity: 4, carry });
        break;
      case "avoid_major": {
        const gone = this.course.hazards[e.hazardId ?? 0]!;
        const side = Math.sign(gone.x - session.view.x) || 1;
        const back = new Vector3(0, 0, 1).applyQuaternion(this.auto.group.quaternion);
        for (let i = 0; i < 7; i++) {
          const at = this.tmp.set(side * (1 + Math.random() * 0.5), 0.6 + Math.random() * 1.9, -3 - Math.random() * 3).applyQuaternion(this.auto.group.quaternion).add(this.focus);
          this.particles.streaks.burst(at, floor, { count: 1, colors: ["#ffffff", "#dff6ff"], speed: 0.01, up: 0.01, size: 1, life: 0.42, gravity: 0, carry: back.clone().multiplyScalar(13) });
        }
        break;
      }
      case "ability_off":
        if (e.ability === "shield") this.particles.blobs.burst(this.heroPoint(new Vector3()), floor, { count: 10, colors: ["#7ff3ff", "#ffffff"], speed: 3, up: 1.5, size: 0.08, life: 0.4, gravity: 2, carry });
        break;
      case "perfect_bounce":
        this.haloAge = 0;
        this.haloSize = 1 + Math.min(4, (e.streak ?? 1) - 1) * 0.18;
        this.particles.blobs.burst(this.heroPoint(new Vector3()), floor, { count: 16, colors: ["#ffd21f", "#ffffff"], speed: 4, up: 4, size: 0.12, life: 0.6, carry });
        break;
      case "pit_stop":
      case "zone_clear":
      case "risky_complete":
      case "safe_complete":
      case "objective":
        this.particles.planks.burst(this.heroPoint(new Vector3()), floor, { count: 26, colors: CONFETTI, speed: 5, up: 8, size: 0.1, life: 1.3, gravity: 11, carry });
        break;
      case "finish":
        if (e.reason === "jelly_ejected") {
          this.ejected = 0;
          this.slow = calm ? 0 : SLOW_S;
          this.trauma = calm ? 0 : 0.8;
        } else if (e.reason === "destination") {
          this.confetti = 2.6;
          this.arrived = -0.75;
        }
        break;
    }
  }

  /** Something solid straight ahead, close enough to be scared of. */
  private bracing(session: GameSession): boolean {
    const { state, view, course } = session;
    if (state.finished || state.abilities.shield.active > 0) return false;
    while (this.nextHazard < course.hazards.length && course.hazards[this.nextHazard]!.s < view.s) this.nextHazard++;
    for (let i = this.nextHazard; i < course.hazards.length; i++) {
      const h = course.hazards[i]!;
      if (h.s > view.s + 70) return false;
      if (h.major && state.hazards[h.id] === 0 && hazardPosition(h, view.s) - view.s < BRACE_M && Math.abs(h.x - view.x) < h.halfWidth + 0.5 && sharesRoad(state.branch, h.branch)) return true;
    }
    return false;
  }

  update(real: number, { session, events, phase, calm, camera, lights = false }: WorldInput) {
    const { view, state, course } = session;
    for (const e of events) this.handle(e, session, calm);
    let dt = real;
    if (this.freeze > 0) {
      this.freeze -= real;
      this.lag.s = this.shown.s - view.s;
      this.lag.offset = this.shown.offset - view.offset;
      return;
    }
    if (this.slow > 0) {
      this.slow -= real;
      dt = real * SLOW;
    }
    this.time += dt;
    this.lag.s = damp(this.lag.s, 0, 9, real);
    this.lag.offset = damp(this.lag.offset, 0, 9, real);

    // After the finish the auto coasts to a stop. This is only for show, the run is already scored.
    if (state.finished) this.rolled = damp(this.rolled, state.finished === "destination" ? 17 : 5, state.finished === "destination" ? 2.4 : 1.6, dt);
    const s = view.s + this.rolled + this.lag.s;
    const offset = view.offset + this.lag.offset;
    this.shown.s = view.s + this.lag.s;
    this.shown.offset = offset;
    const drift = Math.atan(branchOffset(course, state.branch, s + 0.5) - branchOffset(course, state.branch, s - 0.5));

    const rig = this.auto.group;
    this.frame.point(s, offset, 0, rig.position);
    this.focus.copy(rig.position);
    this.frame.rotation(s, drift + (state.finished ? 0 : view.lateralVelocity * 0.028), this.q);
    rig.quaternion.copy(this.q);
    this.blob.position.copy(rig.position).y += 0.035;
    this.blob.quaternion.copy(this.q);
    this.blob.scale.set(0.98, 1, 1.65);

    if (this.ejected !== null) {
      this.ejected += dt;
      if (!this.splatted && this.ejected > FALL_S) {
        this.splatted = true;
        this.auto.hero.impulse(9);
        this.particles.blobs.burst(this.heroPoint(new Vector3()), this.focus.y, { count: 40, colors: [HERO_COLOR, "#ffd27a", "#ff7a2f"], speed: 5, up: 6, size: 0.18, life: 1.1 });
      }
    }
    if (this.arrived !== null) this.arrived += dt;
    const { countdown, environment } = useGame.getState();
    this.started = phase === "playing" ? this.started + dt : 0;
    const waiting = phase === "countdown";
    this.board.update(dt, waiting && countdown > 0 ? countdown : waiting || (phase === "playing" && this.started < 1.1 && s < START_GATE) ? 0 : null, calm);
    const live = phase === "playing" || phase === "paused" || phase === "results";
    this.auto.update(dt, {
      view: state.finished ? { ...view, speed: 0, lateralVelocity: 0, lean: state.finished === "destination" ? 0 : view.lean } : view,
      drift,
      stability: state.stability,
      shield: live && !state.finished ? state.abilities.shield.active : 0,
      turbo: !state.finished && state.abilities.turbo.active > 0,
      magnet: !state.finished && state.abilities.magnet.active > 0,
      ejected: this.ejected,
      arrived: this.arrived !== null && this.arrived > 0 ? this.arrived : null,
      squat: waiting ? Math.min(3, countdown) : 0,
      brace: this.bracing(session),
      lights: lights || waiting || (live && state.finished !== "jelly_ejected"),
      dark: environment !== "day",
      calm,
    });

    this.road.update(s);
    this.decor.update(s);
    this.hazards.update(this.time, s, state, phase === "results");
    this.trail(dt, session);
    this.updateFlights(dt);
    if (this.confetti > 0) {
      this.confetti -= dt;
      this.particles.planks.burst(this.tmp.copy(this.focus).setY(this.focus.y + 5.5), this.focus.y + 0.05, { count: 1, colors: [CONFETTI[Math.floor(Math.random() * CONFETTI.length)]!], speed: 5, up: 4, size: 0.13, life: 2.4, gravity: 5 });
    }
    if (this.arrived !== null && (this.steam -= dt) < 0) {
      // Tea is on: steam over the counter of the dhaba.
      this.steam = 0.16;
      this.frame.point(course.length + 32, 9.6 + Math.random() * 2, 1.7, this.tmp);
      this.particles.blobs.burst(this.tmp, this.focus.y, { count: 1, colors: ["#ffffff", "#fff4df"], speed: 0.25, up: 1.3, size: 0.3, life: 1.6, gravity: -0.6 });
    }
    this.ring(dt, camera, calm);
    this.moveCamera(dt, camera, s, offset, phase, session, calm);
    camera.updateMatrixWorld();
    this.weather.update(this.time, camera.position);
    const face = this.heroPoint(new Vector3());
    this.particles.update(dt, camera, face);
    moments.update(camera, face, this.tmp, calm);
  }

  /** A ring in the jelly's colour for every perfect bounce, bigger with each one in a row. */
  private ring(dt: number, camera: PerspectiveCamera, calm: boolean) {
    this.haloAge += dt;
    const t = this.haloAge / 0.45;
    this.halo.visible = t < 1;
    if (t >= 1) return;
    this.heroPoint(this.halo.position);
    this.halo.quaternion.copy(camera.quaternion);
    this.halo.scale.setScalar((calm ? 1.4 : 0.8 + 1.5 * (1 - (1 - t) ** 3)) * this.haloSize);
    this.halo.material.opacity = 1 - t * t;
  }

  private trail(dt: number, session: GameSession) {
    const { view, state } = session;
    this.dust -= dt;
    if (this.dust > 0 || view.speed < 6 || state.finished) return;
    const turbo = state.abilities.turbo.active > 0;
    this.dust = turbo ? 0.03 : 0.09;
    this.tmp.set(Math.random() < 0.5 ? -0.6 : 0.6, 0.15, 1.3).applyQuaternion(this.q).add(this.focus);
    this.particles.blobs.burst(this.tmp, this.focus.y, { count: 1, colors: turbo ? ["#ffb21a", "#ff7a2f"] : DUST, speed: 0.8, up: turbo ? 1 : 0.7, size: turbo ? 0.14 : 0.1, life: turbo ? 0.4 : 0.32, gravity: 0 });
    if (turbo && (this.wind -= 0.03) < 0) {
      this.wind = 0.07;
      const side = Math.random() < 0.5 ? -1 : 1;
      this.tmp.set(side * (1.6 + Math.random() * 1.6), 0.5 + Math.random() * 2.4, -7).applyQuaternion(this.q).add(this.focus);
      this.particles.streaks.burst(this.tmp, this.focus.y, { count: 1, colors: ["#ffffff"], speed: 0.01, up: 0.01, size: 1, life: 0.5, gravity: 0, carry: new Vector3(0, 0, 9).applyQuaternion(this.q) });
    }
  }

  private updateFlights(dt: number) {
    const to = this.heroPoint(new Vector3());
    this.flying.begin();
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i]!;
      f.t += dt / (f.swirl ? 0.38 : 0.24);
      if (f.t >= 1) {
        this.flights.splice(i, 1);
        this.particles.blobs.burst(to, this.focus.y, { count: 5, colors: ["#ffffff", "#ffd27a", "#ff8fc0"], speed: 2.6, up: 2.6, size: 0.09, life: 0.4, gravity: 6 });
        continue;
      }
      const p = f.from.clone().lerp(to, f.t * f.t);
      const bow = Math.sin(f.t * Math.PI);
      p.y += bow * 0.9;
      // The magnet pulls them round in a curve instead of a straight line.
      if (f.swirl) p.add(new Vector3(f.swirl * bow * 1.6, 0, bow * 1.3).applyQuaternion(this.q));
      this.flying.put(this.m.makeTranslation(p).scale(this.tmp.setScalar(1.25 - f.t * 0.7)), f.color);
    }
    this.flying.end();
  }

  private moveCamera(dt: number, camera: PerspectiveCamera, s: number, offset: number, phase: Phase, session: GameSession, calm: boolean) {
    const portrait = camera.aspect < 0.9;
    const orbiting = phase === "role_select" || phase === "loading" || phase === "boot" || phase === "results";
    let fov = portrait ? 66 : 52;
    let rate = 7;
    const over = this.ejected !== null && !orbiting;
    if (over) {
      // Follow the jelly down to the road.
      this.heroPoint(this.look);
      const side = Math.sign(session.view.lean) || 1;
      this.eye.copy(this.look).add(this.tmp.set(side * 1.2, portrait ? 2.6 : 1.9, portrait ? 8.5 : 6.2).applyQuaternion(this.q));
      this.look.y += portrait ? 0.2 : 0.35;
      rate = calm ? 14 : 4.5;
      fov = portrait ? 60 : 46;
    } else if (this.arrived !== null && this.arrived > -0.3 && !orbiting) {
      // Swing round to the left, so the crew and the dhaba behind it are both in the picture.
      this.eye.copy(this.focus).add(this.tmp.set(portrait ? -2 : -4.4, portrait ? 4 : 2.9, portrait ? 11 : 7.6).applyQuaternion(this.q));
      this.look.copy(this.focus).add(this.tmp.set(portrait ? 1.4 : 2.6, 1.3, -1.5).applyQuaternion(this.q));
      rate = 3;
      fov = portrait ? 62 : 50;
    } else if (orbiting) {
      // After a run the camera stays over the road. Beside it there are stalls, and it would end up inside one.
      const [middle, swing] = phase === "results" ? [offset > 0 ? -0.3 : 0.3, 0.2] : [0.55, 0.5];
      const angle = calm ? middle : middle + Math.sin(this.time * 0.22) * swing;
      const radius = portrait ? 9.5 : 7.4;
      // On wide screens the menus sit on the right, so the auto is framed to the left.
      this.tmp.set(Math.sin(angle) * radius, 2.9, Math.cos(angle) * radius).applyQuaternion(this.q);
      this.eye.copy(this.focus).add(this.tmp);
      const right = this.tmp.set(Math.cos(angle), 0, -Math.sin(angle)).applyQuaternion(this.q);
      this.look.copy(this.focus).addScaledVector(right, portrait ? 0 : 2.3).setY(this.focus.y + (portrait ? -0.4 : 1.35));
      rate = 2.6;
      fov = portrait ? 58 : 46;
    } else {
      this.cameraOffset = damp(this.cameraOffset, offset, 5.5, dt);
      const back = portrait ? 9.9 : 7.5;
      // Duck under the start and finish gates and the signs at a split instead of flying through them.
      const height = portrait ? 6.3 : 4.75;
      const gate = Math.min(...this.gates.map((at) => Math.abs(s - back - at)));
      this.frame.point(s - back, this.cameraOffset * 0.92, height - (height - 3) * Math.exp(-((gate / 5) ** 2)), this.eye);
      this.frame.point(s + (portrait ? 9 : 10), this.cameraOffset, 0.7, this.look);
      if (!calm) fov += session.state.abilities.turbo.active > 0 ? 11 : (session.view.speed - 14) * 0.45;
      rate = 14;
    }
    if (!this.cameraReady) {
      this.cameraReady = true;
      this.cameraOffset = offset;
      camera.position.copy(this.eye);
      this.lookNow.copy(this.look);
    }
    camera.position.set(damp(camera.position.x, this.eye.x, rate, dt), damp(camera.position.y, this.eye.y, rate, dt), damp(camera.position.z, this.eye.z, rate, dt));
    this.lookNow.set(damp(this.lookNow.x, this.look.x, rate, dt), damp(this.lookNow.y, this.look.y, rate, dt), damp(this.lookNow.z, this.look.z, rate, dt));
    camera.lookAt(this.lookNow);

    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    if (this.trauma > 0 && !calm) {
      const k = this.trauma * this.trauma;
      camera.rotation.z += k * 0.045 * Math.sin(this.time * 53);
      camera.rotation.x += k * 0.03 * Math.sin(this.time * 47 + 1);
    }
    const nextFov = damp(camera.fov, fov, 5, dt);
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }

  dispose() {
    this.weather.dispose();
    this.road.dispose();
    this.decor.dispose();
    this.hazards.dispose();
    this.auto.dispose();
    this.board.dispose();
    this.halo.geometry.dispose();
    this.halo.material.dispose();
    moments.clear();
    this.flying.dispose();
    this.particles.dispose();
    this.blob.geometry.dispose();
    this.blob.material.dispose();
  }
}
