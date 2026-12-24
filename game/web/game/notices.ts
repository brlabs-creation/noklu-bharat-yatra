import type { HazardKind, Role, SimEvent } from "@auto-chaos/game-core";
import type { SeatMode, Tone } from "./store";

/** Replies to one player's own button. The rest of the crew did nothing wrong and does not need to see them. */
const PRIVATE: Partial<Record<SimEvent["type"], Role>> = { ability_denied: "chaos_manager", ping_empty: "navigator", bounce_early: "jelly_master" };

/** Whether the player in this seat should see and hear an event. */
export const concerns = (e: SimEvent, seat: SeatMode): boolean => {
  const role = PRIVATE[e.type];
  return !role || seat === "all" || seat === role;
};

const HAZARD_NAME: Record<HazardKind, string> = { pothole: "Pothole", breaker: "Speed breaker", water: "Water", barrier: "Barrier", traffic: "Traffic" };
/** The same obstacles wear local clothes in different places. The rules only know the five kinds. */
const SKIN_NAME: Record<string, string> = {
  taxi: "Taxi",
  city_bus: "City bus",
  tourist_bus: "Tourist bus",
  jeep: "Jeep",
  camel_cart: "Camel cart",
  bullock_cart: "Bullock cart",
  milk_van: "Milk van",
  cane_truck: "Sugarcane truck",
  truck: "Truck",
  tractor: "Tractor",
  car: "Car",
  rocks: "Rockfall",
  camel: "Camel",
  cattle: "Cow",
  snow_pile: "Snow pile",
  logs: "Log pile",
  roadwork: "Roadwork",
  hay_spill: "Spilled hay",
  coconuts: "Coconuts",
  boat_trolley: "Boat trolley",
  cyclist: "Cyclist",
  baraat: "Wedding party",
  yak: "Yak",
  produce: "Fruit cart",
  ice: "Ice",
  sand_drift: "Sand drift",
  mud: "Mud",
  salt: "Salt patch",
};
/** What to call an obstacle in front of players. */
export const hazardName = (kind: HazardKind | undefined, skin?: string): string => SKIN_NAME[skin ?? ""] ?? (kind ? HAZARD_NAME[kind] : "");
const ZONE_DONE = { bridge: "Steady over the bridge", roundabout: "Smooth roundabout", market: "Through the market" } as const;

const LANE_NAME = { [-1]: "left", 0: "middle", 1: "right" } as const;
const ABILITY_NAME = { shield: "Jelly Shield", turbo: "Turbo", magnet: "Jelly Magnet" } as const;

/** What a message on screen says about an event, or null when it needs no words. */
export function describe(e: SimEvent): { text: string; tone: Tone; say?: boolean; /** Only for screen readers, because the picture already shows it. */ silent?: boolean } | null {
  const hazard = hazardName(e.hazard, e.skin);
  switch (e.type) {
    case "major_hit":
      return { text: e.braced ? `${hazard} crash, but you held on` : `${hazard} crash!`, tone: "bad", say: true };
    case "minor_hit":
      return { text: e.braced ? `${hazard} hit, but you held on` : `${hazard} hit`, tone: "bad", say: true };
    case "splash":
      return { text: "Slippery!", tone: "info" };
    case "perfect_bounce":
      return { text: (e.streak ?? 1) > 1 ? `Perfect! ${e.streak} in a row` : "Perfect bounce", tone: "good" };
    case "bounce_early":
      return { text: "Too early! It wobbled", tone: "bad" };
    case "pit_stop":
      return { text: "Pit stop!", tone: "good", say: true };
    case "zone_clear":
      return { text: ZONE_DONE[e.zone!], tone: "good", say: true };
    case "landmark":
      return { text: "Landmark spotted", tone: "good", say: true };
    case "smooth_breaker":
      return { text: "Smooth and slow", tone: "good" };
    case "shield_block":
      return { text: "Shield saved you", tone: "good", say: true };
    case "avoid_major":
      return { text: "Close call", tone: "good" };
    case "ping":
      return { text: `${hazard} ahead!`, tone: "info", say: true };
    case "ping_empty":
      return { text: "Road looks clear", tone: "info" };
    case "mark":
      return { text: `Navigator marked the ${LANE_NAME[e.lane!]} lane`, tone: "info", say: true, silent: true };
    case "fork_entered":
      return { text: e.risky ? "Risky shortcut!" : e.fallback ? "No call made: safe road" : "Safe road", tone: "info", say: true };
    case "risky_complete":
      return { text: "Shortcut survived", tone: "good", say: true };
    case "safe_complete":
      return { text: "Good call, safe road", tone: "good", say: true };
    case "recharge":
      return { text: `${ABILITY_NAME[e.ability!]} charged up`, tone: "good", say: true };
    case "ability_on":
      return { text: `${ABILITY_NAME[e.ability!]} on`, tone: "good", say: true };
    case "ability_denied":
      return { text: `${ABILITY_NAME[e.ability!]} not ready`, tone: "info" };
    case "objective":
      return { text: "Crew goal done", tone: "good", say: true };
    default:
      return null;
  }
}
