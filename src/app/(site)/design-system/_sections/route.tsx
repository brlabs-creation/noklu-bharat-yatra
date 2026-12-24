"use client";

import { useState } from "react";
import { RouteLine } from "@/components/route/route-line";
import { Section } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { PaperPanel } from "@/components/primitives/paper-panel";
import { SectionIntro } from "./section-intro";

export function RouteSection({ stops }: { stops: string[] }) {
  const [current, setCurrent] = useState(1);
  const last = current === stops.length - 1;
  return (
    <Section id="route" surface="white">
      <SectionIntro title="Route graphics">
        The auto moves one city at a time when the team updates it. Three stop shapes show visited, current and coming up.
      </SectionIntro>
      <PaperPanel stock="map" className="border-2 border-cobalt pt-24 sm:pt-24">
        <RouteLine stops={stops} current={current} />
      </PaperPanel>
      <CampaignButton className="mt-8" onClick={() => setCurrent(last ? 0 : current + 1)}>
        {last ? "Back to the start" : `Drive to ${stops[current + 1]}`}
      </CampaignButton>
      <p className="mt-4">Demo order from the brief. The real itinerary still needs sign-off.</p>
    </Section>
  );
}
