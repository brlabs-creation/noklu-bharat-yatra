import { RULES, type Role, type SimEvent } from "@auto-chaos/game-core";
import { AdditiveBlending, BoxGeometry, CircleGeometry, Color, ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, type Texture } from "three";
import type { Look } from "@auto-chaos/shared";
import type { ViewState } from "../session/session";
import type { ModelLibrary } from "./assets";
import { Jelly, type Arms, type JellyShape, type Mood } from "./jelly";
import { Spring, damp } from "./spring";
import { signTexture } from "./textures";

export const CREW: Record<Role, { shape: JellyShape; color: string }> = {
  driver: { shape: "drop", color: "#21b8f5" },
  navigator: { shape: "bean", color: "#6fd32f" },
  jelly_master: { shape: "cube", color: "#9a5cff" },
  chaos_manager: { shape: "star", color: "#ff6a1f" },
};
export const HERO_COLOR = "#ffa313";

/** Middle of the painted panel on the right side. */
const PANEL = { x: 0.795, y: 0.7, z: 0.66 };

const SEATS: Record<Role, [number, number, number, number]> = {
  driver: [0, 0.86, -0.42, Math.PI],
  navigator: [-0.44, 0.98, 0.78, 0],
  jelly_master: [0, 0.98, 0.78, 0],
  chaos_manager: [0.44, 0.98, 0.78, 0],
};

const HAND = 0.1;
/** Seconds from the roof to the road. */
export const FALL_S = 1.21;
/** Seconds one crew member needs to hop out at the dhaba, and where each of them lands beside the auto. */
const HOP_S = 0.62;
const LANDING: Record<Role, [number, number]> = { driver: [1.75, -1.5], navigator: [2.2, -0.35], jelly_master: [1.75, 0.8], chaos_manager: [2.4, 1.6] };
/** How low the auto sits at 3, 2 and 1 before it jumps off the line. */
const SQUAT = 0.035;
/** Marks a crash leaves for the rest of the run: position and turn on the body. */
const SCARS: [number, number, number, number, number][] = [[0.42, 0.93, 1.33, 0, 0.5], [-0.5, 0.88, 1.36, 0, -0.35], [0.8, 0.62, 0.5, Math.PI / 2, 0.3], [-0.8, 0.66, 0.2, Math.PI / 2, -0.4]];

/** A hanging thing: it swings when the auto turns, brakes or jumps. */
type Dangler = { group: Group; x: Spring; z: Spring; weight: number };

const REACTS: Partial<Record<SimEvent["type"], Role>> = {
  ping: "navigator",
  route_chosen: "navigator",
  bounce: "jelly_master",
  ability_on: "chaos_manager",
};

export type AutoMotion = {
  view: Readonly<ViewState>;
  /** Extra heading from the road splitting, in radians. */
  drift: number;
  stability: number;
  shield: number;
  turbo: boolean;
  magnet: boolean;
  /** Seconds since the jelly was thrown off, or null while it is still aboard. */
  ejected: number | null;
  /** Seconds since the auto stopped at the dhaba, or null. The crew hops out. */
  arrived: number | null;
  /** 3, 2, 1 while waiting for the start, otherwise 0. */
  squat: number;
  /** Something big is about to hit. The crew covers its eyes. */
  brace: boolean;
  lights: boolean;
  /** Dark enough to see the light on the road. */
  dark: boolean;
  /** Less motion: nothing pulses, stretches or shakes for show. */
  calm: boolean;
};

