"use client";

import { useEffect, useState } from "react";
import { Burst } from "@/components/primitives/burst";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { game } from "@/content/game";
import { cn } from "@/lib/cn";
import { peep } from "@/lib/horn";
import { Auto } from "./auto";

/** After this many honks. */
const enough = 3;

/**
 * Press the auto, or the round horn beside it, and it honks.
 * Keep at it and the driver offers you the wheel, which opens the game.
 * On laptops this spans two columns of the hero grid: the auto, then the horn.
 */
export function HonkAuto({ sizes, className }: { sizes: string; className?: string }) {
  const [honks, setHonks] = useState(0);
  const [honking, setHonking] = useState(false);

  useEffect(() => {
    if (!honks) return;
    const done = setTimeout(() => setHonking(false), 1100);
    return () => clearTimeout(done);
  }, [honks]);

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => {
          setHonks((n) => n + 1);
          setHonking(true);
          peep();
        }}
        className="group block w-full cursor-pointer rounded-cell lg:grid lg:grid-cols-subgrid lg:col-span-2"
      >
        <Auto key={honks} sizes={sizes} preload honking={honking} className={cn("origin-bottom", !honks && "animate-catch-up")} />
        <span className="absolute -top-6 right-0 z-10 grid size-24 place-items-center rounded-full bg-ink p-3 text-small font-bold leading-tight text-white transition-transform duration-150 ease-road group-hover:scale-105 group-active:scale-90 sm:size-28 lg:static lg:mt-24 lg:size-36 lg:text-heading lg:leading-none">
          Press for horn
        </span>
      </button>
      {honks >= enough && (
        <CampaignButton href={game.href} prefetch={false} variant="signal" className="absolute bottom-[14%] left-1/2 z-10 -translate-x-1/2 lg:left-1/4">
          Take the wheel
        </CampaignButton>
      )}
      <span role="status" className="pointer-events-none absolute -top-12 left-0 block lg:left-auto lg:right-0 lg:top-4">
        {honking && <Burst key={honks}>{honks === enough ? "Fine, you drive!" : "Peep peep!"}</Burst>}
      </span>
    </div>
  );
}
