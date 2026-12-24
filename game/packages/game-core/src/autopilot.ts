import type { Course } from "./course";
import { openFork, sharesRoad } from "./sim";
import { RULES } from "./rules";
import type { Branch, Lane, Role, RoleInputs, SimState } from "./types";

const LANES = [-RULES.road.laneOffset, 0, RULES.road.laneOffset];
const COST = { barrier: 12, traffic: 12, pothole: 5, water: 2, breaker: 0 } as const;

/** The best lane to mark right now: clear of the next obstacle, and the one with more jelly drops when two are clear. Null when nothing is coming. */
export function laneToMark(course: Course, st: Pick<SimState, "s" | "branch" | "drops">): Lane | null {
  const { markFrom, markMetres } = RULES.navigator;
  const next = course.hazards.find((h) => h.kind !== "water" && h.s > st.s + markFrom && h.s < st.s + markMetres && sharesRoad(st.branch, h.branch));
  if (!next || next.kind === "breaker") return null;
  const near = <T extends { s: number; branch: Branch }>(items: T[], reach: number) => items.filter((i) => Math.abs(i.s - next.s) < reach && sharesRoad(st.branch, i.branch));
  const row = near(course.hazards, 2);
  const drops = near(course.drops, 12).filter((d) => !st.drops[d.id]);
  const score = (lane: Lane) => {
    const x = lane * RULES.road.laneOffset;
    const trouble = row.reduce((sum, h) => sum + (Math.abs(h.x - x) < h.halfWidth + RULES.auto.halfWidth ? COST[h.kind] : 0), 0);
    return trouble - drops.filter((d) => Math.abs(d.x - x) < 1).length * 0.2;
  };
  return ([0, -1, 1] as const).reduce((best, lane) => (score(lane) < score(best) ? lane : best));
}

/**
 * Drives any seat nobody is sitting in. It only reads the state a player can see and only sends
 * normal role inputs, so it goes through the same ownership checks as a person.
 */
export class Autopilot {
  private lane = 0;
  private lastPing = -10;
  private lastMark = -10;
  private lastAbility = -10;

  think<R extends Role>(role: R, course: Course, st: SimState): RoleInputs[R] | null {
    const brains: { [K in Role]: () => RoleInputs[K] | null } = {
      driver: () => this.drive(course, st),
      navigator: () => this.navigate(course, st),
      jelly_master: () => this.balance(course, st),
      chaos_manager: () => this.chaos(course, st),
    };
    return brains[role]() as RoleInputs[R] | null;
  }

  private ahead(course: Course, st: SimState, range: number) {
    return course.hazards.filter(
      (h) => h.s > st.s - 3 && h.s < st.s + range && st.hazards[h.id] === 0 && sharesRoad(st.branch, h.branch),
    );
  }

  private drive(course: Course, st: SimState): RoleInputs["driver"] {
    const hazards = this.ahead(course, st, 48);
    const drops = course.drops.filter((d) => d.s > st.s && d.s < st.s + 30 && !st.drops[d.id] && !d.high && sharesRoad(st.branch, d.branch));
    let best = this.lane;
    let bestCost = Infinity;
    for (const lane of LANES) {
      let cost = Math.abs(lane - st.x) * 0.35 + (lane === this.lane ? 0 : 0.6);
      // It trusts a person's mark, but not against what it sees itself.
      if (st.mark !== null && lane !== st.mark * RULES.road.laneOffset) cost += 2;
      for (const h of hazards) {
        if (Math.abs(h.x - lane) < h.halfWidth + RULES.auto.halfWidth + 0.15) cost += (COST[h.kind] * 20) / (12 + h.s - st.s);
      }
      for (const d of drops) if (Math.abs(d.x - lane) < 1) cost -= 0.45;
      if (cost < bestCost) {
        bestCost = cost;
        best = lane;
      }
    }
    this.lane = best;
    const error = best - st.x - st.lateralVelocity * 0.08;
    return { steer: Math.max(-1, Math.min(1, error * 0.75)), brake: false };
  }

  private navigate(course: Course, st: SimState): RoleInputs["navigator"] | null {
    const fork = openFork(course, st);
    if (fork && !st.routeChoice && st.s > fork.start - 70) {
      const safe = fork.risky === "left" ? "right" : "left";
      return { routeChoice: st.stability > 65 ? fork.risky : safe };
    }
    if (st.elapsed - this.lastPing > 5 && this.ahead(course, st, 60).some((h) => h.major && !st.pinged.includes(h.id))) {
      this.lastPing = st.elapsed;
      return { ping: true };
    }
    if (st.mark === null && st.elapsed - this.lastMark > 4) {
      const mark = laneToMark(course, st);
      if (mark !== null) {
        this.lastMark = st.elapsed;
        return { mark };
      }
    }
    return null;
  }

  private balance(course: Course, st: SimState): RoleInputs["jelly_master"] {
    const lean = st.lean + st.leanVelocity * 0.35;
    const reach = st.speed * 0.3 + 1.8;
    const bump = this.ahead(course, st, reach).some(
      // It misses every fifth bump on purpose, so a real Jelly Master is always worth having.
      (h) => h.id % 5 !== 0 && !h.major && h.kind !== "water" && Math.abs(h.x - st.x) < h.halfWidth + RULES.auto.halfWidth,
    );
    return { balance: Math.abs(lean) > 0.1 ? -Math.sign(lean) : 0, bounce: bump && st.bounceCooldown === 0 };
  }

  private chaos(course: Course, st: SimState): RoleInputs["chaos_manager"] | null {
    if (st.elapsed - this.lastAbility < 5 || st.elapsed < 4) return null;
    const ready = (id: "shield" | "turbo" | "magnet") => st.abilities[id].charges > 0 && st.abilities[id].cooldown === 0;
    const near = this.ahead(course, st, 32);
    const drops = course.drops.filter((d) => d.s > st.s && d.s < st.s + 55 && !st.drops[d.id] && sharesRoad(st.branch, d.branch)).length;
    let abilityId: "shield" | "turbo" | "magnet" | null = null;
    if (ready("shield") && st.stability < 75 && near.some((h) => h.major)) abilityId = "shield";
    else if (ready("magnet") && drops >= 6) abilityId = "magnet";
    else if (ready("turbo") && st.stability > 70 && near.length === 0) abilityId = "turbo";
    if (!abilityId) return null;
    this.lastAbility = st.elapsed;
    return { abilityId, activate: true };
  }
}
