"use client";

import { useState } from "react";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/primitives/badge";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { SampleTag } from "@/components/primitives/sample-tag";
import type { Dare } from "@/content/campaign";
import { cn } from "@/lib/cn";
import { langOf } from "./dare-rules";

/** Truck paint jobs. Ground and lettering always travel together. */
const paints = ["bg-white text-cobalt", "bg-pulp text-pulp-deep", "bg-cobalt text-white", "bg-lychee-soft text-lychee", "bg-mint text-cobalt-deep", "bg-ink text-white"];
/** How the edges are painted. Four trims against six paints, so a plate comes round once in twelve. */
const trims = ["dare-trim-line", "dare-trim-bars", "dare-trim-line", "dare-trim-check"];
const firstFew = 12;

type DareWallProps = { dares: readonly Dare[]; sample?: boolean; /** Whether anyone can send a dare now. */ open: boolean };

export function DareWall({ dares, sample, open }: DareWallProps) {
  const [all, setAll] = useState(false);
  const became = dares.filter((dare) => dare.became);
  const waiting = dares.filter((dare) => !dare.became);
  const shown = all ? waiting : waiting.slice(0, firstFew);

  return (
    <Section id="dare-wall" surface="sky" aria-labelledby="dare-wall-title">
      <div className="lg:flex lg:items-end lg:justify-between lg:gap-16">
        <h2 id="dare-wall-title" className="shrink-0 font-display text-poster text-cobalt lg:whitespace-nowrap">The dare wall</h2>
        <div className="mt-4 max-w-copy lg:mt-0">
          <p className="text-lead">
            {dares.length ? "Dares the crew said yes to." : "Every dare the crew says yes to goes up here."}
            {became.length > 0 && " The big ones are now part of the trip."}
          </p>
          {sample && dares.length > 0 && <SampleTag className="mt-3">Sample dares</SampleTag>}
        </div>
      </div>

      {dares.length === 0 && (
        <div className="dare-tin dare-tin-big dare-bolts mt-10 bg-white text-cobalt">
          <p className="font-display">Nothing up here yet</p>
          {open && <CampaignButton variant="signal" href="/#dares">Write the first one</CampaignButton>}
        </div>
      )}

      {became.length > 0 && (
        <ul className="dare-became mt-10">
          {became.map((dare, i) => (
            <li key={`${i} ${dare.text}`} className={cn("dare-tin dare-tin-big dare-bolts", paints[i % 3])}>
              <p lang={langOf(dare.text)} className="font-display">{dare.text}</p>
              <Badge tone="brand" className="dare-mark">{dare.became === "Event" ? "Became an event" : "Became a milestone"}</Badge>
            </li>
          ))}
        </ul>
      )}

      {waiting.length > 0 && (
        <ul className={cn("dare-rest", became.length > 0 ? "mt-3" : "mt-10")}>
          {shown.map((dare, i) => (
            <li key={`${i} ${dare.text}`} className={cn("dare-tin", trims[i % trims.length], paints[(i + 3) % paints.length])}>
              <p lang={langOf(dare.text)} className="font-display">{dare.text}</p>
            </li>
          ))}
        </ul>
      )}

      {waiting.length > firstFew && (
        <CampaignButton variant="secondary" className="mt-6" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer dares" : `Show all ${dares.length} dares`}
        </CampaignButton>
      )}
    </Section>
  );
}
