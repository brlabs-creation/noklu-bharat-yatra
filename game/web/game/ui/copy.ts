import type { ObjectiveKind, Role } from "@auto-chaos/game-core";

export const ROLE_COPY: Record<Role, { name: string; job: string; brief: string; keys: string; color: string }> = {
  driver: { name: "Driver", job: "Steer around trouble. Brake for bumps.", brief: "Steers and brakes", keys: "← → to steer, ↓ to brake", color: "var(--color-driver)" },
  navigator: { name: "Navigator", job: "Read the map only you can see. Mark the clear lane and pick the road at every split.", brief: "Reads the map", keys: "1 2 3 to mark a lane, ← → to pick a road, ↑ to ping", color: "var(--color-navigator)" },
  jelly_master: { name: "Jelly Master", job: "Keep the roof jelly upright. Bounce it over bumps.", brief: "Balances the jelly", keys: "← → to balance, ↑ to bounce", color: "var(--color-jelly)" },
  chaos_manager: { name: "Chaos Manager", job: "Fire the shield, turbo and magnet at the right moment.", brief: "Fires power-ups", keys: "1 2 3 to fire", color: "var(--color-chaos)" },
};

export const OBJECTIVE_COPY: Record<ObjectiveKind, string> = {
  drops: "jelly drops",
  bounces: "perfect bounces",
  close_calls: "close calls",
  specials: "local treats",
  dodges: "safe passes",
  stops: "stalls visited",
  steady: "steady crossings",
};
