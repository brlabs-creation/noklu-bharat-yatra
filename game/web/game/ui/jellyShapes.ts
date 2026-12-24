import type { Role } from "@auto-chaos/game-core";

/** The one source for the four flat bodies: a drop, a bean, a cube and a star, in a 64 by 64 box. `top` is where a hat sits. Colours match globals.css. */
export const JELLY_SHAPES: Record<Role, { d: string; color: string; top: number }> = {
  driver: { color: "#21b8f5", top: 15, d: "M32 5C38 17 52 28 52 42c0 10-8 17-20 17S12 52 12 42C12 28 26 17 32 5Z" },
  navigator: { color: "#6fd32f", top: 18, d: "M17 6c5 0 8 6 9 11h12c1-5 4-11 9-11s6 8 5 15c4 5 5 11 4 19-2 13-11 19-24 19S10 53 8 40c-1-8 0-14 4-19C11 14 12 6 17 6Z" },
  jelly_master: { color: "#9a5cff", top: 11, d: "M18 9h28c6 0 9 3 9 9v30c0 7-3 11-10 11H19c-7 0-10-4-10-11V18c0-6 3-9 9-9Z" },
  chaos_manager: { color: "#ff6a1f", top: 12, d: "M32 4c5 0 7 13 11 16s17 1 18 6-11 10-12 15 5 15 1 18-13-6-18-6-14 9-18 6 2-13 1-18S2 31 3 26s14-3 18-6S27 4 32 4Z" },
};
