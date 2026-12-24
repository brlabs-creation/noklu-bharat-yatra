import { Autopilot, ROLES, SeatMap, createCourse, createSim, neutralControls, stepSim, type Course, type Hazard, type Role, type SimEvent } from "../src";

/** A course with only the hazards a test puts there. */
export function emptyCourse(hazards: Partial<Hazard>[] = []): Course {
  const base = createCourse("empty");
  return {
    ...base,
    forks: [],
    drops: [],
    zones: [],
    stops: [],
    objective: { kind: "drops", target: 9999, name: "Test" },
    curvature: new Float32Array(base.curvature.length),
    hazards: hazards.map((h, id) => ({ id, kind: "barrier", s: 60, x: 0, branch: 0, halfWidth: 1.2, halfLength: 0.35, major: true, closing: 1, ...h })),
  };
}

/** Plays a whole run. Seats in `idle` send nothing. */
export function playRun(seed: string, idle: Role[] = []) {
  const course = createCourse(seed);
  const st = createSim(course);
  const controls = neutralControls();
  const seats = new SeatMap(true);
  const bot = new Autopilot();
  const events: SimEvent[] = [];
  ROLES.forEach((r) => seats.claim(r, "bot"));
  for (let seq = 0; !st.finished && seq < 5000; seq++) {
    for (const role of ROLES) {
      if (idle.includes(role)) continue;
      const input = bot.think(role, course, st);
      if (input) seats.accept(controls, { playerId: "bot", role, seq, input });
    }
    events.push(...stepSim(course, st, controls));
  }
  return { course, st, events };
}
