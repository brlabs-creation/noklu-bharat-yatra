import type { Horizon, SkyName } from "@auto-chaos/game-core";
import type { Environment } from "@auto-chaos/shared";

export type Palette = { top: string; mid: string; haze: string; sun: string; sunPower: number; ground: string; air: string; glow: string; clouds: number };

/** Light and sky of the different regions. The classic road uses "day". */
const SKIES: Record<SkyName, Palette> = {
  day: { top: "#2f9bea", mid: "#8fd8f7", haze: "#ffe9c9", sun: "#ffeabf", sunPower: 2.45, ground: "#dda964", air: "#c8e4fb", glow: "#a9d8f5", clouds: 0.9 },
  desert: { top: "#3f93d8", mid: "#c3dbe0", haze: "#fbd9a2", sun: "#ffe2a8", sunPower: 2.6, ground: "#e0a55e", air: "#ffe6c2", glow: "#e8d3b0", clouds: 0.25 },
  snow: { top: "#5b9fd8", mid: "#b9dcf2", haze: "#eef5fc", sun: "#fff4e2", sunPower: 2.05, ground: "#c4d6ea", air: "#e2efff", glow: "#d3e6f7", clouds: 0.7 },
  monsoon: { top: "#5b86a3", mid: "#9dbcc6", haze: "#d5e2dc", sun: "#f4f2df", sunPower: 1.9, ground: "#93a67c", air: "#d6e8ec", glow: "#b5ccd2", clouds: 1 },
  coast: { top: "#1c93e0", mid: "#7fd9ef", haze: "#e2f5ee", sun: "#fff0c9", sunPower: 2.5, ground: "#d9bf84", air: "#cdeefb", glow: "#a6def0", clouds: 0.8 },
  haze: { top: "#6ea2cf", mid: "#c4d3d8", haze: "#f3dfc3", sun: "#ffe4b8", sunPower: 2.2, ground: "#c4a078", air: "#e6e1dc", glow: "#cfd3d6", clouds: 0.45 },
  highland: { top: "#2474c6", mid: "#7fc0ea", haze: "#e4edf0", sun: "#fff1d6", sunPower: 2.35, ground: "#a9b27e", air: "#cfe3f7", glow: "#a6cdea", clouds: 0.85 },
  evening: { top: "#4a6fc0", mid: "#f0b79a", haze: "#ffe0b5", sun: "#ffd9a3", sunPower: 2.35, ground: "#dcb98c", air: "#ecdcf0", glow: "#dcc7cf", clouds: 0.55 },
};

/** The sunset of a campaign event stands above the sky of a place. */
const SUNSET: Palette = { top: "#4b3f9e", mid: "#f58a7a", haze: "#ffd0a0", sun: "#ffd2a1", sunPower: 2.35, ground: "#c99a7a", air: "#dcc6f2", glow: "#d9b7d8", clouds: 0.9 };

export const paletteOf = (sky: SkyName, environment: Environment): Palette => (environment === "sunset" ? SUNSET : SKIES[sky]);

/** What stands at the end of the view: which shape the shader draws, how high, and in which colours. */
export const HORIZONS: Record<Horizon, { shape: 0 | 1 | 2 | 3; far: string; near: string; height: readonly [number, number] }> = {
  hills: { shape: 0, far: "#73add9", near: "#6bb880", height: [0.095, 0.05] },
  plain: { shape: 0, far: "#a9c6d1", near: "#8fbf7c", height: [0.022, 0.016] },
  ghats: { shape: 0, far: "#5c9c96", near: "#4a9a62", height: [0.13, 0.075] },
  dunes: { shape: 0, far: "#e3b178", near: "#e2a55f", height: [0.05, 0.034] },
  snow: { shape: 1, far: "#7f9cc4", near: "#5f8f7c", height: [0.24, 0.06] },
  city: { shape: 2, far: "#9fb0c9", near: "#8792b3", height: [0.11, 0.06] },
  sea: { shape: 3, far: "#2f9fc9", near: "#56b9d6", height: [0.03, 0.02] },
};