/** The shared auto with its crew, the jelly on the roof and the three power-up effects. */
export class AutoRig {
  readonly group = new Group();
  readonly hero: Jelly;
  private readonly chassis = new Group();
  private readonly heroSeat = new Group();
  private readonly wheels: { spin: Group; steer: Group }[] = [];
  private readonly crew: Record<Role, Jelly>;
  private readonly heave = new Spring(260, 13);
  private readonly roll = new Spring(130, 9);
  private readonly nose = new Spring(130, 10);
  private readonly bubble: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly flames = new Group();
  private readonly rings: Mesh<TorusGeometry, MeshBasicMaterial>[] = [];
  private readonly owned: { dispose(): void }[] = [];
  private lastSpeed = 0;
  private lastLateral = 0;
  private forward = 0;
  private sideways = 0;
  private time = 0;
  private lastAir = 0;
  private wasLow = 0;
  private duck = 0;
  private danger = false;
  private readonly shell = new Spring(210, 15);
  private stretch = 0;
  private readonly danglers: Dangler[] = [];
  private readonly scars: Mesh[] = [];
  private scarred = 0;
  private readonly beam: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly lamp: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly hands: InstancedMesh<SphereGeometry, MeshStandardMaterial>;
  private readonly m = new Matrix4();
  private readonly size = new Vector3();

