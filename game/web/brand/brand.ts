import type { BRAND_PLACES } from "@auto-chaos/shared/analytics";

/**
 * Everything about the brand in one file: which marks we have, where they may appear and what is still missing.
 * Rules for the assets and the list of approvals: game/docs/BRAND_ASSETS.md
 */
export type BrandPlace = (typeof BRAND_PLACES)[number];
export type LogoSlot = "full" | "white" | "dark" | "compact" | "favicon" | "transparent";
/** `ratio` is width divided by height. */
export type LogoFile = { src: string; width: number; height: number };
/** Only real packshots and approved words. Nothing here may be guessed. */
export type Product = { id: string; name: string; image: string; line: string; approvedBy: string };
export type BrandCta = "discover" | "flavours";

export type Brand = {
  name: string;
  tagline: string;
  /** The brand's own website, which is this one. */
  siteUrl: string | null;
  flavoursUrl: string | null;
  logos: Record<LogoSlot, LogoFile | null>;
  /** Shows a grey "LOGO" block instead of the logo, to test layouts. A production build refuses it. */
  testBlock: boolean;
  colors: { blue: string; sky: string; green: string };
  products: Product[];
  copy: { landing: [string, string]; results: string; share: string; productTitle: string; placeholder: string; cta: Record<BrandCta, string> };
  approval: { logo: "pending" | "approved"; products: "none" | "pending" | "approved" };
  /** Where the mark may appear. Few places on purpose: a mark on every surface is not seen on any. */
  places: Record<BrandPlace, boolean>;
  /** The mark never moves or plays a sound until the brand says how. */
  motion: boolean;
  sound: boolean;
};

export const BRAND: Brand = {
  name: "NoKlu",
  tagline: "A NoKlu experience",
  siteUrl: "/",
  flavoursUrl: "/#jellies",
  logos: {
    full: { src: "/game/brand/noklu-logo.webp", width: 480, height: 480 },
    compact: null,
    white: null,
    dark: null,
    favicon: null,
    transparent: null,
  },
  testBlock: process.env.NEXT_PUBLIC_BRAND_TEST_BLOCK === "1",
  // Measured on the supplied picture. Used only next to the mark, never to recolour it.
  colors: { blue: "#1058f8", sky: "#78d0f8", green: "#44f098" },
  products: [],
  copy: {
    landing: ["India is chaotic. Your auto is even worse.", "Four friends. One auto. A whole lot of jelly."],
    results: "Your squad survived. Barely. Now challenge another crew.",
    share: "Play NoKlu Auto Chaos.",
    productTitle: "Had your fill of chaos? Meet NoKlu.",
    placeholder: "Product photo goes here",
    cta: { discover: "Discover NoKlu", flavours: "Explore flavours" },
  },
  approval: { logo: "pending", products: "none" },
  places: { landing: true, map: true, lobby: false, loading: false, hud: false, pause: false, results: true, challenge: true, share_card: true, leaderboard: false, auto: true, pit_stops: true },
  motion: false,
  sound: false,
};

/** Stops a production build or server that would show a test block or an unfinished product. */
export function checkBrand(brand: Brand, production: boolean): void {
  if (!production) return;
  if (brand.testBlock) throw new Error("The grey LOGO test block is switched on (NEXT_PUBLIC_BRAND_TEST_BLOCK). It must never reach players.");
  if (brand.products.length > 0 && brand.approval.products !== "approved") throw new Error("Products are listed in brand.ts, but approval.products is not \"approved\".");
}
checkBrand(BRAND, process.env.NODE_ENV === "production");

export const DEV = process.env.NODE_ENV !== "production";

/** The file for a slot. Without that version we show the full-colour one on a plain plate (`plate`), never a recoloured copy. */
export function brandLogo(slot: LogoSlot = "full", brand: Brand = BRAND): (LogoFile & { plate: boolean }) | null {
  const own = brand.logos[slot];
  if (own) return { ...own, plate: false };
  return brand.logos.full && { ...brand.logos.full, plate: slot === "white" || slot === "dark" };
}

/** For the painted signs in the 3D world. Null while the signs are switched off or there is no logo: leave the sign plain. */
export const brandLogoUrl = (place: "auto" | "pit_stops" = "auto"): string | null => (BRAND.places[place] && !BRAND.testBlock ? (brandLogo()?.src ?? null) : null);

/** This line stays on every page until the brand has approved the use of its logo in writing. */
export const DISCLAIMER = BRAND.approval.logo === "approved" ? null : "Not an official product of any brand.";
