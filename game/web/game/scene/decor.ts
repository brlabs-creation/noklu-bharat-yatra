import { createRng, forkSpread, placeById, type Course, type Fork, type Scenery } from "@auto-chaos/game-core";
import { type BufferGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, type Texture } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Pool, type ModelLibrary, type ModelPart } from "./assets";
import type { RoadFrame } from "./frame";
import type { Land } from "./land";
import { boardTexture, signTexture, type Board, type SignStyle } from "./textures";

type Item = { model: string; s: number; offset: number; yaw: number; scale: number; up?: number };

const BEHIND = 26;
const AHEAD = 250;
const STEP = 12;
const SHADOW_RANGE = 60;
/** Nothing solid may stand closer to the middle of the road. */
const EDGE = 6.6;

const PINK: SignStyle = { bg: "#fff1d6", ink: "#d81b6c", accent: "#ffb21a" };
const TEAL: SignStyle = { bg: "#0b7f7c", ink: "#fff1d6", accent: "#07504f" };
const INK: SignStyle = { bg: "#241547", ink: "#ffb21a", accent: "#ff3d8b" };
const STYLES = [PINK, TEAL, INK];

/** These stand along the road. Everything else turns its front to the traffic. */
const ALONG = new Set(["lorry_parked", "school_bus", "street_lamp", "signal", "viaduct", "train", "houseboat", "shikara", "fishing_boat", "camel_sit", "cow_rest"]);
/** These span the road. */
const ACROSS = new Set(["truss_bridge", "bunting"]);
const BOATS = new Set(["houseboat", "shikara", "fishing_boat"]);
const FACE = (side: number) => (side < 0 ? -Math.PI / 2 : Math.PI / 2);

/** Painted boards on models that are built with an empty one: width, height, middle, and what is on it. */
const BOARDS: Record<string, { w: number; h: number; at: [number, number, number][]; art: Board }> = {
  wall_advert: { w: 5.8, h: 2.05, at: [[0, 1.3, 0.13]], art: "advert" },
  film_poster: { w: 2.85, h: 3.8, at: [[0, 3.2, 0.11]], art: "film" },
  shop_row: { w: 2.5, h: 0.56, at: [[-3.1, 2.95, 0.16], [0, 2.95, 0.16], [3.1, 2.95, 0.16]], art: "shops" },
  cafe: { w: 4.2, h: 0.6, at: [[0, 3.2, 0.74]], art: "cafe" },
};

/** Distance of the start gate along the road. The camera ducks under it. */
export const START_GATE = 9;

/** Everything beside the road. Placement comes from the seed, drawing uses one instanced pool per model. */
export class DecorSystem {
  readonly group = new Group();
  private readonly pools = new Map<string, Pool>();
  private readonly items: Item[] = [];
  private readonly signs: { mesh: Group; s: number }[] = [];
  private readonly textures: Texture[] = [];
  private readonly materials: (MeshBasicMaterial | MeshStandardMaterial)[] = [];
  private readonly planes: BufferGeometry[] = [];
  private readonly billboards: number[] = [];
  private windowStart = -999;

  private readonly look: Scenery;

  constructor(private readonly course: Course, private readonly frame: RoadFrame, private readonly models: ModelLibrary, private readonly land: Land, density: number, private readonly logo: Texture | null) {
    this.look = placeById(course.placeId).scenery;
    const busy = (s: number) => course.zones.some((z) => s > z.from - 8 && s < z.to + 8) || course.stops.some((o) => Math.abs(o.s - s) < 12);
    const beforeFork = (s: number) => course.forks.some((f) => s > f.start - 110 && s < f.end + 10);
    for (let s = 150; s < course.length - 60; s += 105) if (!beforeFork(s) && !busy(s)) this.billboards.push(s);
    this.scatter(density);
    this.destination();
    this.furniture();
    for (const item of [...this.items]) if (item.model in BOARDS) this.items.push({ ...item, model: `board:${item.model}` });
    this.items.sort((a, b) => a.s - b.s);
    for (const model of new Set(this.items.map((i) => i.model))) {
      const at = this.items.filter((i) => i.model === model).map((i) => i.s);
      let most = 0;
      for (let from = 0, to = 0; to < at.length; to++) {
        while (at[to]! - at[from]! > BEHIND + AHEAD + STEP) from++;
        most = Math.max(most, to - from + 1);
      }
      const far = model === "crop" || model === this.look.crop;
      const pool = model.startsWith("board:") ? this.boards(model.slice(6), most) : new Pool(models.parts(model), most, { shadow: !far });
      this.pools.set(model, pool);
      this.group.add(pool.group);
    }
    this.placeSigns();
    this.update(0);
  }

