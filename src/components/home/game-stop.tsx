import { Section } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { game } from "@/content/game";
import { GameClip } from "./game-clip";

/** After the real auto: the one you can crash. Leads into the game. */
export function GameStop() {
  return (
    <Section id="game" surface="cobalt">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_1.15fr] lg:items-center">
        <div>
          <h2 className="font-display text-poster">Now you drive it</h2>
          <p className="mt-6 max-w-copy text-lead">
            One friend steers. One finds the way. One holds the jelly on the roof. One is in charge of the horn. Reach the dhaba together, if you can.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <CampaignButton href={game.href} prefetch={false}>Play the game</CampaignButton>
            <CampaignButton href={game.explore} prefetch={false} variant="signal">Pick a city</CampaignButton>
          </div>
          <p className="mt-5 max-w-copy">Free, in your browser, on a phone or a laptop. No friends around? Practise alone.</p>
        </div>
        <GameClip />
      </div>
    </Section>
  );
}
