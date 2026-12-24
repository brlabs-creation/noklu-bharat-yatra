import { describe, expect, it } from "vitest";
import { DT, RULES, crewAwards, createCourse, createSim, neutralControls, stepSim, toResult, type Controls, type Course, type SimEvent, type SimState } from "../src";
import { emptyCourse, playRun } from "./helpers";

const S = RULES.score;

function run(course: Course, until: (st: SimState) => boolean, act: (c: Controls, st: SimState) => void = () => {}, setup: (st: SimState) => void = () => {}) {
  const st = createSim(course);
  setup(st);
  const c = neutralControls();
  const events: SimEvent[] = [];
  for (let i = 0; i < 4000 && !until(st) && !st.finished; i++) {
    act(c, st);
    events.push(...stepSim(course, st, c));
  }
  return { st, events, types: events.map((e) => e.type) };
}
const past = (s: number) => (st: SimState) => st.s > s;

describe("scoring", () => {
  it("awards +10 for each second survived", () => {
    const { st } = run(emptyCourse(), (s) => s.tick >= 5 / DT);
    expect(st.score).toBe(5 * S.survivePerSecond);
  });

  it("counts one collision once: -150 major, -50 minor", () => {
    const major = run(emptyCourse([{}]), past(75), undefined, (st) => (st.score = 1000));
    expect(major.events.filter((e) => e.type === "major_hit")).toHaveLength(1);
    expect(major.st.score).toBe(1000 + S.majorHit + major.st.surviveSeconds * 10);
    expect(major.st.stability).toBeLessThan(80);
    const minor = run(emptyCourse([{ kind: "pothole", major: false, halfWidth: 0.85, halfLength: 0.7 }]), past(75), undefined, (st) => (st.score = 1000));
    expect(minor.st.score).toBe(1000 + S.minorHit + minor.st.surviveSeconds * 10);
  });

  it("hurts less when the Navigator called the hazard out", () => {
    const hit = (ping: boolean) => run(emptyCourse([{}]), past(75), (c, st) => (c.ping = ping && st.s > 10));
    const [cold, braced] = [hit(false), hit(true)];
    expect(cold.events.find((e) => e.type === "major_hit")?.braced).toBe(false);
    expect(braced.events.find((e) => e.type === "major_hit")).toMatchObject({ braced: true, points: S.majorHit });
    expect(braced.st.stats.lowestStability - cold.st.stats.lowestStability).toBeGreaterThan(RULES.hits.majorStability * (1 - RULES.hits.bracedFactor) * 0.9);
  });

  it("pays for a perfect bounce", () => {
    const course = emptyCourse([{ kind: "breaker", major: false, halfWidth: 4.6, halfLength: 0.5 }]);
    const { events } = run(course, past(70), (c, st) => (c.bounce = st.s > 55));
    expect(events.filter((e) => e.type === "perfect_bounce").map((e) => e.points)).toEqual([S.perfectBounce[0]]);
  });

  /** Breakers 40 m apart, and a Jelly Master who bounces over each of them except those in `miss`. */
  const breakers = [60, 100, 140, 180, 220].map((s) => ({ s, kind: "breaker" as const, major: false, halfWidth: 4.6, halfLength: 0.5 }));
  const bounceAll = (miss: number[] = []) => (c: Controls, st: SimState) => (c.bounce = breakers.some(({ s }) => !miss.includes(s) && s - st.s < 5 && s - st.s > 0) && st.bounceCooldown === 0);

  it("pays more for perfect bounces in a row, up to a limit", () => {
    const { events } = run(emptyCourse(breakers), past(230), bounceAll());
    expect(events.filter((e) => e.type === "perfect_bounce").map((e) => [e.streak, e.points])).toEqual([[1, 25], [2, 50], [3, 75], [4, 75], [5, 75]]);
  });

  it("starts the row again after a bump, or after pressing too early", () => {
    const missed = run(emptyCourse(breakers), past(230), bounceAll([140]));
    expect(missed.events.filter((e) => e.type === "perfect_bounce").map((e) => e.streak)).toEqual([1, 2, 1, 2]);
    const hasty = run(emptyCourse(breakers), past(190), (c, st) => {
      bounceAll()(c, st);
      if (st.s > 104 && st.s < 105) c.bounce = true;
    });
    expect(hasty.types).toContain("bounce_early");
    expect(hasty.events.filter((e) => e.type === "perfect_bounce").map((e) => e.streak)).toEqual([1, 2, 1, 2]);
  });

  it("charges a little jelly for hammering bounce, but forgives a double-tap", () => {
    const press = (ticks: number[]) => run(emptyCourse(), past(40), (c, st) => (c.bounce = ticks.includes(st.tick)));
    const twice = press([60, 64]);
    expect(twice.types).toEqual(["bounce"]);
    const hammered = press([60, 66, 72, 78, 84]);
    expect(hammered.types.filter((t) => t === "bounce_early")).toHaveLength(3);
    expect(hammered.st.stats.lowestStability).toBeLessThan(twice.st.stats.lowestStability - RULES.jelly.earlyBounce);
  });

  it("collects each drop once, and floating drops only while bouncing", () => {
    const course = { ...emptyCourse(), drops: [{ id: 0, s: 40, x: 0, branch: 0 as const, high: false }, { id: 1, s: 60, x: 0, branch: 0 as const, high: true }] };
    const flat = run(course, past(70));
    expect(flat.events.filter((e) => e.type === "drop").map((e) => e.points)).toEqual([S.drop]);
    const bouncing = run(course, past(70), (c, st) => (c.bounce = st.s > 57 && st.s < 60));
    expect(bouncing.st.stats.drops).toBe(2);
  });

  it("rewards a narrow miss, and a pinged hazard avoided from any distance", () => {
    const barrier = emptyCourse([{ x: 0 }]);
    const at = (x: number, ping = false) => run(barrier, past(70), (c, st) => ((c.ping = ping && st.s > 10), (st.x = x))).types;
    expect(at(2.4)).toContain("avoid_major");
    expect(at(4)).not.toContain("avoid_major");
    expect(at(4, true)).toContain("avoid_major");
  });

  it("pays +500 only for arriving with the jelly intact", () => {
    const good = run(emptyCourse(), () => false);
    expect(good.st.finished).toBe("destination");
    expect(good.events.at(-1)).toMatchObject({ type: "finish", points: S.finishIntact });
    const shaky = run(emptyCourse(), () => false, (_, st) => (st.stability = Math.min(st.stability, 20)));
    expect(shaky.events.at(-1)).toMatchObject({ type: "finish", points: 0 });
  });

  it("ends once on ejection with a single -250", () => {
    const { st, events } = run(emptyCourse([{}]), () => false, undefined, (s) => ((s.stability = 5), (s.score = 1000)));
    expect(st.finished).toBe("jelly_ejected");
    expect(events.filter((e) => e.type === "finish").map((e) => e.points)).toEqual([S.ejection]);
    const score = st.score;
    expect(stepSim(emptyCourse(), st, neutralControls())).toEqual([]);
    expect(st.score).toBe(score);
  });

  it("completes the crew objective once", () => {
    const course = { ...emptyCourse(), objective: { kind: "drops" as const, target: 2, name: "Test" }, drops: [30, 34, 38].map((s, id) => ({ id, s, x: 0, branch: 0 as const, high: false })) };
    const { events } = run(course, past(60));
    expect(events.filter((e) => e.type === "objective").map((e) => e.points)).toEqual([S.objective]);
  });
});

