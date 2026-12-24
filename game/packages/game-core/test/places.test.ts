import { describe, expect, it } from "vitest";
import { CLASSIC_ID, PLACES, RULES, STATES, createCourse, createSim, crossOffset, neutralControls, placeById, placeName, replayRun, stepSim, toResult, type Course, type SimEvent } from "../src";
import { emptyCourse } from "./helpers";

const drive = (course: Course, x = 0) => {
  const st = createSim(course);
  const events: SimEvent[] = [];
  for (let i = 0; !st.finished && i < 5000; i++) {
    st.x = x;
    events.push(...stepSim(course, st, neutralControls()));
  }
  return { st, events };
};

describe("places", () => {
  it("covers every state and union territory with at least one city", () => {
    expect(STATES.filter((s) => s.kind === "state")).toHaveLength(28);
    expect(STATES.filter((s) => s.kind === "ut")).toHaveLength(8);
    for (const s of STATES) expect(s.cities.length, s.name).toBeGreaterThan(0);
  });

  it("gives every city its own id, spot on the map and mission", () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    const names = PLACES.flatMap((p) => p.missions.map((m) => m.name));
    expect(new Set(names).size).toBe(names.length);
    for (const p of PLACES.slice(1)) {
      expect(p.lat, p.id).toBeGreaterThan(6);
      expect(p.lat, p.id).toBeLessThan(37);
      expect(p.lon, p.id).toBeGreaterThan(68);
      expect(p.lon, p.id).toBeLessThan(98);
      expect(p.id).toMatch(/^[a-z-]{3,40}$/);
    }
  });

  it("falls back to the classic road for an unknown place", () => {
    expect(placeById("atlantis").id).toBe(CLASSIC_ID);
    expect(placeName("jaipur")).toBe("Jaipur, Rajasthan");
    expect(placeName("chandigarh")).toBe("Chandigarh");
  });

  it("builds a road in every place that can be driven and a mission that can be done", () => {
    const lanes = [-RULES.road.laneOffset, 0, RULES.road.laneOffset];
    const metresPerLane = RULES.auto.endSpeed * RULES.abilities.turbo.speedFactor * (RULES.road.laneOffset / RULES.auto.maxLateral + 0.2);
    for (const p of PLACES) {
      for (let n = 0; n < 12; n++) {
        const c = createCourse(`p${n}`, p.id);
        expect(c.placeId).toBe(p.id);
        const at = `${p.id} p${n}`;
        const goal = c.objective;
        const offer =
          goal.kind === "drops" ? c.drops.length * 0.75
          : goal.kind === "specials" ? c.drops.filter((d) => d.special).length
          : goal.kind === "dodges" ? c.hazards.filter((h) => h.branch === 0 && h.skin === goal.skin).length
          : goal.kind === "stops" ? c.stops.length
          : goal.kind === "steady" ? c.zones.length
          : goal.kind === "bounces" ? c.hazards.filter((h) => h.kind === "breaker" && h.branch === 0).length
          : c.hazards.filter((h) => h.major).length * 0.61;
        expect(offer, `${at} ${goal.kind}`).toBeGreaterThanOrEqual(goal.target);
        for (const z of c.zones) expect(c.hazards.some((h) => h.major && h.s > z.from && h.s < z.to), at).toBe(false);
        for (const stop of c.stops) expect(c.hazards.some((h) => h.kind !== "traffic" && h.kind !== "breaker" && Math.abs(h.s - stop.s) < 12 && h.x * stop.side > 0), at).toBe(false);
        for (const branch of [-1, 1] as const) {
          const solid = c.hazards.filter((h) => (h.branch === 0 || h.branch === branch) && h.kind !== "breaker" && h.kind !== "water");
          let open = lanes.map(() => true);
          let last = 0;
          for (const s of [...new Set(solid.map((h) => h.s))]) {
            const steps = Math.floor((s - last) / metresPerLane);
            const blocked = lanes.map((x) => solid.some((h) => h.s === s && Math.abs(h.x - x) < h.halfWidth + RULES.auto.halfWidth));
            open = lanes.map((_, i) => !blocked[i] && open.some((o, j) => o && Math.abs(i - j) <= steps));
            expect(open.some(Boolean), `${at} at ${s}`).toBe(true);
            last = s;
          }
        }
      }
    }
  }, 30_000);

  it("shows crossing animals in their lane exactly when the auto arrives", () => {
    const h = { ...emptyCourse([{}]).hazards[0]!, s: 100, cross: 7 };
    expect(crossOffset(h, 40)).toBe(7);
    expect(crossOffset(h, 75)).toBeGreaterThan(0);
    expect(crossOffset(h, 91)).toBe(0);
  });

  it("serves the crew only in the lane next to the stall", () => {
    const course = { ...emptyCourse(), stops: [{ s: 40, side: 1 as const }] };
    const near = drive(course, 2.5);
    expect(near.events.filter((e) => e.type === "pit_stop")).toMatchObject([{ points: RULES.score.pitStop, side: "right" }]);
    expect(near.st.stats.stops).toBe(1);
    expect(drive(course, 0).st.stats.stops).toBe(0);
    expect(drive(course, -2.5).st.stats.stops).toBe(0);
  });

  it("pays for a bridge without a hit, and not for one with a hit", () => {
    const zones = [{ kind: "bridge" as const, from: 50, to: 100 }];
    expect(drive({ ...emptyCourse(), zones }).events.find((e) => e.type === "zone_clear")).toMatchObject({ zone: "bridge", points: RULES.score.zone });
    expect(drive({ ...emptyCourse([{ kind: "pothole", s: 75 }]), zones }).st.stats.zones).toBe(0);
  });

  it("counts a dodge only after the right obstacle was passed without a hit", () => {
    const objective = { kind: "dodges" as const, skin: "camel", target: 1, name: "Test" };
    const course = (x: number, skin: string) => ({ ...emptyCourse([{ s: 60, x, skin }]), objective });
    expect(drive(course(2.5, "camel")).st.goal).toBe(1);
    expect(drive(course(2.5, "rocks")).st.goal).toBe(0);
    expect(drive(course(0, "camel")).st.goal).toBe(0);
  });

  it("is less grippy on ice, and replays on the same road only", () => {
    expect(createCourse("a", "gulmarg").grip).toBeLessThan(createCourse("a").grip);
    const run = replayRun("a", [], "gulmarg");
    const course = createCourse("a", "gulmarg");
    expect(run.mapId).toBe("gulmarg");
    expect(toResult(course, drive(course, NaN).st).mapId).toBe("gulmarg");
  });
});
