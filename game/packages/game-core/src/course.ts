import { CLASSIC_ID, placeById, type RoadProfile } from "./places";
import { createRng, type Rng } from "./rng";
import { RULES } from "./rules";
import type { Branch, Drop, Fork, Hazard, HazardKind, Objective, Stop, Zone } from "./types";

export const FORK_LENGTH = 200;
export const FORK_RAMP = 55;
/** How far each branch centre sits from the main centre line once the road has split. */
export const FORK_SPREAD = 9.5;

export type Course = {
  seed: string;
  placeId: string;
  length: number;
  hazards: Hazard[];
  drops: Drop[];
  forks: Fork[];
  objective: Objective;
  zones: Zone[];
  stops: Stop[];
  /** Where the sight of this place stands. */
  landmark: number;
  /** How well the tyres hold, compared to dry tarmac. */
  grip: number;
  /** Curvature (1/m) at every whole metre. Positive turns right. */
  curvature: Float32Array;
};

/** Sharpest curvature of a roundabout. */
const ROUND = 1 / 62;
const ZONES = [
  [588, 676],
  [1072, 1160],
] as const;
const STOPS = [128, 706, 1032];
const LANDMARK = 205;

const LANES = [-RULES.road.laneOffset, 0, RULES.road.laneOffset] as const;

const SHAPE: Record<HazardKind, { halfWidth: number; halfLength: number; major: boolean }> = {
  pothole: { halfWidth: 0.85, halfLength: 0.7, major: false },
  breaker: { halfWidth: RULES.road.halfWidth, halfLength: 0.5, major: false },
  water: { halfWidth: 1.4, halfLength: 1.8, major: false },
  barrier: { halfWidth: 1.2, halfLength: 0.35, major: true },
  traffic: { halfWidth: 1.1, halfLength: 2.1, major: true },
};

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Distance of a branch centre from the main centre line at `s` (always positive). */
export function forkSpread(fork: Fork, s: number): number {
  if (s <= fork.start || s >= fork.end) return 0;
  return FORK_SPREAD * smooth((s - fork.start) / FORK_RAMP) * smooth((fork.end - s) / FORK_RAMP);
}

export function forkAt(course: Course, s: number): Fork | undefined {
  return course.forks.find((f) => s > f.start && s < f.end);
}

/** Sideways offset of the lane origin for something on `branch` at `s`. */
export function branchOffset(course: Course, branch: Branch, s: number): number {
  if (branch === 0) return 0;
  const fork = forkAt(course, s);
  return fork ? branch * forkSpread(fork, s) : 0;
}

/**
 * Traffic position is a function of the auto's own distance. The meeting point is therefore fixed by
 * the seed, however fast the crew drives, so traffic can never create an impossible gap.
 */
export function hazardPosition(h: Hazard, autoS: number): number {
  return h.kind === "traffic" ? autoS + (h.s - autoS) * h.closing : h.s;
}

/** Metres to the side of something that is still on its way across the road. 0 when the auto gets there. */
export function crossOffset(h: Hazard, autoS: number): number {
  return h.cross ? h.cross * Math.min(1, Math.max(0, (h.s - autoS - 9) / 42)) : 0;
}

function buildCurvature(rng: Rng, length: number, forks: Fork[], zones: Zone[], curves: number): Float32Array {
  const total = length + 400;
  const raw = new Float32Array(total);
  let s = 70;
  let sign = rng.next() < 0.5 ? -1 : 1;
  while (s < total) {
    const len = Math.round(rng.range(55, 105));
    const k = (sign * curves) / rng.range(135, 260);
    for (let i = s; i < Math.min(total, s + len); i++) raw[i] = k;
    s += len + Math.round(rng.range(20, 60));
    sign = rng.next() < 0.75 ? -sign : sign;
  }
  for (const f of forks) {
    for (let i = Math.max(0, f.start - 50); i < Math.min(total, f.end + 20); i++) raw[i] = raw[i]! * 0.25;
  }
  for (const z of zones) {
    // A roundabout: swing left, all the way round it to the right, swing left again. The others are nearly straight.
    const at = (i: number) => (i - z.from) / (z.to - z.from);
    for (let i = z.from - 12; i < z.to + 12; i++) raw[i] = z.kind !== "roundabout" ? raw[i]! * 0.3 : at(i) < 0 || at(i) > 1 ? 0 : at(i) > 0.25 && at(i) < 0.75 ? ROUND : -ROUND;
  }
  // Moving average: eases every bend in and out.
  const out = new Float32Array(total);
  const w = 14;
  for (let i = 0; i < total; i++) {
    let sum = 0;
    for (let j = -w; j <= w; j++) sum += raw[Math.min(total - 1, Math.max(0, i + j))]!;
    out[i] = sum / (w * 2 + 1);
  }
  return out;
}

