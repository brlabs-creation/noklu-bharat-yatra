import { route } from "@/content/campaign";
import { roadId } from "@/content/game";
import { project } from "./geo";

/**
 * The yatra from Jammu to Kanyakumari, the same list as on the website, so both always agree. It stays marked as a plan
 * for as long as the website marks it so, and never says where the real auto is: the website does that.
 */
export const PLANNED = route.sample;
/** `place` is empty for a city the game has no road for. */
export const JOURNEY = route.stops.map(({ city, date, happening, lat, lon }) => ({ city, date, happening, place: roadId(city), at: project(lat, lon) }));

/** The spot on the road after so many stops. 1.5 is halfway between the second and the third. */
export function alongJourney(progress: number): [number, number] {
  const i = Math.min(JOURNEY.length - 2, Math.max(0, Math.floor(progress)));
  const [from, to] = [JOURNEY[i]!.at, JOURNEY[i + 1]!.at];
  const t = progress - i;
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}
