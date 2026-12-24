"use client";

import { useState } from "react";
import { Hero } from "@/components/home/hero";
import { SiteHeader } from "@/components/layout/site-header";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { RouteMap } from "@/components/route/route-map";
import type { preorders, route } from "@/content/campaign";

/** The team's levers for a demo. They sit at the foot of the frame, off the design itself. */
function Controls({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-x-0 bottom-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-ink p-3 text-white">{children}</div>;
}

export function LiveProgress({ start }: { start: typeof preorders }) {
  const [count, setCount] = useState<number>(start.count);
  return (
    <>
      <SiteHeader links={[]} preorders={{ ...start, count }} />
      <main id="main" className="pb-24"><Hero /></main>
      <Controls>
        <CampaignButton variant="signal" size="compact" onClick={() => setCount(count + 90)}>Add 90 orders</CampaignButton>
        <CampaignButton variant="secondary" size="compact" onClick={() => setCount(count + 900)}>Add 900</CampaignButton>
        <CampaignButton variant="secondary" size="compact" onClick={() => setCount(0)}>Start over</CampaignButton>
      </Controls>
    </>
  );
}

export function LiveRoute({ route: { stops, current: start, sample } }: { route: typeof route }) {
  const [current, setCurrent] = useState<number>(start);
  const next = stops[current + 1];
  return (
    <>
      <main id="main" className="pb-24"><RouteMap stops={stops} sample={sample} current={current} /></main>
      <Controls>
        {next && <CampaignButton variant="signal" size="compact" onClick={() => setCurrent(current + 1)}>Drive to {next.city}</CampaignButton>}
        <CampaignButton variant="secondary" size="compact" onClick={() => setCurrent(0)}>Back to Jammu</CampaignButton>
      </Controls>
    </>
  );
}