  private boards(model: string, most: number): Pool {
    const { w, h, at, art } = BOARDS[model]!;
    const faces = at.map(([x, y, z], i) => {
      const face = new PlaneGeometry(w, h).translate(x, y, z);
      const uv = face.getAttribute("uv");
      for (let k = 0; k < uv.count; k++) uv.setY(k, (uv.getY(k) + i) / at.length);
      return face;
    });
    const geometry = mergeGeometries(faces);
    const texture = boardTexture(art);
    const material = new MeshStandardMaterial({ map: texture, roughness: 0.9 });
    this.planes.push(geometry, ...faces);
    this.textures.push(texture);
    this.materials.push(material);
    return new Pool([{ surface: "matte", geometry } as ModelPart], most, { shadow: false, material });
  }

  /** Posts and stalls that carry lettering. The lettering itself is added in placeSigns. */
  private furniture() {
    this.billboards.forEach((s, n) => this.add("billboard", s, (n % 2 ? -1 : 1) * 9.4, (n % 2 ? -1 : 1) * 0.28, 1, 0));
    for (const stop of this.course.stops) {
      this.add("stop_stall", stop.s, stop.side * (EDGE + 1.6), FACE(stop.side), 1, 0);
      for (const s of [stop.s - 13, stop.s + 5]) this.add("stop_flag", s, stop.side * 6.9, 0, 1, 0);
    }
  }

  private add(model: string, s: number, offset: number, yaw = 0, scale = 1, up?: number) {
    this.items.push({ model, s, offset, yaw, scale, ...(up !== undefined && { up }) });
  }

  /** Clears a stretch of one side, so that something large can stand there. */
  private clear(s: number, side: number, half: number, out = 24) {
    this.items.splice(0, this.items.length, ...this.items.filter((i) => Math.sign(i.offset) !== side || Math.abs(i.s - s) >= half || Math.abs(i.offset) > out));
  }

  /** Puts a model beside the road at a safe distance, whatever its size. Returns how much road it takes up to each side. */
  private stand(model: string, s: number, side: number, back = 0, scale = 1, sink = 0): number {
    const { x, z } = this.models.size(model);
    const along = ALONG.has(model);
    const reach = (along ? x : z) * scale;
    const half = (along ? z : x) * scale;
    const afloat = BOATS.has(model) && this.land.isWater(s, side * 33);
    const offset = side * (afloat ? 33 : EDGE + back + reach);
    this.clear(s, side, half + 1.5, Math.abs(offset) + reach + 1);
    this.add(model, s, offset, along ? (model === "street_lamp" ? FACE(side) : 0) : FACE(side), scale, afloat ? this.land.height(s, offset) : sink ? -sink : undefined);
    return half;
  }