describe("driver and jelly", () => {
  it("steers right for positive input and stays on the road", () => {
    const { st } = run(emptyCourse(), past(80), (c) => (c.steer = 1));
    expect(st.x).toBe(RULES.road.edgeLimit);
  });

  it("saves the jelly at a speed breaker by braking or bouncing", () => {
    const course = emptyCourse([{ kind: "breaker", major: false, halfWidth: 4.6, halfLength: 0.5 }]);
    expect(run(course, past(70)).types).toContain("minor_hit");
    expect(run(course, past(70), (c, st) => (c.brake = st.s > 40)).types).toContain("smooth_breaker");
    expect(run(course, past(70), (c, st) => (c.bounce = st.s > 55)).types).toContain("perfect_bounce");
  });

  it("leans away from a turn, topples if ignored and recovers with balance", () => {
    const swerve = (c: Controls, st: SimState) => (c.steer = st.s > 30 && st.s < 36 ? 1 : 0);
    const early = run(emptyCourse(), past(36), swerve);
    expect(early.st.lean).toBeLessThan(0);
    const ignored = run(emptyCourse(), past(150), swerve);
    const saved = run(emptyCourse(), past(150), (c, st) => (swerve(c, st), (c.balance = Math.abs(st.lean) > 0.05 ? -Math.sign(st.lean) : 0)));
    expect(ignored.st.stability).toBeLessThan(saved.st.stability);
    expect(Math.abs(saved.st.lean)).toBeLessThan(0.3);
  });
});

