/** Things a guest can wear. They change nothing about the run. Each one is a model called `look_<id>` in jellies.glb. */
export const LOOKS = ["none", "marigold", "cap", "shades", "bow", "party"] as const;
export type Look = (typeof LOOKS)[number];
export const isLook = (v: unknown): v is Look => LOOKS.includes(v as Look);

/** Colours of the world. Cosmetic only, so scores stay comparable. */
export const ENVIRONMENTS = ["day", "sunset"] as const;
export type Environment = (typeof ENVIRONMENTS)[number];