  private scatter(density: number) {
    const { course, look } = this;
    const rng = createRng(`decor:${course.placeId}:${course.seed}`);
    const nearFork = (s: number) => course.forks.some((f) => s > f.start - 15 && s < f.end + 15);
    const zoneAt = (s: number, margin = 6) => course.zones.find((z) => s > z.from - margin && s < z.to + margin);
    const busy = (s: number) => course.stops.some((o) => Math.abs(o.s - s) < 11) || Math.abs(s - course.landmark) < 16 || this.billboards.some((b) => Math.abs(b - s) < 7);
    const end = course.length + 260;
    const wide = (model: string) => this.models.size(model).z * 2 > 9;

    for (const side of [-1, 1]) {
      for (let s = -40; s < end; s += rng.range(6, 12) / density) {
        if (zoneAt(s)) continue;
        const clearance = nearFork(s) ? 18.5 : 9;
        this.add(rng.pick(look.trees), s, side * (clearance + rng.range(0, 7)), rng.range(0, 6.3), rng.range(0.85, 1.25));
        if (rng.next() < 0.6) this.add(rng.pick(look.bushes), s + 3, side * (clearance - 1 + rng.range(0, 5)), rng.range(0, 6.3), rng.range(0.6, 1.1));
        if (rng.next() < 0.3) this.add(rng.pick(look.bushes), s + 2, side * (clearance - 0.5 + rng.range(0, 8)), rng.range(0, 6.3), rng.range(0.5, 1));
      }

      // Scenes, not single objects: a run of houses with a stall and something going on, then open land again.
      let s = rng.range(22, 50);
      while (s < course.length - 30) {
        if (nearFork(s) || zoneAt(s, 14) || busy(s)) {
          s += 6;
          continue;
        }
        const group = 1 + rng.int(3);
        for (let k = 0; k < group && !nearFork(s) && !zoneAt(s, 14) && !busy(s); k++) {
          const model = rng.pick(k === 1 ? look.stalls : look.buildings);
          const half = this.stand(model, s, side, k === 1 ? 0.6 : wide(model) ? 5 : rng.range(3.5, 6));
          if (model === "dhaba") this.sign(["ढाबा · DHABA"], INK, 6.2, 1.1, s, side * (EDGE + 5 + this.models.size("dhaba").z), 3.9, FACE(side), 0.42);
          s += half + rng.range(3.5, 7);
        }
        if (rng.next() < 0.75 && !nearFork(s) && !zoneAt(s, 14) && !busy(s)) {
          const model = rng.pick(look.props);
          if (model === "viaduct") s = this.viaduct(s, side, nearFork, zoneAt);
          else s += this.stand(model, s + 4, side, model === "wall_advert" || model === "film_poster" ? 2.2 : 0.7) + 6;
        }
        s += rng.range(look.gap[0], look.gap[1]) * 0.7;
      }

      if (look.buildings.length > 0 && !look.trees.includes("coconut")) for (let q = 12; q < end; q += 34) if (!busy(q) && !zoneAt(q)) this.add("pole", q, side * (nearFork(q) ? 19.5 : 7.6));

      for (let q = -30; q < end; q += rng.range(9, 18) / density) {
        const offset = side * rng.range(30, 88);
        if (this.land.isWater(q, offset)) {
          if (rng.next() < 0.12 && look.packs.includes("south")) this.add("fishing_boat", q, offset, rng.range(0, 6.3), 1.1, this.land.height(q, offset));
          continue;
        }
        const model = rng.pick(look.far);
        this.add(model, q, offset + (Math.abs(offset) < 40 ? side * this.models.size(model).x : 0), rng.range(0, 6.3), rng.range(1, 1.6));
      }
      if (look.crop) {
        const row = this.models.size(look.crop).z > 1.5;
        for (let q = -20; q < end; q += row ? 4.4 : 2.6 / density) {
          if ((!row && Math.floor(q / 60 + side) % 3 !== 0) || nearFork(q) || zoneAt(q)) continue;
          for (let k = 0; k < (row && density === 1 ? 4 : row ? 2 : 3); k++) {
            const offset = side * (17.5 + k * 2.4 + (row ? 0 : rng.range(-0.6, 0.6)));
            if (!this.land.isWater(q, offset)) this.add(look.crop, q + (row ? 0 : rng.range(-0.8, 0.8)), offset, row ? 0 : rng.range(0, 6.3), row ? 1 : rng.range(1, 1.5));
          }
        }
      }
    }

    if (look.overhead) for (const q of [70, 262, 560, 720, 1010, 1230]) if (!nearFork(q) && !zoneAt(q)) this.add(look.overhead, q, look.overhead === "kites" ? rng.range(14, 20) * (rng.next() < 0.5 ? -1 : 1) : 0, 0, 1, look.overhead === "kites" ? 5 : 0);
    for (const zone of course.zones) this.zone(zone.kind, zone.from, zone.to, rng);
    this.landmarks();

    // Guard rails on the outside of real bends
    for (let s = 20; s < course.length; s += 4) {
      const k = course.curvature[Math.round(s)] ?? 0;
      if (Math.abs(k) > 1 / 230 && !nearFork(s) && !course.stops.some((o) => Math.abs(o.s - s) < 8) && !zoneAt(s, 0)) this.add("guard", s, k > 0 ? -6.3 : 6.3, k > 0 ? Math.PI : 0);
    }
    for (let s = 100; s < course.length; s += 200) if (!nearFork(s) && !zoneAt(s, 0)) this.add("milestone", s, -6.2);
    for (const h of course.hazards) if (h.kind === "breaker" && h.branch === 0) this.add("warning", h.s - 26, 6.4);

    // The island between two branches
    for (const fork of course.forks) {
      for (let s = fork.start + 30; s < fork.end - 30; s += 5) {
        const room = forkSpread(fork, s) - 6;
        if (room < 0.8) continue;
        this.add(rng.pick(look.bushes), s, rng.range(-room, room) * 0.7, rng.range(0, 6.3), rng.range(0.7, 1.1));
        if (room > 2.5 && rng.next() < 0.4) this.add(look.trees[0]!, s, 0, rng.range(0, 6.3), 0.85);
      }
    }
  }

