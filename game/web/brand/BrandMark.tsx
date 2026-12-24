"use client";

import { track } from "@game/lib/track";
import { BRAND, brandLogo, type BrandPlace, type LogoSlot } from "./brand";
import { useSeen } from "./useSeen";

type Props = {
  place: BrandPlace;
  /** Height of the round mark in pixels. It is never drawn smaller than 36, where the name stops being readable. */
  size?: number;
  /** Adds "A NoKlu experience" next to it, on a plain plate so it reads on any background. */
  tagline?: boolean;
  /** Puts it on a plain white disc, for busy backgrounds. */
  plain?: boolean;
  slot?: LogoSlot;
  className?: string;
};

/** The brand's mark, exactly as supplied. Its box keeps an eighth of its size free on every side. */
export function BrandMark({ place, size = 48, tagline = false, plain = false, slot = "full", className = "" }: Props) {
  const ref = useSeen<HTMLSpanElement>(() => track("brand_logo_seen", { place }));
  const logo = brandLogo(slot);
  if (!BRAND.places[place] || (!logo && !BRAND.testBlock)) return null;
  const side = Math.max(36, size);
  const mark = BRAND.testBlock ? (
    <span className="grid shrink-0 place-content-center bg-[#9a9a9a] text-xs font-bold text-white" style={{ width: side, height: side }}>
      LOGO
    </span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo!.src} alt={BRAND.name} width={side} height={side} loading="lazy" decoding="async" className="shrink-0 object-contain" style={{ width: side, height: side }} />
  );
  const plate = tagline || plain || logo?.plate;
  return (
    <span ref={ref} className={`inline-flex items-center ${plate ? "rounded-full bg-white text-ink" : ""} ${className}`} style={{ padding: side / 8, gap: side / 6 }}>
      {mark}
      {tagline && <span className="pr-2 font-display leading-tight font-bold whitespace-nowrap">{BRAND.tagline}</span>}
    </span>
  );
}
