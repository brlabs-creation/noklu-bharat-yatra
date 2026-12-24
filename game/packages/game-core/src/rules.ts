/**
 * Every tuning number that affects a score or an outcome lives here.
 * Bump `version` whenever one of them changes: scores from different versions are not comparable.
 */
export const RULES = {
  version: "slice-4",
  mapId: "highway-fields",

  tickRate: 30,
  maxDurationS: 90,
  courseLength: 1240,
  /** The first part of every road is easier, for everyone, so rivals still get equal roads. */
  gentleStart: { share: 0.25, spacing: 1.45 },

  road: { halfWidth: 4.6, laneOffset: 2.9, edgeLimit: 4.0 },

  auto: {
    halfWidth: 0.62,
    halfLength: 1.3,
    startSpeed: 14.5,
    endSpeed: 19,
    brakeFactor: 0.45,
    accel: 7,
    brakeDecel: 17,
    maxLateral: 8.5,
    grip: 10,
    wetGrip: 2.6,
    curvePush: 0.55,
    majorHitSpeedFactor: 0.4,
    minorHitSpeedFactor: 0.8,
  },

  jelly: {
    max: 100,
    intactAt: 40,
    regenPerS: 0.2,
    regenBelowLean: 0.35,
    drainAboveLean: 0.6,
    drainPerS: 4,
    bounceAirS: 0.65,
    bounceCooldownS: 1.1,
    /** Pressing again this soon after a bounce is a double-tap by accident and costs nothing. */
    bounceGraceS: 0.35,
    /** Jelly lost for pressing bounce while it recharges. */
    earlyBounce: 0.35,
    lateralInertia: 0.055,
    curveInertia: 0.1,
    topple: 2.2,
    balancePower: 5.6,
    damping: 2.4,
  },

  hits: {
    majorStability: 21.5,
    minorStability: 3,
    waterStability: 3,
    /** Share of the damage left when the Navigator called the hazard out, because the crew holds on. */
    bracedFactor: 0.8,
    cooldownS: 0.8,
    waterSlipS: 0.9,
    breakerSafeSpeed: 9.5,
    nearMissGap: 1.0,
  },

  navigator: {
    decisionDistance: 100,
    pingRange: 90,
    pingCooldownS: 3,
    /** A mark is about the next obstacle at least this far ahead, and ends there. */
    markFrom: 18,
    /** Without an obstacle in sight it ends after this many metres. */
    markMetres: 80,
    markCooldownS: 0.4,
    fallback: "safe" as const,
  },

  /** What the three levels of a place mean: the gap between rows, and the extra chance that a row blocks two lanes. */
  difficulty: { 1: { spacing: 1, pairs: 0 }, 2: { spacing: 0.86, pairs: 0.15 }, 3: { spacing: 0.72, pairs: 0.35 } },
  roadside: {
    /** Jelly given back by a treat, and by a stall. */
    specialStability: 1,
    stopStability: 5,
    /** How far from the middle the auto must be to get served. */
    stopOffset: 1.7,
    /** Leaning more than this in a zone counts as a wobble. */
    steadyLean: 0.72,
    treats: 9,
  },

  abilities: {
    shield: { durationS: 6, cooldownS: 12, charges: 3 },
    turbo: { durationS: 3.5, cooldownS: 11, charges: 3, speedFactor: 1.4 },
    magnet: { durationS: 6, cooldownS: 13, charges: 3, radius: 6.5 },
    /** Every so many jelly drops, the crew gets back one charge of the power used longest ago. */
    dropsPerCharge: 25,
  },

  score: {
    survivePerSecond: 10,
    drop: 25,
    /** The treat a place is known for. */
    special: 50,
    pitStop: 75,
    /** For a bridge, market or roundabout without a wobble. */
    zone: 100,
    riskyShortcut: 150,
    /** For a safe road the Navigator chose. Taking it because nobody decided pays nothing. */
    safeRoad: 75,
    avoidMajor: 50,
    /** First, second, and every further perfect bounce in a row. */
    perfectBounce: [25, 50, 75],
    objective: 200,
    finishIntact: 500,
    minorHit: -50,
    majorHit: -150,
    ejection: -250,
  },
} as const;

export const DT = 1 / RULES.tickRate;
