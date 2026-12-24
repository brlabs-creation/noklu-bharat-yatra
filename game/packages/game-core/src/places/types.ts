import type { ObjectiveKind } from "../types";

/**
 * Everything that makes one place different, as plain data. `road` and `missions` change the run and are read by the rules.
 * `scenery` and the texts are only for showing. To add a city, add an entry to one of the files next to this one.
 */
export type ZoneKind = "bridge" | "roundabout" | "market";

export type RoadProfile = {
  /** 1 is a normal road. Higher bends more sharply. */
  curves: number;
  /** Gap between rows of obstacles. Below 1 is busier. */
  spacing: number;
  /** How slippery the road is: 1 is dry tarmac, 0.5 is ice. */
  grip: number;
  /** Chance that a row is a speed breaker. */
  breakers: number;
  /** How often each obstacle is picked, compared to the others. */
  mix: { pothole: number; water: number; barrier: number; traffic: number };
  /** Local shapes for the same obstacles. They change nothing about size or damage. */
  skins: { pothole?: readonly string[]; water?: readonly string[]; barrier?: readonly string[]; ours: readonly string[]; oncoming: readonly string[] };
  /** Obstacles that walk or ride across the road until the auto reaches them. */
  crossing: readonly string[];
  /** Two stretches with a rule of their own. */
  zones: readonly [ZoneKind, ZoneKind];
};

export type Mission = { name: string; text: string; kind: ObjectiveKind; target: number; /** Only obstacles with this skin count. */ skin?: string };

export type Weather = "clear" | "rain" | "snow" | "dust" | "mist";
export type Horizon = "hills" | "snow" | "dunes" | "city" | "sea" | "plain" | "ghats";
export type SkyName = "day" | "desert" | "snow" | "monsoon" | "coast" | "haze" | "highland" | "evening";
/** Files with extra models. Only the ones a place names are downloaded. */
export type ModelPack = "desert" | "hills" | "south" | "city";

export type Scenery = {
  packs: readonly ModelPack[];
  sky: SkyName;
  /** Where the haze starts and where nothing can be seen any more, in metres. */
  fog: readonly [number, number];
  horizon: Horizon;
  weather: Weather;
  /** Two shades for the roadside and the field colours beyond it. `relief` scales the height of the land. */
  ground: { verge: readonly [string, string]; fields: readonly string[]; relief: number };
  road: { tint: string; shoulder: string; line: string };
  water: { side: -1 | 1 | 0; kind: "sea" | "canal" | "lake" } | null;
  /** Model names. Repeat one to see it more often. */
  trees: readonly string[];
  bushes: readonly string[];
  far: readonly string[];
  /** Rows of something planted, such as mustard or tea. */
  crop: string | null;
  buildings: readonly string[];
  /** Metres between buildings. */
  gap: readonly [number, number];
  stalls: readonly string[];
  props: readonly string[];
  /** Hung over the road. */
  overhead: string | null;
  landmark: string;
  /** Lines painted on the billboards, local script first. */
  signs: readonly (readonly string[])[];
  stopSign: string;
};

export type Difficulty = 1 | 2 | 3;

export type Place = {
  id: string;
  cityName: string;
  stateId: string;
  stateName: string;
  kind: "state" | "ut";
  lat: number;
  lon: number;
  /** One or two sentences about the drive. */
  blurb: string;
  terrain: string;
  climate: string;
  features: readonly string[];
  obstacles: readonly string[];
  landmarkName: string;
  treat: { name: string; model: string };
  difficulty: Difficulty;
  road: RoadProfile;
  missions: readonly Mission[];
  scenery: Scenery;
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends readonly unknown[] | string | number | null ? T[K] : DeepPartial<T[K]> };
export type RoadChange = DeepPartial<RoadProfile>;
export type SceneryChange = Partial<Omit<Scenery, "ground" | "road">> & { ground?: Partial<Scenery["ground"]>; road?: Partial<Scenery["road"]> };

export type StateEntry = Omit<Place, "id" | "cityName" | "stateId" | "stateName" | "lat" | "lon" | "landmarkName" | "missions" | "road" | "scenery" | "difficulty" | "features"> & {
  id: string;
  name: string;
  features: readonly string[];
  /** One of the kits in kits.ts, plus what this state changes about it. */
  kit: KitName;
  road?: RoadChange;
  scenery?: SceneryChange;
  difficulty: Difficulty;
  cities: readonly CityEntry[];
};

export type CityEntry = Partial<Pick<Place, "blurb" | "terrain" | "climate" | "features" | "obstacles" | "treat" | "difficulty">> & {
  id: string;
  name: string;
  lat: number;
  lon: number;
  landmarkName: string;
  mission: Mission | readonly Mission[];
  kit?: KitName;
  road?: RoadChange;
  scenery?: SceneryChange & { landmark: string };
};

export type KitName = "highway" | "desert" | "salt" | "snow" | "cold_desert" | "pine_hills" | "green_hills" | "farm" | "planned_city" | "metro" | "coast" | "backwater" | "south_plain" | "plateau" | "river_plain" | "forest" | "island" | "tea";
