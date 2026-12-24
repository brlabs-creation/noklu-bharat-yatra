import { branchOffset, hazardPosition, type Course } from "./course";
import { clearOneShots, type Controls } from "./inputs";
import { DT, RULES } from "./rules";
import { ABILITIES, type AbilityId, type Branch, type EndReason, type Fork, type Hazard, type Objective, type RunResult, type SimEvent, type SimEventType, type SimState } from "./types";

const R = RULES;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const approach = (v: number, target: number, step: number) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const cool = (v: number) => Math.max(0, v - DT);

export function createSim(course: Course): SimState {
  const ability = (id: AbilityId) => ({ charges: R.abilities[id].charges, cooldown: 0, active: 0, used: 0 });
  return {
    tick: 0,
    elapsed: 0,
    s: 0,
    x: 0,
    lateralVelocity: 0,
    speed: 0,
    lean: 0,
    leanVelocity: 0,
    stability: R.jelly.max,
    air: 0,
    bounceCooldown: 0,
    streak: 0,
    hitCooldown: 0,
    slip: 0,
    branch: 0,
    forkIndex: 0,
    routeChoice: null,
    pingCooldown: 0,
    mark: null,
    markUntil: 0,
    markCooldown: 0,
    abilities: { shield: ability("shield"), turbo: ability("turbo"), magnet: ability("magnet") },
    selectedAbility: "shield",
    hazards: course.hazards.map(() => 0),
    pinged: [],
    drops: course.drops.map(() => false),
    score: 0,
    surviveSeconds: 0,
    goal: 0,
    objectiveDone: false,
    stopIndex: 0,
    zoneIndex: 0,
    zoneClean: false,
    landmarkSeen: false,
    stats: {
      drops: 0,
      minorHits: 0,
      majorHits: 0,
      closeCalls: 0,
      perfectBounces: 0,
      pings: 0,
      riskyRoutes: 0,
      abilitiesUsed: 0,
      shieldBlocks: 0,
      specials: 0,
      stops: 0,
      zones: 0,
      turboHits: 0,
      topSpeed: 0,
      lowestStability: R.jelly.max,
    },
    finished: null,
    nextEventId: 0,
  };
}

export const curvatureAt = (course: Course, s: number): number =>
  course.curvature[clamp(Math.floor(s), 0, course.curvature.length - 1)] ?? 0;

/** The fork whose decision window is open right now, if any. */
export function openFork(course: Course, st: SimState): Fork | undefined {
  const f = course.forks[st.forkIndex];
  return f && st.s >= f.start - R.navigator.decisionDistance && st.s < f.start ? f : undefined;
}

/** Absolute sideways position of the auto from the main centre line. */
export const autoOffset = (course: Course, st: Pick<SimState, "branch" | "s" | "x">): number =>
  branchOffset(course, st.branch, st.s) + st.x;

export const sharesRoad = (branch: Branch, other: Branch): boolean => other === 0 || other === branch;

/**
 * Advances the run by one fixed tick and returns what happened.
 * Pure rules: no clock, no randomness, no rendering. The same course and inputs give the same score.
 */
