"use client";

import { useEffect, useRef } from "react";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { game } from "@/content/game";
import type { Fog } from "./fog";

/** The house ring is ink and white, so on this ink page a white button would seem to have none. */
const ring = "focus-visible:outline-white focus-visible:shadow-none";

/**
 * A fogged windscreen. Wipe it, or press the wiper. `children` is the view, `dashboard` is everything that has to be read.
 * Next loads this file on every page, so the drawing code stays in its own file and arrives only here.
 */
export function Windscreen({ children, dashboard }: { children: React.ReactNode; dashboard: React.ReactNode }) {
  const glass = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arm = useRef<HTMLSpanElement>(null);
  const fog = useRef<Fog>(null);

  useEffect(() => {
    let gone = false;
    import("./fog").then(({ startFog }) => {
      if (!gone && canvas.current) fog.current = startFog(canvas.current, glass.current!.querySelector("img"));
    });
    return () => {
      gone = true;
      fog.current?.stop();
      fog.current = null;
    };
  }, []);

  return (
    <>
      <div className="relative min-h-[min(18rem,45svh)] flex-1">
        {/* Its own box, because sizes measured against a stretched flex item come out as zero in Chrome. */}
        <div ref={glass} className="tx-brand-checker absolute inset-0 isolate overflow-clip rounded-cell [container-type:size]">
          {children}
          <canvas ref={canvas} aria-hidden className="absolute inset-0 z-10 size-full touch-none" />
          <span
            ref={arm}
            aria-hidden
            className="pointer-events-none absolute bottom-4 right-1/2 z-20 h-3 w-[88cqh] origin-right rounded-full bg-ink"
          />
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-x-12 gap-y-6 px-2 pb-3 pt-6 sm:px-4 md:landscape:flex-row md:landscape:items-end md:landscape:justify-between md:landscape:pb-5 [@media(max-height:30rem)]:!items-start">
        {dashboard}
        <div className="flex shrink-0 flex-wrap gap-3 md:flex-nowrap">
          <CampaignButton href="/" className={ring}>Take me home</CampaignButton>
          <CampaignButton variant="secondary" className={ring} onClick={() => arm.current && fog.current?.sweep(arm.current)}>Use the wiper</CampaignButton>
          <CampaignButton href={game.href} prefetch={false} variant="signal" className={ring}>Drive it yourself</CampaignButton>
        </div>
      </div>
    </>
  );
}
