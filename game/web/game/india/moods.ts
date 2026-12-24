import { PLACES, placeById, type Place } from "@auto-chaos/game-core";

const fits = (test: RegExp) => PLACES.slice(1).filter((p) => test.test(`${p.terrain}. ${p.climate}`));

/** Kinds of road to choose by, read from what each place says about itself. */
export const MOODS: { id: string; name: string; places: Place[] }[] = [
  { id: "first", name: "Good first drives", places: ["jaisalmer", "srinagar", "mumbai", "panaji", "munnar", "varanasi"].map(placeById) },
  { id: "snow", name: "Snow and ice", places: fits(/snow|cold desert|mountain desert/i) },
  { id: "sea", name: "By the sea", places: fits(/coast|beach|seaside|islands/i) },
  { id: "desert", name: "Sand and salt", places: fits(/dunes|salt flats/i) },
  { id: "rain", name: "Heavy rain", places: fits(/heavy rain|rain and mist/i) },
  { id: "tea", name: "Tea hills", places: fits(/^(tea|misty coffee|nilgiri)/i) },
  { id: "city", name: "City traffic", places: fits(/big cit|, city/i) },
];