export function stepSim(course: Course, st: SimState, c: Controls): SimEvent[] {
  if (st.finished) return [];
  const events: SimEvent[] = [];
  const emit = (type: SimEventType, points = 0, extra: Partial<SimEvent> = {}) => {
    st.score = Math.max(0, st.score + points);
    const e: SimEvent = { id: st.nextEventId++, type, t: st.elapsed, points, ...extra };
    events.push(e);
    if (counts(course.objective, e)) st.goal++;
  };

  st.tick++;
  st.elapsed = st.tick * DT;
  st.bounceCooldown = cool(st.bounceCooldown);
  st.air = cool(st.air);
  st.hitCooldown = cool(st.hitCooldown);
  st.slip = cool(st.slip);
  st.pingCooldown = cool(st.pingCooldown);
  st.markCooldown = cool(st.markCooldown);

  // Chaos Manager
  for (const id of ABILITIES) {
    const a = st.abilities[id];
    a.cooldown = cool(a.cooldown);
    if (a.active > 0) {
      a.active = cool(a.active);
      if (a.active === 0) emit("ability_off", 0, { ability: id });
    }
  }
  if (c.select) st.selectedAbility = c.select;
  if (c.activate) {
    const id = st.selectedAbility;
    const a = st.abilities[id];
    if (a.charges > 0 && a.cooldown === 0) {
      a.charges--;
      a.active = R.abilities[id].durationS;
      a.cooldown = R.abilities[id].cooldownS;
      a.used = st.tick;
      st.stats.abilitiesUsed++;
      emit("ability_on", 0, { ability: id });
    } else {
      emit("ability_denied", 0, { ability: id });
    }
  }
  const shield = st.abilities.shield;
  const turbo = st.abilities.turbo.active > 0;
  const magnet = st.abilities.magnet.active > 0;

  // Navigator
  navigatorStep(course, st, c, emit);

  // Driver
  const progress = st.s / course.length;
  const cruise = R.auto.startSpeed + (R.auto.endSpeed - R.auto.startSpeed) * progress;
  const target = cruise * (c.brake ? R.auto.brakeFactor : 1) * (turbo ? R.abilities.turbo.speedFactor : 1);
  const rate = st.speed > target ? (c.brake ? R.auto.brakeDecel : R.auto.accel) : turbo ? R.auto.accel * 2 : R.auto.accel;
  st.speed = approach(st.speed, target, rate * DT);
  st.stats.topSpeed = Math.max(st.stats.topSpeed, st.speed);

  const k = curvatureAt(course, st.s);
  const curveForce = st.speed * st.speed * k;
  const grip = (st.slip > 0 ? R.auto.wetGrip : R.auto.grip) * course.grip;
  const wantLateral = c.steer * R.auto.maxLateral * clamp(st.speed / 10, 0, 1) - curveForce * R.auto.curvePush;
  const before = st.lateralVelocity;
  st.lateralVelocity += (wantLateral - st.lateralVelocity) * Math.min(1, grip * DT);
  st.x += st.lateralVelocity * DT;
  if (Math.abs(st.x) > R.road.edgeLimit) {
    st.x = clamp(st.x, -R.road.edgeLimit, R.road.edgeLimit);
    st.lateralVelocity = 0;
  }
  const previousS = st.s;
  st.s += st.speed * DT;

  // Jelly Master
  if (c.bounce && st.bounceCooldown === 0) {
    st.air = R.jelly.bounceAirS;
    st.bounceCooldown = R.jelly.bounceCooldownS;
    emit("bounce");
  } else if (c.bounce && st.bounceCooldown < R.jelly.bounceCooldownS - R.jelly.bounceGraceS) {
    // Without a price, hammering the button would beat good timing.
    st.stability -= R.jelly.earlyBounce;
    st.streak = 0;
    emit("bounce_early");
  }
  if (st.air === 0) {
    const lateralAccel = (st.lateralVelocity - before) / DT;
    const push =
      -lateralAccel * R.jelly.lateralInertia -
      curveForce * R.jelly.curveInertia +
      st.lean * R.jelly.topple +
      c.balance * R.jelly.balancePower -
      st.leanVelocity * R.jelly.damping;
    st.leanVelocity += push * DT;
    st.lean += st.leanVelocity * DT;
    if (Math.abs(st.lean) > 1) {
      st.lean = Math.sign(st.lean);
      st.leanVelocity = 0;
    }
  } else {
    st.leanVelocity *= 0.9;
    st.lean *= 0.985;
  }
  const tilt = Math.abs(st.lean);
  if (tilt > R.jelly.drainAboveLean) st.stability -= (tilt - R.jelly.drainAboveLean) * R.jelly.drainPerS * DT;
  else if (tilt < R.jelly.regenBelowLean) st.stability += R.jelly.regenPerS * DT;
  st.stability = Math.min(st.stability, R.jelly.max);

  // Hazards
  for (const h of course.hazards) {
    if (h.s > st.s + 12) break;
    if (st.hazards[h.id] !== 0 || h.s < previousS - 20) continue;
    hazardStep(course, st, h, shield.active > 0, turbo, emit);
  }

  // Jelly drops
  for (const d of course.drops) {
    if (d.s > st.s + 8) break;
    if (st.drops[d.id] || d.s < st.s - 6 || !sharesRoad(st.branch, d.branch)) continue;
    const ds = Math.abs(d.s - st.s);
    const dx = Math.abs(d.x - st.x);
    const touched = ds < 1.5 && dx < 1.25 && (!d.high || st.air > 0);
    const pulled = magnet && ds < 5 && dx < R.abilities.magnet.radius;
    if (!touched && !pulled) continue;
    st.drops[d.id] = true;
    st.stats.drops++;
    if (d.special) {
      st.stats.specials++;
      st.stability += R.roadside.specialStability;
    }
    emit("drop", d.special ? R.score.special : R.score.drop, { dropId: d.id, ...(d.special && { special: true }) });
    if (st.stats.drops % R.abilities.dropsPerCharge === 0) recharge(st, emit);
  }

  roadsideStep(course, st, tilt, emit);

  // Survival points and the crew objective
  const seconds = Math.floor(st.elapsed + 1e-6);
  if (seconds > st.surviveSeconds) {
    st.score += (seconds - st.surviveSeconds) * R.score.survivePerSecond;
    st.surviveSeconds = seconds;
  }
  if (!st.objectiveDone && objectiveProgress(course, st) >= course.objective.target) {
    st.objectiveDone = true;
    emit("objective", R.score.objective);
  }

  // Ending. The ejection penalty is applied once because the run stops here.
  st.stability = Math.max(0, st.stability);
  st.stats.lowestStability = Math.min(st.stats.lowestStability, st.stability);
  let reason: EndReason | null = null;
  if (st.stability === 0) reason = "jelly_ejected";
  else if (st.s >= course.length) reason = "destination";
  else if (st.elapsed >= R.maxDurationS) reason = "time_up";
  if (reason) {
    st.finished = reason;
    const intact = reason === "destination" && st.stability >= R.jelly.intactAt;
    emit("finish", reason === "jelly_ejected" ? R.score.ejection : intact ? R.score.finishIntact : 0, { reason });
  }

  clearOneShots(c);
  return events;
}