export function createCourse(seed: string, placeId: string = CLASSIC_ID): Course {
  const place = placeById(placeId);
  const road: RoadProfile = place.road;
  const tough = RULES.difficulty[place.difficulty];
  const rng = createRng(`${RULES.version}:${place.id}:${seed}`);
  const length = RULES.courseLength;

  const forks: Fork[] = [330, 780].map((base, id) => {
    const start = Math.round(base + rng.range(-20, 25));
    return { id, start, end: start + FORK_LENGTH, risky: rng.next() < 0.5 ? "left" : "right" };
  });

  const zones: Zone[] = ZONES.map(([from, to], i) => ({ kind: road.zones[i]!, from, to }));
  const stops: Stop[] = STOPS.map((s) => ({ s, side: rng.next() < 0.5 ? -1 : 1 }));
  const hazards: Hazard[] = [];
  const drops: Drop[] = [];

  const addHazard = (kind: HazardKind, s: number, x: number, branch: Branch) => {
    const h: Hazard = { id: 0, kind, s, x, branch, closing: 1, ...SHAPE[kind] };
    if (kind === "traffic") makeTraffic(h);
    else dress(h);
    hazards.push(h);
  };
  /** Picks the local shape. Every fourth blocker or so walks into place. */
  const dress = (h: Hazard) => {
    delete h.cross;
    delete h.skin;
    if (h.kind === "breaker") return;
    const walks = h.kind === "barrier" && h.branch === 0 && road.crossing.length > 0 && rng.next() < 0.3;
    const skins = walks ? road.crossing : (road.skins[h.kind as "pothole" | "water" | "barrier"] ?? []);
    if (skins.length > 0) h.skin = rng.pick(skins);
    if (walks) h.cross = (h.x < 0 ? -1 : h.x > 0 ? 1 : rng.next() < 0.5 ? -1 : 1) * 7;
  };
  const makeTraffic = (h: Hazard) => {
    const oncoming = h.x > 0;
    Object.assign(h, { kind: "traffic", ...SHAPE.traffic });
    delete h.cross;
    h.skin = rng.pick(oncoming ? road.skins.oncoming : road.skins.ours);
    h.closing = oncoming ? 1.4 : 0.65;
  };
  const addDrops = (from: number, x: number, branch: Branch, count: number, high = false) => {
    for (let i = 0; i < count; i++) drops.push({ id: 0, s: from + i * 3, x, branch, high });
  };

  const mixTotal = road.mix.pothole + road.mix.water + road.mix.barrier + road.mix.traffic;
  const pickMix = (): HazardKind => {
    let at = rng.next() * mixTotal;
    for (const kind of ["pothole", "water", "barrier", "traffic"] as const) if ((at -= road.mix[kind]) < 0) return kind;
    return "barrier";
  };

  let lastOpen = 1;
  /** One row of hazards. It always leaves at least one lane open, never more than one lane away from the last one. */
  const addRow = (s: number, level: number, branch: Branch, spacing: number) => {
    const roll = rng.next();
    if (roll < road.breakers) {
      addHazard("breaker", s, 0, branch);
      addDrops(s - 1, rng.pick(LANES), branch, 3, true);
      return;
    }
    const lanes = [...LANES];
    lastOpen = Math.min(2, Math.max(0, lastOpen + rng.int(3) - 1));
    const open = lanes.splice(lastOpen, 1)[0]!;
    const kinds: HazardKind[] =
      level < 0.12 ? ["pothole", "water"] : level < RULES.gentleStart.share ? ["pothole", "water", "pothole", "water", "barrier"] : level < 0.3 ? ["pothole", "water", "barrier"] : [];
    const blocked = level > 0.3 && rng.next() < 0.25 + level * 0.4 + tough.pairs ? 2 : 1;
    let trafficUsed = false;
    for (let i = 0; i < blocked; i++) {
      const lane = lanes.splice(rng.int(lanes.length), 1)[0]!;
      let kind = kinds.length > 0 ? rng.pick(kinds) : pickMix();
      if (kind === "traffic" && (trafficUsed || branch !== 0 || lane === 0 || !trafficFits(s, lane))) kind = "barrier";
      if (kind === "traffic") trafficUsed = true;
      addHazard(kind, s, lane, branch);
    }
    const count = Math.min(5, Math.floor((spacing - 9) / 3));
    if (count > 1 && rng.next() < 0.8) addDrops(s - (count - 1) * 1.5, open, branch, count);
  };

  /** A vehicle's whole visible drive must stay on the main road. Vehicles are kept far apart. */
  const trafficFits = (s: number, lane: number) => {
    const from = lane > 0 ? s - 12 : s - 46;
    const to = lane > 0 ? s + 52 : s + 12;
    if (inZone(s, 8) || forks.some((f) => to > f.start - 5 && from < f.end + 5)) return false;
    return !hazards.some((h) => h.kind === "traffic" && Math.abs(h.s - s) < 110);
  };

  const inFork = (s: number) => forks.find((f) => s > f.start - 28 && s < f.end + 12);
  const inZone = (s: number, margin = 0) => zones.find((z) => s > z.from - margin && s < z.to + margin);
  /** The road one lane change takes at full speed with Turbo. Rows never come closer together than this. */
  const room = RULES.auto.endSpeed * RULES.abilities.turbo.speedFactor * (RULES.road.laneOffset / RULES.auto.maxLateral + 0.2) + 2;
  const spacingAt = (s: number) => Math.max(room, road.spacing * tough.spacing * (35 - 12 * (s / length)) * (s < length * RULES.gentleStart.share ? RULES.gentleStart.spacing : 1));

  addDrops(38, 0, 0, 5);
  let s = 85;
  while (s < length - 45) {
    const fork = inFork(s);
    if (fork) {
      s = fork.end + 14;
      continue;
    }
    const spacing = spacingAt(s);
    addRow(s, s / length, 0, spacing);
    s += spacing + rng.range(-1.5, 4);
  }

  // Every road gets at least three vehicles. Side-lane hazards that have room for one are promoted.
  let vehicles = hazards.filter((h) => h.kind === "traffic").length;
  for (const h of hazards) {
    if (vehicles >= 3) break;
    if (h.kind === "traffic" || h.kind === "breaker" || h.s < length * RULES.gentleStart.share) continue;
    const alone = !hazards.some((o) => o !== h && Math.abs(o.s - h.s) < 5);
    if (h.x === 0 && !alone) continue;
    const lane = h.x || (rng.next() < 0.5 ? LANES[0] : LANES[2]);
    if (!trafficFits(h.s, lane)) continue;
    h.x = lane;
    makeTraffic(h);
    vehicles++;
  }

  // A vehicle must never drive through a barrier, so barriers on its path become potholes.
  for (const t of hazards.filter((h) => h.kind === "traffic")) {
    const from = t.closing < 1 ? t.s - 46 : t.s - 12;
    const to = t.closing < 1 ? t.s + 12 : t.s + 52;
    for (const h of hazards) {
      if (h.kind === "barrier" && h.x === t.x && h.s > from && h.s < to) {
        Object.assign(h, { kind: "pothole", ...SHAPE.pothole });
        dress(h);
      }
    }
  }

  // A special stretch keeps bumps and puddles only, a roundabout nothing at all. The lane beside a stall stays free.
  const removed = (h: Hazard) => {
    if (h.kind === "traffic") return false;
    const zone = inZone(h.s, 6);
    if (zone && (h.major || zone.kind === "roundabout")) return true;
    return stops.some((stop) => Math.abs(h.s - stop.s) < 13 && h.x * stop.side > 0);
  };
  hazards.splice(0, hazards.length, ...hazards.filter((h) => !removed(h)));

  for (const fork of forks) {
    const riskyBranch: Branch = fork.risky === "left" ? -1 : 1;
    lastOpen = 1;
    const from = fork.start + 48;
    const to = fork.end - 42;
    for (let q = from; q <= to; q += 23) addRow(q, 0.75, riskyBranch, 26);
    addDrops(from + 10, rng.pick(LANES), riskyBranch, 4);
    const safeBranch: Branch = riskyBranch === -1 ? 1 : -1;
    addHazard("pothole", from + 20, rng.pick(LANES), safeBranch);
    addDrops(from + 45, rng.pick(LANES), safeBranch, 4);
  }

  // A drop inside a solid hazard would bait the driver into a crash. Remove those.
  const clear = drops.filter(
    (d) =>
      d.high ||
      !hazards.some((h) => h.kind !== "breaker" && h.branch === d.branch && Math.abs(h.s - d.s) < h.halfLength + 2 && Math.abs(h.x - d.x) < h.halfWidth + 0.6),
  );

  hazards.sort((a, b) => a.s - b.s).forEach((h, i) => (h.id = i));
  clear.sort((a, b) => a.s - b.s).forEach((d, i) => (d.id = i));

  // Local treats, spread over the main road and away from the very start.
  const plain = clear.filter((d) => d.branch === 0 && !d.high && d.s > 60);
  for (let i = 0; i < RULES.roadside.treats; i++) {
    const d = plain[Math.floor(((i + 0.5) / RULES.roadside.treats) * plain.length)];
    if (d) d.special = true;
  }

  const mission = rng.pick(place.missions);
  const objective: Objective = { kind: mission.kind, name: mission.name, target: mission.target, ...(mission.skin && { skin: mission.skin }) };
  // Not every blocker can be passed closely, so a quiet road asks for less.
  if (mission.kind === "close_calls") objective.target = Math.min(mission.target, Math.max(2, Math.floor(hazards.filter((h) => h.major).length * 0.6)));
  const driven = (h: Pick<Hazard, "s" | "x">) => hazards.some((t) => t.kind === "traffic" && t.x === h.x && h.s > t.s - (t.closing < 1 ? 46 : 12) && h.s < t.s + (t.closing < 1 ? 12 : 52));
  /** Puts obstacles on stretches where nothing else is, until there are enough. */
  const fill = (missing: number, make: (s: number, x: number) => Hazard) => {
    for (let at = length * RULES.gentleStart.share; at < length - 40 && missing > 0; at += 5) {
      const x = rng.next() < 0.5 ? LANES[0] : LANES[2];
      if (inFork(at) || inZone(at, 8) || stops.some((o) => Math.abs(o.s - at) < 14) || driven({ s: at, x }) || hazards.some((o) => o.branch === 0 && Math.abs(o.s - at) < 12)) continue;
      hazards.push(make(at, x));
      missing--;
    }
    hazards.sort((a, b) => a.s - b.s).forEach((h, i) => (h.id = i));
  };
  if (mission.kind === "bounces") {
    let bumps = hazards.filter((h) => h.kind === "breaker" && h.branch === 0).length;
    for (const h of hazards) {
      if (bumps > mission.target) break;
      if (h.branch !== 0 || h.major || h.kind === "breaker" || inZone(h.s, 6) || hazards.some((o) => o !== h && Math.abs(o.s - h.s) < 5)) continue;
      Object.assign(h, { kind: "breaker", x: 0, ...SHAPE.breaker });
      delete h.skin;
      bumps++;
    }
    fill(mission.target + 1 - bumps, (s) => ({ id: 0, kind: "breaker", ...SHAPE.breaker, s, x: 0, branch: 0, closing: 1 }));
  }
  if (mission.kind === "dodges" && mission.skin) {
    // The road must hold more of them than the mission asks for. They take the place of other blockers, late ones first.
    const alone = (h: Hazard) => (h.kind === "pothole" || h.kind === "water") && h.s > length * RULES.gentleStart.share && !inZone(h.s, 6) && !driven(h) && !hazards.some((o) => o !== h && Math.abs(o.s - h.s) < 5);
    const main = hazards.filter((h) => h.branch === 0);
    const blockers = [...main.filter(alone), ...main.filter((h) => h.kind === "barrier")];
    let have = blockers.filter((h) => h.skin === mission.skin).length;
    for (const h of [...blockers].reverse()) {
      if (have > mission.target) break;
      if (h.skin === mission.skin) continue;
      Object.assign(h, { kind: "barrier", ...SHAPE.barrier });
      h.skin = mission.skin;
      h.cross = (h.x < 0 ? -1 : 1) * 7;
      have++;
    }
    const short = mission.target + 1 - have;
    // Hardly any blockers on this road: put the missing ones where nothing else is.
    if (short > 0) fill(short, (s, x) => ({ id: 0, kind: "barrier", ...SHAPE.barrier, s, x, branch: 0, closing: 1, skin: mission.skin!, cross: Math.sign(x) * 7 }));
    have = hazards.filter((h) => h.branch === 0 && h.skin === mission.skin).length;
    objective.target = Math.min(mission.target, Math.max(1, have));
  }

  return { seed, placeId: place.id, length, hazards, drops: clear, forks, objective, zones, stops, landmark: LANDMARK, grip: road.grip, curvature: buildCurvature(rng, length, forks, zones, road.curves) };
}
