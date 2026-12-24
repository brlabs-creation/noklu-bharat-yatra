import { createCourse } from "./course";
import { applyRoleInput, neutralControls } from "./inputs";
import { createSim, stepSim, toResult } from "./sim";
import type { Role, RoleInputs, RunResult } from "./types";

/** An input the server used. `tick` is the simulation tick it was applied after. */
export type LoggedInput = { tick: number; role: Role; input: RoleInputs[Role] };

/** Plays a match again from its road and its input log. An honest record gives the same result. */
export function replayRun(seed: string, log: readonly LoggedInput[], mapId?: string): RunResult {
  const course = createCourse(seed, mapId);
  const st = createSim(course);
  const controls = neutralControls();
  let next = 0;
  while (!st.finished) {
    for (; next < log.length && log[next]!.tick <= st.tick; next++) applyRoleInput(controls, log[next]!.role, log[next]!.input);
    stepSim(course, st, controls);
  }
  return toResult(course, st);
}
