import type { Stop } from "@/content/campaign";

const STEPS = 24;

/** Latitude and longitude to a place on the outline in india.ts. */
const place = ({ lat, lon }: Stop) => ({ x: lon * 33.333 - 2239.64, y: 1363.23 - lat * 35.998 });

type Point = { x: number; y: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The road through the stops, in the measure of the map. */
export function buildRoad(stops: readonly Stop[]) {
  const points = stops.map(place);

  // Each stretch bows out a little, to one side and then the other, like a road and not like a ruler.
  const stretches = points.slice(1).map((end, i) => {
    const start = points[i];
    const side = i % 2 ? 0.17 : -0.17;
    const bend = { x: (start.x + end.x) / 2 - (end.y - start.y) * side, y: (start.y + end.y) / 2 + (end.x - start.x) * side };
    const at = (t: number, axis: "x" | "y") => (1 - t) ** 2 * start[axis] + 2 * (1 - t) * t * bend[axis] + t ** 2 * end[axis];
    const samples = Array.from({ length: STEPS + 1 }, (_, step) => ({ x: at(step / STEPS, "x"), y: at(step / STEPS, "y") }));
    const length = samples.slice(1).reduce((sum, p, step) => sum + Math.hypot(p.x - samples[step].x, p.y - samples[step].y), 0);
    return { bend, end, samples, length };
  });
  const total = stretches.reduce((sum, s) => sum + s.length, 0);

  const n = (value: number) => value.toFixed(1);
  const path = `M${n(points[0].x)} ${n(points[0].y)}` + stretches.map(({ bend, end }) => `Q${n(bend.x)} ${n(bend.y)} ${n(end.x)} ${n(end.y)}`).join("");

  /** `progress` counts stops: 3 is the fourth city, 3.5 is halfway to the fifth. `driven` is the share of the whole road, 0 to 1. */
  const locate = (progress: number): Point & { driven: number } => {
    const i = Math.min(Math.max(Math.floor(progress), 0), stretches.length - 1);
    const { samples, length } = stretches[i];
    const into = Math.min(Math.max(progress - i, 0), 1) * STEPS;
    const step = Math.min(Math.floor(into), STEPS - 1);
    const before = stretches.slice(0, i).reduce((sum, s) => sum + s.length, 0);
    return {
      x: mix(samples[step].x, samples[step + 1].x, into - step),
      y: mix(samples[step].y, samples[step + 1].y, into - step),
      driven: (before + (into / STEPS) * length) / total,
    };
  };

  /** The place on the road nearest to a point on the map, as progress. For dragging the auto. */
  const nearest = (to: Point) => {
    let best = { distance: Infinity, progress: 0 };
    stretches.forEach(({ samples }, i) => samples.forEach((p, step) => {
      const distance = Math.hypot(p.x - to.x, p.y - to.y);
      if (distance < best.distance) best = { distance, progress: i + step / STEPS };
    }));
    return best.progress;
  };

  return { points, path, locate, nearest };
}
