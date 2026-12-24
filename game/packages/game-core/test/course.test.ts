import { describe, expect, it } from "vitest";
import { RULES, createCourse, forkSpread, hazardPosition } from "../src";

const seeds = Array.from({ length: 200 }, (_, i) => `seed-${i}`);

describe("course generation", () => {
  it("is identical for the same seed and different for another", () => {
    expect(createCourse("a")).toEqual(createCourse("a"));
    expect(createCourse("a").hazards).not.toEqual(createCourse("b").hazards);
  });

  it("always leaves a reachable lane past every solid hazard", () => {
    const lanes = [-RULES.road.laneOffset, 0, RULES.road.laneOffset];
    const speed = RULES.auto.endSpeed * RULES.abilities.turbo.speedFactor;
    const metresPerLane = speed * (RULES.road.laneOffset / RULES.auto.maxLateral + 0.2);
    for (const seed of seeds) {
      const course = createCourse(seed);
      for (const branch of [-1, 1] as const) {
        const solid = course.hazards.filter((h) => (h.branch === 0 || h.branch === branch) && h.kind !== "breaker" && h.kind !== "water");
        let open = lanes.map(() => true);
        let last = 0;
        for (const s of [...new Set(solid.map((h) => h.s))]) {
          const steps = Math.floor((s - last) / metresPerLane);
          const blocked = lanes.map((x) => solid.some((h) => h.s === s && Math.abs(h.x - x) < h.halfWidth + RULES.auto.halfWidth));
          open = lanes.map((_, i) => !blocked[i] && open.some((o, j) => o && Math.abs(i - j) <= steps));
          expect(open.some(Boolean), `${seed} at ${s}`).toBe(true);
          last = s;
        }
      }
    }
  });

  it("contains all five hazard kinds, two forks and floating drops", () => {
    const kinds = new Set(seeds.slice(0, 20).flatMap((s) => createCourse(s).hazards.map((h) => h.kind)));
    expect([...kinds].sort()).toEqual(["barrier", "breaker", "pothole", "traffic", "water"]);
    for (const seed of seeds) {
      const c = createCourse(seed);
      expect(c.forks).toHaveLength(2);
      expect(c.drops.length).toBeGreaterThan(50);
    }
  });

  it("gives a clear road at the start and before each split", () => {
    for (const seed of seeds) {
      const c = createCourse(seed);
      expect(c.hazards[0]!.s).toBeGreaterThan(80);
      for (const f of c.forks) {
        expect(c.hazards.some((h) => h.s > f.start - 25 && h.s < f.start + 45)).toBe(false);
        expect(forkSpread(f, f.start)).toBe(0);
        expect(forkSpread(f, (f.start + f.end) / 2)).toBeGreaterThan(RULES.road.halfWidth);
      }
    }
  });

  it("starts gently: wider gaps and fewer solid hazards in the first quarter", () => {
    const quarter = RULES.courseLength / 4;
    const rows = { first: [] as number[], later: [] as number[] };
    let [early, late] = [0, 0];
    for (const seed of seeds) {
      const main = createCourse(seed).hazards.filter((h) => h.branch === 0);
      const places = [...new Set(main.filter((h) => h.kind !== "traffic").map((h) => h.s))];
      for (const [i, s] of places.entries()) {
        const gap = s - (places[i - 1] ?? s);
        if (gap > 0 && gap < 60) (s < quarter ? rows.first : rows.later).push(gap);
      }
      early += main.filter((h) => h.major && h.s < quarter).length;
      late += main.filter((h) => h.major && h.s >= quarter).length / 3;
    }
    const mean = (v: number[]) => v.reduce((a, b) => a + b) / v.length;
    expect(mean(rows.first)).toBeGreaterThan(mean(rows.later) * 1.25);
    expect(early).toBeLessThan(late * 0.4);
  });

  it("puts traffic on every road", () => {
    const counts = seeds.map((seed) => createCourse(seed).hazards.filter((h) => h.kind === "traffic").length);
    expect(Math.min(...counts)).toBeGreaterThan(0);
    expect(counts.reduce((a, b) => a + b) / counts.length).toBeGreaterThan(2);
  });

  it("never drives traffic through a barrier in its lane", () => {
    for (const seed of seeds) {
      const c = createCourse(seed);
      for (const t of c.hazards.filter((h) => h.kind === "traffic")) {
        for (let s = t.s - 120; s < t.s; s += 5) {
          const at = hazardPosition(t, s);
          const crash = c.hazards.find((h) => h.kind === "barrier" && h.x === t.x && h.s > s && Math.abs(h.s - at) < 1.5);
          expect(crash, `${seed} vehicle ${t.id}`).toBeUndefined();
        }
      }
    }
  });
});
