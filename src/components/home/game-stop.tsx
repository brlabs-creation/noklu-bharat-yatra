import { Section } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { game } from "@/content/game";
import { GameStage } from "./game-stage";

/** After the real auto: the one you can crash. The game runs in the page. */
export function GameStop() {
  return (
    <Section id="game" surface="cobalt">
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <h2 className="font-display text-poster">Now you drive it</h2>
        <p className="max-w-copy text-lead">
          One friend steers. One finds the way. One holds the jelly on the roof. One is in charge of the horn. Reach the dhaba together, if you can.
        </p>
      </div>
      <div className="mt-10"><GameStage /></div>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <CampaignButton href={game.explore} prefetch={false} variant="signal">Pick from 101 places</CampaignButton>
        <p className="max-w-copy">Free, on a phone or a laptop. No friends around? Practise alone.</p>
      </div>
    </Section>
  );
}
