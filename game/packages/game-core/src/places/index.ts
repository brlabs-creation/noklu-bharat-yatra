import { KITS } from "./kits";
import { SOUTH_EAST } from "./south_east";
import type { CityEntry, Mission, Place, RoadChange, RoadProfile, Scenery, SceneryChange, StateEntry } from "./types";
import { WEST_NORTH } from "./west_north";

export * from "./types";

/** The road from before there was a map. Good for a quick run, and part of no state. */
export const CLASSIC_ID = "highway-fields";

const mixRoad = (base: RoadProfile, ...changes: (RoadChange | undefined)[]): RoadProfile =>
  changes.reduce<RoadProfile>((r, c) => (c ? ({ ...r, ...c, mix: { ...r.mix, ...c.mix }, skins: { ...r.skins, ...c.skins } } as RoadProfile) : r), base);
const mixScenery = (base: Scenery, ...changes: (SceneryChange | undefined)[]): Scenery =>
  changes.reduce<Scenery>((r, c) => (c ? { ...r, ...c, ground: { ...r.ground, ...c.ground }, road: { ...r.road, ...c.road } } : r), base);

function build(state: StateEntry, city: CityEntry): Place {
  // A city with a kit of its own starts over from there. What the state changed about its own kit does not fit then.
  const own = city.kit !== undefined && city.kit !== state.kit;
  const kit = KITS[city.kit ?? state.kit];
  const signs = state.scenery && { ...(state.scenery.signs && { signs: state.scenery.signs }), ...(state.scenery.stopSign && { stopSign: state.scenery.stopSign }) };
  return {
    id: city.id,
    cityName: city.name,
    stateId: state.id,
    stateName: state.name,
    kind: state.kind,
    lat: city.lat,
    lon: city.lon,
    blurb: city.blurb ?? state.blurb,
    terrain: city.terrain ?? state.terrain,
    climate: city.climate ?? state.climate,
    features: city.features ?? state.features,
    obstacles: city.obstacles ?? state.obstacles,
    landmarkName: city.landmarkName,
    treat: city.treat ?? state.treat,
    difficulty: city.difficulty ?? state.difficulty,
    missions: Array.isArray(city.mission) ? (city.mission as readonly Mission[]) : [city.mission as Mission],
    road: mixRoad(kit.road, own ? undefined : state.road, city.road),
    scenery: mixScenery(kit.scenery, own ? signs : state.scenery, city.scenery),
  };
}

const CLASSIC: Place = {
  id: CLASSIC_ID,
  cityName: "The classic highway",
  stateId: "",
  stateName: "Anywhere in India",
  kind: "state",
  lat: 0,
  lon: 0,
  blurb: "Fields, dhabas and four friends. The road where it all began.",
  terrain: "Rolling farmland",
  climate: "Sunny",
  features: ["Village dhabas", "Painted lorries", "Mustard fields"],
  obstacles: ["Potholes", "Barriers", "Tractors"],
  landmarkName: "The railway crossing",
  treat: { name: "Mango", model: "mango" },
  difficulty: 1,
  missions: [
    { name: "Sweet Tooth", text: "Collect 70 jelly drops.", kind: "drops", target: 70 },
    { name: "Bounce Class", text: "Land 5 perfect bounces.", kind: "bounces", target: 5 },
    { name: "Too Close", text: "Pass 6 blockers closely.", kind: "close_calls", target: 6 },
  ],
  road: KITS.highway.road,
  scenery: KITS.highway.scenery,
};

const STATES_DATA = [...WEST_NORTH, ...SOUTH_EAST];

/** Every place a crew can drive to. The classic road comes first. */
export const PLACES: readonly Place[] = [CLASSIC, ...STATES_DATA.flatMap((state) => state.cities.map((city) => build(state, city)))];
const BY_ID = new Map(PLACES.map((p) => [p.id, p]));

export type StateInfo = Pick<StateEntry, "id" | "name" | "kind" | "blurb" | "terrain" | "climate" | "features" | "obstacles" | "treat" | "difficulty"> & { cities: readonly Place[] };
export const STATES: readonly StateInfo[] = STATES_DATA.map((s) => ({ id: s.id, name: s.name, kind: s.kind, blurb: s.blurb, terrain: s.terrain, climate: s.climate, features: s.features, obstacles: s.obstacles, treat: s.treat, difficulty: s.difficulty, cities: PLACES.filter((p) => p.stateId === s.id) }));

export const isPlace = (id: unknown): id is string => typeof id === "string" && BY_ID.has(id);
export const placeById = (id: string): Place => BY_ID.get(id) ?? CLASSIC;
/** "Jaipur, Rajasthan", or just the name where city and state are the same. */
export const placeName = (id: string): string => {
  const p = placeById(id);
  return p.id === CLASSIC_ID || p.cityName === p.stateName ? p.cityName : `${p.cityName}, ${p.stateName}`;
};
