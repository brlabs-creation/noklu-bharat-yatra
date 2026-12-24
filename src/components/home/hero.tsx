import { HonkAuto } from "@/components/auto/honk-auto";
import { JellyWall } from "@/components/graphics/wall/jelly-wall";
import { Container } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { campaign, preorderHref } from "@/content/campaign";
import { game } from "@/content/game";

const beats = ["self-start", "self-center", "self-end"];

/**
 * You are driving behind the auto. The headline runs across the page the way HORN OK PLEASE runs across its back.
 * The auto hangs over the bottom edge, onto the road that carries on into the journey section.
 */
export function Hero() {
  return (
    <section className="tx-brand-checker relative z-10 [--horizon:18rem] lg:[--auto:clamp(24rem,calc((100svh-17rem)*0.84),42vw)]">
      <JellyWall />
      <div aria-hidden className="road-wedge absolute inset-x-0 -bottom-px" />
      <Container className="relative lg:grid lg:grid-cols-[minmax(0,1fr)_var(--auto)_minmax(0,1fr)] lg:gap-x-10">
        <h1 lang="hi-Latn" className="flex flex-col pt-6 font-display text-hero text-cobalt lg:col-span-3 lg:flex-row lg:justify-between lg:pb-2 lg:pt-8">
          {campaign.headline.map((line, i) => (
            <span key={line} className={`whitespace-nowrap ${beats[i]}`}>{line}{" "}</span>
          ))}
        </h1>
        <div className="mt-5 max-w-copy lg:mt-24">
          <p className="text-lead font-medium">{campaign.summary}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <CampaignButton href={preorderHref}>Pre-order</CampaignButton>
            <CampaignButton href="/#journey" variant="secondary">Follow the journey</CampaignButton>
            <CampaignButton href={game.href} prefetch={false} variant="secondary">Play the game</CampaignButton>
          </div>
        </div>
        <HonkAuto
          sizes="(min-width: 1024px) 42vw, (min-width: 640px) 34rem, 92vw"
          className="mx-auto mt-16 max-w-lg -mb-10 lg:col-span-2 lg:mx-0 lg:mt-2 lg:grid lg:max-w-none lg:grid-cols-subgrid"
        />
      </Container>
    </section>
  );
}