describe("chaos manager", () => {
  const once = (id: "shield" | "turbo" | "magnet") => (c: Controls, st: SimState) => {
    if (st.tick === 60) Object.assign(c, { select: id, activate: true });
  };

  it("shield absorbs exactly one hit", () => {
    const { st, types } = run(emptyCourse([{}, { s: 90 }]), past(110), once("shield"));
    expect(types.filter((t) => t === "shield_block")).toHaveLength(1);
    expect(st.stats.majorHits).toBe(1);
  });

  it("turbo goes faster, then wears off", () => {
    const { st, types } = run(emptyCourse(), past(200), once("turbo"));
    expect(st.stats.topSpeed).toBeGreaterThan(20);
    expect(types).toContain("ability_off");
  });

  it("magnet pulls drops from other lanes, including floating ones", () => {
    const course = { ...emptyCourse(), drops: [{ id: 0, s: 40, x: 2.9, branch: 0 as const, high: true }] };
    expect(run(course, past(50)).st.stats.drops).toBe(0);
    expect(run(course, past(50), once("magnet")).st.stats.drops).toBe(1);
  });

  it("refuses to fire during cooldown or without charges", () => {
    const { st, types } = run(emptyCourse(), (s) => s.elapsed > 60, (c) => ((c.select = "turbo"), (c.activate = true)));
    expect(types.filter((t) => t === "ability_on")).toHaveLength(RULES.abilities.turbo.charges);
    expect(st.abilities.turbo.charges).toBe(0);
    expect(types).toContain("ability_denied");
  });
});

describe("jelly drops recharge powers", () => {
  const drops = (n: number) => ({ ...emptyCourse(), drops: Array.from({ length: n }, (_, id) => ({ id, s: 90 + id, x: 0, branch: 0 as const, high: false })) });
  const fire = (c: Controls, st: SimState) => {
    if (st.tick === 30) Object.assign(c, { select: "turbo", activate: true });
    if (st.tick === 60) Object.assign(c, { select: "magnet", activate: true });
  };

  it("gives back the power used longest ago, then the next", () => {
    const { st, events } = run(drops(50), past(145), fire);
    expect(events.filter((e) => e.type === "recharge").map((e) => e.ability)).toEqual(["turbo", "magnet"]);
    expect(st.abilities.turbo.charges).toBe(RULES.abilities.turbo.charges);
  });

  it("needs all the drops, and never goes above a full set", () => {
    expect(run(drops(24), past(130), fire).types).not.toContain("recharge");
    const { st, types } = run(drops(30), past(130));
    expect(types).not.toContain("recharge");
    expect(st.abilities.shield.charges).toBe(RULES.abilities.shield.charges);
  });
});