  /** A raised railway along the road, with a train on it. */
  private viaduct(from: number, side: number, nearFork: (s: number) => boolean, zoneAt: (s: number, margin?: number) => unknown): number {
    let s = from + 12;
    let first = s;
    for (let k = 0; k < 4; k++, s += 20) {
      if (nearFork(s + 10) || nearFork(s - 10) || zoneAt(s, 14)) break;
      this.clear(s, side, 11, 17);
      this.add("viaduct", s, side * 12.5, 0, 1);
      first = s;
    }
    if (first > from + 40) this.add("train", first - 22, side * 12.5, 0, 1, 7.84);
    return s;
  }

  /** The two stretches with a rule of their own, so that everybody can see where they begin and end. */
  private zone(kind: "bridge" | "roundabout" | "market", from: number, to: number, rng: ReturnType<typeof createRng>) {
    if (kind === "bridge") {
      for (const side of [-1, 1]) for (let s = from + 2; s < to; s += 4) this.add("bridge_side", s, side * 5.9);
      return;
    }
    if (kind === "roundabout") {
      const middle = (from + to) / 2;
      this.clear(middle, 1, 30, 34);
      this.add("roundabout", middle, 19, 0, 1.45);
      for (const side of [-1, 1]) for (const s of [from - 4, to + 4]) this.add("signal", s, side * 7);
      return;
    }
    for (const side of [-1, 1]) {
      let s = from;
      while (s < to) {
        const model = rng.pick(rng.next() < 0.65 ? this.look.stalls : ["shop_row", ...this.look.buildings.filter((b) => this.models.size(b).z < 4.2)]);
        s += this.models.size(model).x;
        this.stand(model, s, side, 0.5);
        s += this.models.size(model).x + rng.range(0.4, 1.6);
      }
    }
    for (let s = from + 6; s < to; s += 18) this.add("bunting", s, 0, 0, 1, 0);
  }

  /** The sight of the place: at the start, where it can be looked at in peace, on the way, and once more near the end. */
  private landmarks() {
    const model = this.look.landmark;
    if (ACROSS.has(model)) {
      for (const s of [this.course.landmark, this.course.landmark + 7, this.course.landmark + 14, 1010]) this.add(model, s, 0, 0, 1, 0);
      return;
    }
    const tall = this.models.size(model).y;
    // Small things become a proper sight as a group of three.
    const many = tall < 7;
    for (const [s, side] of [[46, 1], [this.course.landmark, -1], [1012, 1]] as const) {
      if (many) {
        const { x, z } = this.models.size(model);
        const gap = (ALONG.has(model) ? z : x) * 2 + 1.5;
        for (const k of [-1, 0, 1]) this.stand(model, s + k * gap, side, 3 + Math.abs(k) * 1.5);
      } else this.stand(model, s, side, 5);
    }
  }

  /** Clears the roadside past the finish and puts the dhaba there. */
  private destination() {
    const s = this.course.length + 34;
    this.items.splice(0, this.items.length, ...this.items.filter((i) => Math.abs(i.s - s) > 13 || Math.abs(i.offset) > 24));
    for (const side of [-1, 1]) {
      const yaw = (side * Math.PI) / 2;
      this.add(side > 0 ? "dhaba" : "stall", s, side * (side > 0 ? 12.5 : 9), yaw);
      if (side > 0) this.sign(["ढाबा · DHABA"], INK, 6.2, 1.1, s, 12.5, 3.9, yaw, 0.42);
    }
  }