  constructor(models: ModelLibrary) {
    this.chassis.add(models.group("auto"));
    this.addLettering();
    for (const [x, z] of [[0, -1.1], [-0.66, 0.82], [0.66, 0.82]] as const) {
      const steer = new Group();
      const spin = models.group("wheel");
      steer.position.set(x, 0.305, z);
      steer.add(spin);
      this.group.add(steer);
      this.wheels.push({ spin, steer });
    }

    this.hero = new Jelly(models, "pudding", HERO_COLOR);
    this.hero.group.scale.setScalar(1.12);
    this.heroSeat.position.set(0, 1.99, 0.22);
    this.heroSeat.add(this.hero.group);
    this.chassis.add(this.heroSeat);

    const seat = (role: Role, i: number) => {
      const jelly = new Jelly(models, CREW[role].shape, CREW[role].color, i + 1);
      const [x, y, z, turn] = SEATS[role];
      jelly.group.position.set(x, y, z);
      jelly.group.rotation.y = turn;
      jelly.group.scale.setScalar(role === "driver" ? 0.72 : 0.6);
      this.chassis.add(jelly.group);
      return jelly;
    };
    this.crew = { driver: seat("driver", 0), navigator: seat("navigator", 1), jelly_master: seat("jelly_master", 2), chaos_manager: seat("chaos_manager", 3) };
    this.group.add(this.chassis);

    const mitt = new SphereGeometry(HAND, 12, 8);
    this.hands = new InstancedMesh(mitt, new MeshStandardMaterial({ roughness: 0.2, envMapIntensity: 1 }), 8);
    this.hands.frustumCulled = false;
    Object.keys(this.crew).forEach((role, i) => [0, 1].forEach((k) => this.hands.setColorAt(i * 2 + k, new Color(CREW[role as Role].color))));
    this.chassis.add(this.hands);
    this.owned.push(mitt, this.hands.material, this.hands);

    this.addScars();
    const shine = new CircleGeometry(0.15, 20).rotateY(Math.PI);
    this.lamp = new Mesh(shine, new MeshBasicMaterial({ color: "#fff6c8", toneMapped: false }));
    this.lamp.position.set(0, 0.83, -1.49);
    // A pool of light on the road. Seen from behind, a cone of light would sit on top of the jelly.
    const pool = new CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(1.5, 1, 3.2);
    this.beam = new Mesh(pool, new MeshBasicMaterial({ color: "#ffe08a", transparent: true, opacity: 0.2, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
    this.beam.position.set(0, 0.06, -5.4);
    this.chassis.add(this.lamp, this.beam);
    this.owned.push(shine, pool, this.lamp.material, this.beam.material);
    this.hang(models, "charm", [[-0.98, 1.72, 0.9]], 1);
    this.hang(models, "tassel", [[-0.72, 1.6, 1.22], [0.72, 1.6, 1.22]], 0.7);
    for (const side of [-1, 1]) {
      const panel = this.extra(models, "side_panel");
      if (!panel) break;
      // Bolted over the wheel arch, just clear of it.
      panel.position.set(side * PANEL.x, PANEL.y, PANEL.z);
      panel.scale.x = side;
      this.chassis.add(panel);
    }

    this.bubble = new Mesh(
      new SphereGeometry(1, 32, 20),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPower: { value: 0 } },
        vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vO;
          void main(){ vO = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vP = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vO; uniform float uTime; uniform float uPower;
          void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vP))), 2.2);
            float band = smoothstep(0.93, 1.0, sin(vO.y * 12.0 - uTime * 5.0));
            gl_FragColor = vec4(mix(vec3(0.1,0.85,0.95), vec3(1.0), rim * 0.5), (rim * 0.95 + band * 0.14 + 0.05) * uPower); }`,
      }),
    );
    this.bubble.scale.set(1.75, 2.0, 2.3);
    this.bubble.position.y = 1.5;
    this.group.add(this.bubble);
    this.owned.push(this.bubble.geometry, this.bubble.material);

    for (const [radius, length, color] of [[0.17, 1.3, "#ff7a1f"], [0.09, 0.85, "#fff0a8"]] as const) {
      const geometry = new ConeGeometry(radius, length, 12).rotateX(Math.PI / 2).translate(0, 0, length / 2);
      const material = new MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
      this.owned.push(geometry, material);
      for (const x of [-0.42, 0.42]) {
        const flame = new Mesh(geometry, material);
        flame.position.set(x, 0.45, 1.42);
        this.flames.add(flame);
      }
    }
    this.group.add(this.flames);

    const ring = new TorusGeometry(1, 0.018, 8, 48).rotateX(Math.PI / 2);
    this.owned.push(ring);
    for (let i = 0; i < 3; i++) {
      const material = new MeshBasicMaterial({ color: new Color("#ff4fd0"), transparent: true, depthWrite: false, toneMapped: false });
      const mesh = new Mesh(ring, material);
      mesh.position.y = 0.12;
      this.owned.push(material);
      this.rings.push(mesh);
      this.group.add(mesh);
    }
  }

  /** Decorations are built by tools/build-models.mjs. The auto also works without them. */
  private extra(models: ModelLibrary, name: string): Group | null {
    try {
      return models.group(name);
    } catch {
      return null;
    }
  }

  private hang(models: ModelLibrary, name: string, at: [number, number, number][], weight: number) {
    for (const [x, y, z] of at) {
      const group = this.extra(models, name);
      if (!group) return;
      group.position.set(x, y, z);
      this.chassis.add(group);
      this.danglers.push({ group, x: new Spring(46, 2.6), z: new Spring(46, 2.6), weight });
    }
  }

  /** Sticking plasters, two strips each. They are hidden until a crash earns them. */
  private addScars() {
    const strip = new BoxGeometry(0.42, 0.13, 0.02);
    const paint = new MeshBasicMaterial({ color: "#ffe3b8" });
    const plank = new BoxGeometry(0.95, 0.17, 0.05);
    const wood = new MeshBasicMaterial({ color: "#e8363d" });
    this.owned.push(strip, paint, plank, wood);
    SCARS.forEach(([x, y, z, yaw, tilt], i) => {
      const scar = new Mesh(i === 1 ? plank : strip, i === 1 ? wood : paint);
      if (i !== 1) {
        const across = new Mesh(strip, paint);
        across.rotation.z = Math.PI / 2;
        scar.add(across);
      }
      scar.position.set(x, y, z);
      scar.rotation.set(0, yaw, tilt);
      scar.visible = false;
      this.scars.push(scar);
      this.chassis.add(scar);
    });
  }

  wear(looks: Partial<Record<Role, Look>>) {
    for (const [role, jelly] of Object.entries(this.crew)) jelly.wear(looks[role as Role] ?? "none");
  }

  private addLettering() {
    const board = (lines: string[], w: number, h: number, y: number, z: number, style: Parameters<typeof signTexture>[1]) => {
      const texture: Texture = signTexture(lines, style, 512, Math.round((512 * h) / w));
      const geometry = new PlaneGeometry(w, h);
      const material = new MeshBasicMaterial({ map: texture });
      const mesh = new Mesh(geometry, material);
      mesh.position.set(0, y, z);
      this.chassis.add(mesh);
      this.owned.push(texture, geometry, material);
    };
    board(["HORN OK PLEASE"], 0.98, 0.24, 0.73, 1.424, { bg: "#241547", ink: "#ffcf3f", accent: "#ff3d8b" });
    board(["BR 04 JELLY"], 0.6, 0.145, 0.5, 1.439, { bg: "#ffb21a", ink: "#241547", accent: "#ffb21a" });
  }

  /** The brand's mark as supplied: small stickers on both sides and one at the back. */
  brand(logo: Texture) {
    const material = new MeshBasicMaterial({ map: logo, transparent: true });
    const size = 0.27;
    const face = new PlaneGeometry(size, size);
    this.owned.push(face, material);
    for (const [x, y, z, turn] of [[0.41, 0.53, 1.43, 0], [PANEL.x + 0.034, PANEL.y, PANEL.z, Math.PI / 2], [-PANEL.x - 0.034, PANEL.y, PANEL.z, -Math.PI / 2]] as const) {
      const sticker = new Mesh(face, material);
      sticker.position.set(x, y, z);
      sticker.rotation.y = turn;
      if (turn === 0) sticker.scale.setScalar(0.72);
      this.chassis.add(sticker);
    }
  }

  /** Visual reaction to something the rules reported. */
  react(e: SimEvent) {
    const all = Object.values(this.crew);
    switch (e.type) {
      case "major_hit":
        this.heave.kick(2.2);
        this.nose.kick(-3.2);
        // About a quarter wider at the worst moment.
        this.hero.impulse(8);
        this.hero.startle(0.6);
        all.forEach((j) => (j.impulse(6.5), j.startle(0.6)));
        if (this.scarred < this.scars.length) this.scars[e.hazard === "barrier" && !this.scars[1]!.visible ? 1 : this.scars.findIndex((s, i) => !s.visible && (i !== 1 || this.scarred === 3))]!.visible = true;
        this.scarred = this.scars.filter((s) => s.visible).length;
        break;
      case "minor_hit":
        this.heave.kick(2.6);
        this.nose.kick(1.4);
        this.hero.impulse(4.5);
        this.hero.startle(0.6);
        this.hero.sway(4.5);
        all.forEach((j) => (j.impulse(3.5), j.startle(0.5)));
        break;
      case "smooth_breaker":
        this.heave.kick(1.2);
        this.hero.impulse(1.6);
        break;
      case "perfect_bounce":
        this.heave.kick(1.8);
        break;
      case "shield_block":
        this.nose.kick(-1.2);
        this.hero.impulse(2.5);
        break;
      case "bounce_early":
        this.hero.sway(6);
        break;
      case "avoid_major":
        this.duck = 0.42;
        break;
      case "drop":
        this.hero.impulse(1.5);
        break;
      case "bounce":
        this.hero.impulse(-5);
        break;
      case "ability_on":
        if (e.ability === "turbo") this.nose.kick(2);
        break;
    }
    const role = REACTS[e.type];
    if (role) this.crew[role].impulse(-4);
  }

  update(dt: number, m: AutoMotion) {
    this.time += dt;
    const { view } = m;
    const step = Math.max(dt, 1 / 240);
    this.forward = damp(this.forward, (view.speed - this.lastSpeed) / step, 10, dt);
    this.sideways = damp(this.sideways, (view.lateralVelocity - this.lastLateral) / step, 10, dt);
    this.lastSpeed = view.speed;
    this.lastLateral = view.lateralVelocity;
    const push = Math.max(-1, Math.min(1, this.forward / 18));
    const side = Math.max(-1, Math.min(1, this.sideways / 45));

    const rumble = Math.sin(this.time * 31) * 0.006 * Math.min(1, view.speed / 12);
    const low = m.squat > 0 ? -SQUAT * (4 - m.squat) : 0;
    if (this.wasLow < 0 && low === 0) this.heave.kick(1.6);
    this.wasLow = low;
    this.stretch = damp(this.stretch, m.turbo && !m.calm ? 1 : 0, 9, dt);
    this.chassis.scale.set(1 - 0.03 * this.stretch, 1 - 0.03 * this.stretch, 1 + 0.08 * this.stretch);
    this.chassis.position.y = Math.max(-0.12, this.heave.step(dt, low)) + rumble;
    this.chassis.rotation.z = this.roll.step(dt, side * 0.12 + view.lateralVelocity * 0.006);
    this.chassis.rotation.x = this.nose.step(dt, push * 0.09);
    this.wheels.forEach(({ spin, steer }, i) => {
      spin.rotation.x -= (view.speed / 0.305) * dt;
      if (i === 0) steer.rotation.y = -view.lateralVelocity * 0.055;
    });

    // The roof jelly: hop while in the air, flat landing, then wobble.
    if (this.lastAir > 0 && view.air <= 0) this.hero.impulse(5.5);
    this.lastAir = view.air;
    this.danger = m.stability < 35 && m.ejected === null && m.arrived === null;
    const mood: Mood = this.danger || Math.abs(view.lean) > 0.6 ? "worried" : "calm";
    // One beat a second, together with the heartbeat and the pulsing gauge.
    const nervous = this.danger ? Math.sin(this.time * 9) * 0.07 + Math.sign(view.lean || 1) * 0.16 : 0;
    if (m.ejected === null) {
      const t = view.air > 0 ? 1 - view.air / RULES.jelly.bounceAirS : 0;
      this.hero.group.position.set(view.lean * 0.2, view.air > 0 ? 4 * 1.25 * t * (1 - t) : 0, 0);
      this.hero.group.rotation.set(0, 0, 0);
    } else {
      const t = m.ejected;
      const way = Math.sign(view.lean) || 1;
      const fall = Math.min(t, FALL_S);
      // One bounce on the road, then it stays there and wobbles.
      const after = Math.max(0, t - FALL_S) / 0.55;
      const hop = after > 0 && after < 1 ? 4 * 0.75 * after * (1 - after) : 0;
      this.hero.group.position.set(way * (0.2 + 3 * fall + 0.7 * Math.min(1, after)), t < FALL_S ? Math.max(-1.95, 5.2 * t - 6.2 * t * t) : -1.95 + hop, 0.6 * fall);
      this.hero.group.rotation.z = t < FALL_S ? -way * t * 4.65 : 0;
      this.hero.startle(0.2);
    }
    this.hero.update(dt, { lean: m.ejected === null ? view.lean + nervous : 0, pushX: -side * 0.45, pushZ: push * 0.55, mood });
    this.duck = Math.max(0, this.duck - dt);
    const ducking = this.duck > 0 ? Math.sin((this.duck / 0.42) * Math.PI) : 0;
    Object.entries(this.crew).forEach(([name, jelly], i) => {
      const role = name as Role;
      const flip = role === "driver" ? -1 : 1;
      const [x, y, z, turn] = SEATS[role];
      const idle = this.time + i * 1.9;
      const g = jelly.group;
      if (m.ejected !== null) jelly.startle(0.2);
      const out = m.arrived === null ? 0 : Math.min(1, Math.max(0, (m.arrived - 0.25 - i * 0.16) / HOP_S));
      const [toX, toZ] = LANDING[role];
      // On the ground they jump for joy, each in their own time.
      const joy = out === 1 ? Math.abs(Math.sin((idle - i) * 5.2)) * 0.32 * (m.calm ? 0.3 : 1) : 0;
      const lift = m.turbo && !m.calm ? Math.abs(Math.sin(this.time * 15 + i)) * 0.07 : 0;
      g.position.set(x + (toX - x) * out, y * (1 - out) + 4 * 0.9 * out * (1 - out) + joy + lift - ducking * 0.2, z + (toZ - z) * out);
      // Everyone has a habit: the Driver nods, the Navigator looks around, the Jelly Master looks up, the Chaos Manager fidgets.
      const look = role === "navigator" ? Math.sin(idle * 1.1) * 0.35 : role === "chaos_manager" ? Math.sin(idle * 6) * 0.06 * (Math.sin(idle * 0.8) > 0.2 ? 1 : 0) : 0;
      const nod = role === "jelly_master" ? -0.12 - Math.max(0, Math.sin(idle * 0.9)) * 0.16 : role === "driver" ? Math.max(0, Math.sin(idle * 2.2)) * 0.08 : 0;
      g.rotation.set(nod * (1 - out), turn + look * (1 - out) + (-turn - 0.35) * out, -view.lateralVelocity * 0.035 * flip * (1 - out));
      const arms: Arms = out === 1 || (m.turbo && !m.calm) ? "up" : m.brace || m.ejected !== null ? "cover" : "rest";
      jelly.update(dt, { pushX: -side * 0.7 * flip, pushZ: push * 0.6 * flip, mood, arms });
      g.updateMatrix();
      jelly.hands.forEach((hand, k) => this.hands.setMatrixAt(i * 2 + k, this.m.makeTranslation(hand).premultiply(g.matrix)));
    });
    this.hands.instanceMatrix.needsUpdate = true;

    this.danglers.forEach(({ group, x, z, weight }, i) => {
      group.rotation.z = Math.max(-0.9, Math.min(0.9, x.step(dt, (-side * 0.9 + Math.sin(this.time * 3 + i) * 0.05) * weight)));
      group.rotation.x = Math.max(-0.7, Math.min(0.7, z.step(dt, (push * 0.7 + this.heave.velocity * 0.12) * weight)));
    });
    this.lamp.visible = m.lights;
    this.beam.visible = m.lights && m.dark;

    // Shield flickers in its last second so nobody is surprised when it ends.
    const { uPower, uTime } = this.bubble.material.uniforms as { uPower: { value: number }; uTime: { value: number } };
    const flicker = m.shield < 1.2 ? 0.55 + 0.45 * Math.sin(this.time * 26) : 1;
    uPower.value = damp(uPower.value, m.shield > 0 ? flicker : 0, 14, dt);
    uTime.value = this.time;
    this.bubble.visible = uPower.value > 0.02;
    // Blown up like a balloon: a little too big first, then the right size.
    const blown = Math.max(0.05, this.shell.step(dt, m.shield > 0 ? 1 : 0.55));
    this.bubble.scale.copy(this.size.set(1.75, 2.0, 2.3)).multiplyScalar(m.calm ? 1 : blown);

    const thrust = damp(this.flames.scale.z, m.turbo ? 1 : 0.001, 12, dt);
    this.flames.visible = thrust > 0.03;
    this.flames.scale.set(1, 1, Math.max(0.001, thrust));
    this.flames.children.forEach((f, i) => f.scale.set(1, 1, 0.8 + 0.3 * Math.sin(this.time * 47 + i * 2)));

    this.rings.forEach((ring, i) => {
      ring.visible = m.magnet;
      const t = 1 - ((this.time * 0.9 + i / 3) % 1);
      ring.scale.setScalar(0.8 + t * RULES.abilities.magnet.radius * 0.75);
      ring.material.opacity = Math.sin(t * Math.PI) * 0.5;
    });
  }

  dispose() {
    this.hero.dispose();
    Object.values(this.crew).forEach((j) => j.dispose());
    this.owned.forEach((o) => o.dispose());
  }
}
