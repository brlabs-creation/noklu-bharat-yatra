import type { Stop } from "@/content/campaign";

/** The road, worked out from the stops' real latitude and longitude. No outline of India is drawn anywhere: the road is the map. */

const WIDTH = 358;
const TOP = 6;
const PER_DEGREE = 31;
/** A degree of longitude is this much shorter than one of latitude halfway down the route. */
const SQUEEZE = 0.94;
/** Room on the left for the names of the western cities. */
const LEFT = 112;
/** Room under the last stop for its name. */
const FOOT = 34;
const STEPS = 24;

/**
 * Close neighbours are nudged up or down a few units so both names can be read and pressed. 31 units are one degree
 * of latitude, so the biggest nudge, at Kanyakumari, is about two thirds of a degree. Everything else sits where it really is.
 */
const nudge: Record<string, number> = { Jammu: -6, Amritsar: 6, Vadodara: 3, Mumbai: -4, Pune: 4, Kochi: 9, Thiruvananthapuram: 8, Kanyakumari: 20 };

type Point = { x: number; y: number };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function buildRoad(stops: readonly Stop[]) {
  const north = Math.max(...stops.map((s) => s.lat));
  const west = Math.min(...stops.map((s) => s.lon));
  const points = stops.map(({ city, lat, lon }) => ({
    x: LEFT + (lon - west) * SQUEEZE * PER_DEGREE,
    y: TOP + (north - lat) * PER_DEGREE + (nudge[city] ?? 0),
  }));
  const height = Math.round(Math.max(...points.map((p) => p.y)) + FOOT);

  // Each stretch is a curve that leaves a stop in the direction the road was already going.
  const bend = (i: number, axis: "x" | "y") => {
    const before = points[i - 1] ?? points[i];
    const after = points[i + 1] ?? points[i];
    return (after[axis] - before[axis]) / 8;
  };
  const stretches = points.slice(1).map((end, i) => {
    const start = points[i];
    const c1 = { x: start.x + bend(i, "x"), y: start.y + bend(i, "y") };
    const c2 = { x: end.x - bend(i + 1, "x"), y: end.y - bend(i + 1, "y") };
    const at = (t: number, axis: "x" | "y") =>
      (1 - t) ** 3 * start[axis] + 3 * (1 - t) ** 2 * t * c1[axis] + 3 * (1 - t) * t ** 2 * c2[axis] + t ** 3 * end[axis];
    const samples = Array.from({ length: STEPS + 1 }, (_, step) => ({ x: at(step / STEPS, "x"), y: at(step / STEPS, "y") }));
    const lengths = samples.slice(1).map((p, step) => Math.hypot(p.x - samples[step].x, p.y - samples[step].y));
    return { c1, c2, end, samples, lengths, length: lengths.reduce((a, b) => a + b, 0) };
  });
  const total = stretches.reduce((sum, s) => sum + s.length, 0);

  const n = (value: number) => value.toFixed(1);
  const path = `M${n(points[0].x)} ${n(points[0].y)}` + stretches.map(({ c1, c2, end }) =>
    `C${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(end.x)} ${n(end.y)}`).join("");

  /** `progress` counts stops: 3 is the fourth city, 3.5 is halfway to the fifth. `driven` is the share of the whole road, 0 to 1. */
  const locate = (progress: number): Point & { driven: number } => {
    const i = Math.min(Math.floor(progress), stretches.length - 1);
    const { samples, lengths, length } = stretches[i];
    const before = stretches.slice(0, i).reduce((sum, s) => sum + s.length, 0);
    const into = (progress - i) * length;
    let left = into;
    let step = 0;
    while (step < STEPS - 1 && left > lengths[step]) left -= lengths[step++];
    const t = Math.min(left / lengths[step], 1);
    return {
      x: mix(samples[step].x, samples[step + 1].x, t),
      y: mix(samples[step].y, samples[step + 1].y, t),
      driven: (before + into) / total,
    };
  };

  return { width: WIDTH, height, points, path, locate };
}