describe("navigator", () => {
  const source = createCourse("forks");
  const course = { ...source, hazards: [], drops: [], curvature: new Float32Array(source.curvature.length) };
  const fork = course.forks[0]!;
  const riskyBranch = fork.risky === "left" ? -1 : 1;

  it("falls back to the safe road when nobody decides", () => {
    const { st, events } = run(course, past(fork.start + 5));
    expect(st.branch).toBe(-riskyBranch);
    expect(events.find((e) => e.type === "fork_entered")).toMatchObject({ risky: false, fallback: true });
  });

  it("pays +150 only after the risky road is completed", () => {
    const choose = (c: Controls) => (c.routeChoice = fork.risky);
    expect(run(course, past(fork.end - 5), choose).types).not.toContain("risky_complete");
    const done = run(course, past(fork.end + 5), choose);
    expect(done.st.branch).toBe(0);
    expect(done.events.find((e) => e.type === "risky_complete")?.points).toBe(S.riskyShortcut);
  });

  it("pays for a safe road only when somebody chose it", () => {
    const safe = fork.risky === "left" ? "right" : "left";
    const chosen = run(course, past(fork.end + 5), (c) => (c.routeChoice = safe));
    expect(chosen.events.find((e) => e.type === "safe_complete")?.points).toBe(S.safeRoad);
    expect(run(course, past(fork.end + 5)).types).not.toContain("safe_complete");
  });

  it("marks one lane for everybody, until the auto has passed it", () => {
    const mark = (lane: -1 | 0 | 1, at: number) => (c: Controls, st: SimState) => (c.mark = st.tick === at ? lane : null);
    const marked = run(emptyCourse([{ s: 80, x: 0 }]), past(60), mark(1, 90));
    expect(marked.events.filter((e) => e.type === "mark").map((e) => e.lane)).toEqual([1]);
    expect(marked.st.mark).toBe(1);
    expect(marked.st.score).toBe(marked.st.surviveSeconds * S.survivePerSecond);
    expect(marked.st.markUntil).toBe(80);
    expect(run(emptyCourse([{ s: 80, x: 0 }]), past(81), mark(1, 90)).st.mark).toBeNull();
    expect(run(emptyCourse(), past(60 + RULES.navigator.markMetres), mark(1, 90)).st.mark).toBeNull();
    // Flicking between lanes would only confuse the Driver.
    const flicking = run(emptyCourse(), past(60), (c, st) => (c.mark = st.tick % 2 ? 1 : -1));
    expect(flicking.types.filter((t) => t === "mark").length).toBeLessThanOrEqual(flicking.st.elapsed / RULES.navigator.markCooldownS + 1);
  });

  it("ignores a choice made after the deadline", () => {
    const { st } = run(course, past(fork.start + 40), (c, s) => (c.routeChoice = s.s > fork.start + 1 ? fork.risky : null));
    expect(st.branch).toBe(-riskyBranch);
  });
});

describe("whole runs", () => {
  const seeds = Array.from({ length: 60 }, (_, i) => `run-${i}`);

  it("replays to exactly the same result", () => {
    const a = playRun("replay");
    const b = playRun("replay");
    expect(b.st).toEqual(a.st);
    expect(b.events).toEqual(a.events);
  });

  it("ends in 60 to 90 seconds when the crew arrives, and most autopilot crews do", () => {
    const runs = seeds.map((s) => playRun(s).st);
    const arrived = runs.filter((r) => r.finished === "destination");
    expect(arrived.length).toBeGreaterThan(seeds.length * 0.8);
    for (const r of arrived) {
      expect(r.elapsed).toBeGreaterThanOrEqual(60);
      expect(r.elapsed).toBeLessThanOrEqual(90);
    }
  });

  it("tolerates one idle seat for a while", () => {
    for (const seed of seeds.slice(0, 20)) expect(playRun(seed, ["jelly_master"]).st.elapsed).toBeGreaterThan(15);
  });

  it("can be lost: a crew that does nothing does not arrive intact", () => {
    for (const seed of seeds.slice(0, 20)) {
      const { st } = playRun(seed, ["driver", "navigator", "jelly_master", "chaos_manager"]);
      expect(st.finished === "destination" && st.stability >= RULES.jelly.intactAt).toBe(false);
    }
  });

  it("gives every role an award", () => {
    const { course, st } = playRun("awards");
    expect(crewAwards(toResult(course, st)).map((a) => a.role)).toEqual(["driver", "navigator", "jelly_master", "chaos_manager"]);
  });
});