/** Gives back one charge of the power that was used longest ago, never more than a run starts with. */
function recharge(st: SimState, emit: Emit): void {
  const [oldest] = ABILITIES.filter((id) => st.abilities[id].charges < R.abilities[id].charges).sort((a, b) => st.abilities[a].used - st.abilities[b].used);
  if (!oldest) return;
  st.abilities[oldest].charges++;
  emit("recharge", 0, { ability: oldest });
}

type Emit = (type: SimEventType, points?: number, extra?: Partial<SimEvent>) => void;

function navigatorStep(course: Course, st: SimState, c: Controls, emit: Emit): void {
  const fork = course.forks[st.forkIndex];
  if (fork) {
    const opensAt = fork.start - R.navigator.decisionDistance;
    if (st.branch === 0 && st.s >= opensAt && st.s - st.speed * DT < opensAt) emit("fork_open");
    if (st.branch === 0 && openFork(course, st) && c.routeChoice) {
      st.routeChoice = c.routeChoice;
      emit("route_chosen", 0, { side: c.routeChoice, risky: c.routeChoice === fork.risky });
    }
    if (st.branch === 0 && st.s >= fork.start) {
      const fallback = st.routeChoice === null;
      const side = st.routeChoice ?? (fork.risky === "left" ? "right" : "left");
      st.branch = side === "left" ? -1 : 1;
      emit("fork_entered", 0, { side, risky: side === fork.risky, fallback });
    }
    if (st.branch !== 0 && st.s >= fork.end) {
      const risky = st.branch === (fork.risky === "left" ? -1 : 1);
      const chosen = st.routeChoice !== null;
      st.branch = 0;
      st.routeChoice = null;
      st.forkIndex++;
      if (risky) {
        st.stats.riskyRoutes++;
        emit("risky_complete", R.score.riskyShortcut);
      } else if (chosen) emit("safe_complete", R.score.safeRoad);
    }
  }

  if (st.mark !== null && st.s >= st.markUntil) st.mark = null;
  if (c.mark !== null && st.markCooldown === 0) {
    const next = course.hazards.find((h) => h.kind !== "water" && h.s > st.s + R.navigator.markFrom && h.s < st.s + R.navigator.markMetres && sharesRoad(st.branch, h.branch));
    const until = next ? next.s : st.s + R.navigator.markMetres;
    if (c.mark !== st.mark || until !== st.markUntil) emit("mark", 0, { lane: c.mark });
    st.mark = c.mark;
    st.markUntil = until;
    st.markCooldown = R.navigator.markCooldownS;
  }

  if (c.ping && st.pingCooldown === 0) {
    st.pingCooldown = R.navigator.pingCooldownS;
    const next = course.hazards.find(
      (h) =>
        h.s > st.s + 4 &&
        h.s < st.s + R.navigator.pingRange &&
        h.kind !== "water" &&
        st.hazards[h.id] === 0 &&
        !st.pinged.includes(h.id) &&
        sharesRoad(st.branch, h.branch),
    );
    if (next) {
      st.pinged.push(next.id);
      st.stats.pings++;
      emit("ping", 0, { hazardId: next.id, hazard: next.kind });
    } else {
      emit("ping_empty");
    }
  }
}

