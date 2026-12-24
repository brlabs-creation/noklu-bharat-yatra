import type { Role, RunResult } from "./types";

export type Award = { role: Role; title: string; detail: string };

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One award per role, so everybody has something to brag about or to be blamed for. */
export function crewAwards(r: RunResult): Award[] {
  const s = r.stats;
  const crashes = s.majorHits + s.minorHits;
  return [
    { role: "driver", title: "Best Driver", detail: crashes === 0 ? "Not a single scratch" : `${count(crashes, "bump")}. We don't talk about it` },
    {
      role: "navigator",
      title: "Best Navigator",
      detail: s.riskyRoutes > 0 ? `${count(s.riskyRoutes, "risky shortcut")} survived` : s.pings > 0 ? `${count(s.pings, "hazard")} called out` : "Admired the view",
    },
    { role: "jelly_master", title: "Jelly Hero", detail: r.reason === "jelly_ejected" ? "The jelly has left the auto" : `${count(s.perfectBounces, "perfect bounce")}, ${r.stability}% jelly left` },
    { role: "chaos_manager", title: "Most Chaotic Teammate", detail: s.turboHits > 0 ? `${count(s.turboHits, "crash", "crashes")} on turbo` : `${count(s.abilitiesUsed, "power-up")} fired` },
  ];
}

export type EarnedAward = Award & { /** A friendly joke at the crew's expense. */ roast: boolean };
type Candidate = { earned: boolean; /** The strongest true one is picked. */ weight: number } & Award;

const pick = (list: Candidate[], not?: Role): Candidate | undefined => {
  const earned = list.filter((c) => c.earned);
  const others = earned.filter((c) => c.role !== not);
  // The first of equals wins, so the same result always gets the same awards.
  return (others.length > 0 ? others : earned).reduce<Candidate | undefined>((best, c) => (best && best.weight >= c.weight ? best : c), undefined);
};

/** Two awards for a run: what the crew did best, and a friendly roast. Both only say what the numbers say. */
export function earnedAwards(r: RunResult): [EarnedAward, EarnedAward] {
  const s = r.stats;
  const crashes = s.majorHits + s.minorHits;
  const arrived = r.reason === "destination";
  const top = Math.round(s.topSpeed * 3.6);
  const best = pick([
    { role: "jelly_master", title: "Nerves of steel", detail: `Down to ${Math.round(s.lowestStability)}% jelly and still arrived`, earned: arrived && s.lowestStability < 25, weight: 9 },
    { role: "driver", title: "Not a scratch", detail: "The whole road without one bump", earned: arrived && crashes === 0, weight: 10 },
    { role: "jelly_master", title: "Jelly hero", detail: count(s.perfectBounces, "perfect bounce"), earned: s.perfectBounces >= 3, weight: Math.min(8, 3 + s.perfectBounces * 0.5) },
    { role: "driver", title: "Close shave", detail: `${count(s.closeCalls, "close call")}, paint still on`, earned: s.closeCalls >= 3 && s.majorHits === 0, weight: Math.min(8, 3 + s.closeCalls * 0.5) },
    { role: "chaos_manager", title: "Perfect timing", detail: `Shield took ${count(s.shieldBlocks, "hit")}`, earned: s.shieldBlocks > 0, weight: Math.min(7, 3 + s.shieldBlocks) },
    { role: "navigator", title: "Shortcut boss", detail: `${count(s.riskyRoutes, "risky road")} survived`, earned: s.riskyRoutes > 0 && r.reason !== "jelly_ejected", weight: 4 + s.riskyRoutes },
    { role: "navigator", title: "Eagle eyes", detail: `${count(s.pings, "warning")} called out`, earned: s.pings >= 4, weight: Math.min(6, 2 + s.pings * 0.4) },
    { role: "driver", title: "Drop collector", detail: count(s.drops, "jelly drop"), earned: s.drops >= 20, weight: Math.min(5, 2 + s.drops / 25) },
    { role: "driver", title: "Full speed", detail: `Touched ${top} km/h in an auto`, earned: true, weight: 1 },
  ])!;
  const roast = pick(
    [
      { role: "chaos_manager", title: "Too much turbo", detail: `${count(s.turboHits, "crash", "crashes")} at full blast`, earned: s.turboHits > 0, weight: 7 + s.turboHits * 0.5 },
      { role: "driver", title: "Bumper tester", detail: `${crashes} bumps. Tested, thoroughly`, earned: crashes >= 4, weight: Math.min(9, 3 + crashes * 0.5) },
      { role: "jelly_master", title: "Butterfingers", detail: "Had one jelly to hold", earned: r.reason === "jelly_ejected", weight: 6 },
      { role: "driver", title: "Scenic route", detail: "Chai got cold waiting", earned: r.reason === "time_up", weight: 6.5 },
      { role: "navigator", title: "Silent type", detail: "Not one warning called out", earned: s.pings === 0, weight: 4 },
      { role: "chaos_manager", title: "Button shy", detail: "Every power-up still in the box", earned: s.abilitiesUsed === 0, weight: 5 },
      { role: "jelly_master", title: "Off the beat", detail: "No perfect bounce, plenty of effort", earned: s.perfectBounces === 0, weight: 4.5 },
      { role: "driver", title: "Drop dodger", detail: s.drops === 0 ? "Left every jelly drop on the road" : `Only ${count(s.drops, "jelly drop")}, the rest got away`, earned: s.drops < 10, weight: 3 },
    ],
    best.role,
  ) ?? { role: "navigator" as Role, title: "Nothing to roast", detail: "We looked. We really did", earned: true, weight: 0 };
  const show = ({ role, title, detail }: Candidate, isRoast: boolean): EarnedAward => ({ role, title, detail, roast: isRoast });
  return [show(best, false), show(roast, true)];
}