  private sign(lines: string[], style: SignStyle, w: number, h: number, s: number, offset: number, up: number, yaw: number, forward = 0.12): Group {
    const texture = signTexture(lines, style, 768, Math.round((768 * h) / w));
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false, color: "#f4f0ea" });
    const plane = new PlaneGeometry(w, h);
    this.textures.push(texture);
    this.materials.push(material);
    this.planes.push(plane);
    const group = new Group();
    this.frame.matrix(s, offset, 0, yaw, 1, group.matrix);
    group.matrixAutoUpdate = false;
    const mesh = new Mesh(plane, material);
    // Height is applied inside the tilted group, so the lettering stays on its board on slopes.
    mesh.position.set(0, up, forward);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    this.group.add(group);
    this.signs.push({ mesh: group, s });
    return group;
  }

  private placeSigns() {
    const { course } = this;
    const { signs, stopSign } = this.look;
    this.billboards.forEach((s, n) => {
      const side = n % 2 ? -1 : 1;
      const lines = [...signs[n % signs.length]!];
      const style = STYLES[n % STYLES.length]!;
      const offset = side * 9.4;
      this.sign(lines, style, 4.0, 1.95, s, offset, 3.5, side * 0.28);
    });
    for (const stop of course.stops) {
      const offset = stop.side * (EDGE + 1.6);
      const name = this.sign([stopSign], PINK, this.logo ? 2.2 : 2.9, 0.62, stop.s, offset, 3.1, FACE(stop.side), 0.77);
      if (this.logo) {
        const material = new MeshBasicMaterial({ map: this.logo, transparent: true, toneMapped: false });
        const plane = new PlaneGeometry(0.66, 0.66);
        this.materials.push(material);
        this.planes.push(plane);
        const badge = new Mesh(plane, material);
        badge.position.set(-1.12, 3.1, 0.78);
        badge.updateMatrix();
        badge.matrixAutoUpdate = false;
        name.add(badge);
        const text = name.children[0]!;
        text.position.x = 0.34;
        text.updateMatrix();
      }
    }
    for (const fork of course.forks) this.forkSigns(fork);
    this.standAlone("gate", START_GATE, 0, 0);
    this.sign(["CHALO! · चलो"], { bg: "#d81b6c", ink: "#fff1d6", accent: "#8a0f45" }, 9.5, 1.3, 9, 0, 6.2, 0, 0.34);
    this.standAlone("gate", course.length, 0, 0);
    this.sign(["PAHUNCH GAYE!"], { bg: "#d81b6c", ink: "#fff1d6", accent: "#8a0f45" }, 9.5, 1.3, course.length, 0, 6.2, 0, 0.34);
  }

  private standAlone(model: string, s: number, offset: number, yaw: number) {
    const group = this.models.group(model);
    group.traverse((part) => {
      part.matrixAutoUpdate = false;
      part.userData.shadow = part.castShadow;
    });
    this.frame.matrix(s, offset, 0, yaw, 1, group.matrix);
    group.matrixAutoUpdate = false;
    this.group.add(group);
    this.signs.push({ mesh: group, s });
  }

  private forkSigns(fork: Fork) {
    const safe: [string[], SignStyle] = [["SAFE ROAD", "fewer drops"], { bg: "#0b7f7c", ink: "#ffffff", accent: "#06514f" }];
    const risky: [string[], SignStyle] = [["RISKY SHORTCUT", "+150 · more drops"], { bg: "#e8363d", ink: "#ffffff", accent: "#8f1219" }];
    for (const s of [fork.start - 45, fork.start + 6]) {
      this.standAlone("gantry", s, 0, 0);
      for (const side of [-1, 1]) {
        const [lines, style] = (fork.risky === "left" ? -1 : 1) === side ? risky : safe;
        const arrow = side < 0 ? `◀ ${lines[0]}` : `${lines[0]} ▶`;
        this.sign([arrow, lines[1]!], style, 4.7, 1.5, s, side * 2.95, 5.2, 0, 0.21);
      }
    }
  }

  castShadows(on: boolean) {
    for (const p of this.pools.values()) p.castShadows(on);
    for (const { mesh } of this.signs) mesh.traverse((part) => void (part.castShadow = on && Boolean(part.userData.shadow)));
  }

  update(s: number) {
    const start = Math.floor(s / STEP) * STEP;
    if (start === this.windowStart) return;
    this.windowStart = start;
    const m = new Matrix4();
    for (const pool of this.pools.values()) pool.begin();
    for (const item of this.items) {
      if (item.s < start - BEHIND) continue;
      if (item.s > start + AHEAD) break;
      const up = item.up ?? (Math.abs(item.offset) > 19 ? this.land.height(item.s, item.offset) : -0.04);
      this.pools.get(item.model)!.put(this.frame.matrix(item.s, item.offset, up, item.yaw, item.scale, m), undefined, item.s < start + SHADOW_RANGE);
    }
    for (const pool of this.pools.values()) pool.end();
    for (const sign of this.signs) sign.mesh.visible = sign.s > start - BEHIND && sign.s < start + AHEAD;
  }

  dispose() {
    this.pools.forEach((p) => p.dispose());
    [...this.textures, ...this.materials, ...this.planes].forEach((d) => d.dispose());
  }
}