function hazardStep(course: Course, st: SimState, h: Hazard, shielded: boolean, turbo: boolean, emit: Emit): void {
  const at = hazardPosition(h, st.s);
  const info = { hazardId: h.id, hazard: h.kind, ...(h.skin && { skin: h.skin }) };
  if (!sharesRoad(st.branch, h.branch)) {
    if (st.s > h.s) st.hazards[h.id] = 2;
    return;
  }
  const reach = h.halfLength + R.auto.halfLength;
  if (st.s - at > reach) {
    st.hazards[h.id] = 2;
    if (course.objective.kind === "dodges" && h.skin === course.objective.skin) st.goal++;
    if (h.major) {
      // Judged on the lateral gap as the auto clears the hazard. A pinged hazard counts from any distance.
      const gap = Math.abs(st.x - h.x) - h.halfWidth - R.auto.halfWidth;
      if (gap <= R.hits.nearMissGap || st.pinged.includes(h.id)) {
        st.stats.closeCalls++;
        emit("avoid_major", R.score.avoidMajor, info);
      }
    }
    return;
  }
  const overlaps = Math.abs(st.s - at) < reach && Math.abs(st.x - h.x) < h.halfWidth + R.auto.halfWidth;
  if (!overlaps) return;

  if (h.kind === "water") {
    st.hazards[h.id] = 1;
    st.slip = R.hits.waterSlipS;
    st.stability -= R.hits.waterStability;
    emit("splash", 0, info);
    return;
  }
  if (!h.major && st.air > 0) {
    st.hazards[h.id] = 3;
    st.stats.perfectBounces++;
    const pay = R.score.perfectBounce;
    emit("perfect_bounce", pay[Math.min(st.streak, pay.length - 1)], { ...info, streak: ++st.streak });
    return;
  }
  if (h.kind === "breaker" && st.speed < R.hits.breakerSafeSpeed) {
    st.hazards[h.id] = 3;
    emit("smooth_breaker", 0, info);
    return;
  }
  if (shielded) {
    st.hazards[h.id] = 3;
    st.abilities.shield.active = 0;
    st.stats.shieldBlocks++;
    emit("shield_block", 0, info);
    emit("ability_off", 0, { ability: "shield" });
    return;
  }

  st.hazards[h.id] = 1;
  st.zoneClean = false;
  if (st.hitCooldown > 0) return;
  st.hitCooldown = R.hits.cooldownS;
  if (turbo) st.stats.turboHits++;
  const braced = st.pinged.includes(h.id);
  const hurt = braced ? R.hits.bracedFactor : 1;
  const kick = Math.sign(st.x - h.x) || 1;
  if (h.major) {
    st.stats.majorHits++;
    st.stability -= R.hits.majorStability * hurt;
    st.speed *= R.auto.majorHitSpeedFactor;
    st.lateralVelocity = kick * 5;
    st.leanVelocity -= kick * 1.4;
    emit("major_hit", R.score.majorHit, { ...info, braced });
  } else {
    st.stats.minorHits++;
    st.streak = 0;
    st.stability -= R.hits.minorStability * hurt;
    st.speed *= R.auto.minorHitSpeedFactor;
    st.leanVelocity += kick * 0.9;
    emit("minor_hit", R.score.minorHit, { ...info, braced });
  }
}

/** Whether an event moves the crew's mission on. Obstacles that were passed are counted where they are passed. */
function counts(goal: Objective, e: SimEvent): boolean {
  switch (goal.kind) {
    case "drops":
      return e.type === "drop";
    case "specials":
      return e.type === "drop" && e.special === true;
    case "bounces":
      return e.type === "perfect_bounce";
    case "close_calls":
      return e.type === "avoid_major";
    case "stops":
      return e.type === "pit_stop";
    case "steady":
      return e.type === "zone_clear";
    case "dodges":
      return false;
  }
}

export const objectiveProgress = (_course: Course, st: Pick<SimState, "goal">): number => st.goal;

/** Stalls, special stretches and the landmark. */
function roadsideStep(course: Course, st: SimState, tilt: number, emit: Emit): void {
  const stop = course.stops[st.stopIndex];
  if (stop && st.s >= stop.s) {
    st.stopIndex++;
    if (st.branch === 0 && st.x * stop.side >= R.roadside.stopOffset) {
      st.stats.stops++;
      st.stability = Math.min(R.jelly.max, st.stability + R.roadside.stopStability);
      emit("pit_stop", R.score.pitStop, { side: stop.side < 0 ? "left" : "right" });
    }
  }
  const zone = course.zones[st.zoneIndex];
  if (zone && st.s >= zone.from) {
    if (st.s - st.speed * DT < zone.from) st.zoneClean = true;
    if (tilt > R.roadside.steadyLean) st.zoneClean = false;
    if (st.s >= zone.to) {
      st.zoneIndex++;
      if (st.zoneClean) {
        st.stats.zones++;
        emit("zone_clear", R.score.zone, { zone: zone.kind });
      }
      st.zoneClean = false;
    }
  }
  if (!st.landmarkSeen && st.s >= course.landmark) {
    st.landmarkSeen = true;
    emit("landmark");
  }
}

export function toResult(course: Course, st: SimState): RunResult {
  if (!st.finished) throw new Error("The run has not finished yet");
  return {
    seed: course.seed,
    mapId: course.placeId,
    rulesVersion: R.version,
    score: st.score,
    durationMs: Math.round(st.elapsed * 1000),
    reason: st.finished,
    intact: st.finished === "destination" && st.stability >= R.jelly.intactAt,
    stability: Math.round(st.stability),
    objective: course.objective,
    objectiveDone: st.objectiveDone,
    stats: { ...st.stats },
  };
}
