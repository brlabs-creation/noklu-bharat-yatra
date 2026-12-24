import { ROLES } from "@auto-chaos/game-core";
import Link from "next/link";
import { BRAND } from "@game/brand/brand";
import { BrandMark } from "@game/brand/BrandMark";
import { RunLoop } from "@game/components/RunLoop";
import { Backdrop } from "@game/components/Scene";
import { PlayLink, TrackView } from "@game/components/Track";
import { Wordmark } from "@game/components/Wordmark";
import { Footer } from "@game/components/site";
import { JellyIcon } from "@game/game/ui/JellyIcon";
import { ROLE_COPY } from "@game/game/ui/copy";
import { preview } from "@game/server/site";

export const metadata = preview("The Great Indian Auto Chaos", BRAND.copy.landing.join(" "), "/game");

export default function Home() {
  const [chaos, crew] = BRAND.copy.landing;
  return (
    <main>
      <TrackView name="landing_view" props={{}} />
      <section className="relative flex min-h-svh flex-col overflow-hidden bg-[#8fd8f7] landscape:justify-center">
        <Backdrop art="landing" eager alt="A pink auto-rickshaw with a wobbling orange jelly on its roof waits at a painted gate that says Chalo. Three jelly friends look out of the back." />
        <Backdrop art="landing-auto" className="enter-auto" />
        <div className="relative flex w-full flex-1 flex-col items-center justify-between gap-4 px-5 pt-5 pb-5 text-center landscape:w-[33.5vw] landscape:max-w-[36rem] short:w-[39vw]! landscape:flex-none landscape:gap-5 landscape:py-3 landscape:pr-0 landscape:pl-[4vw] short:gap-2.5">
          <h1 className="w-full">
            <Wordmark className="mx-auto w-[min(82%,40svh)] landscape:w-[min(100%,62svh)] short:w-[min(94%,58svh)]" />
            <span className="sr-only">The Great Indian Auto Chaos</span>
          </h1>
          <div className="enter-late grid w-full max-w-md gap-3 short:gap-2">
            <p className="rounded-xl bg-ink px-4 py-2 text-base leading-snug font-semibold text-white short:px-2 short:py-1 short:text-sm min-[400px]:max-lg:text-lg xl:text-lg">
              <span className="block">{chaos}</span>
              <span className="block text-marigold">{crew}</span>
            </p>
            <PlayLink entry="hero" className="btn btn-main w-full short:min-h-12 short:text-xl">
              Play with friends
            </PlayLink>
            <div className="grid grid-cols-2 gap-3 short:gap-2">
              <Link href="/game/explore" className="btn px-2!">
                Explore India
              </Link>
              <PlayLink entry="code" href="/game/play#code" className="btn px-2!">
                Got a code?
              </PlayLink>
            </div>
            <BrandMark place="landing" tagline size={40} className="justify-self-center landscape:hidden" />
          </div>
        </div>
        <BrandMark place="landing" tagline size={52} className="absolute right-6 bottom-6 portrait:hidden short:right-auto short:bottom-2 short:left-[42vw] short:origin-bottom-left short:scale-80" />
      </section>
      <section className="bg-ink text-white">
        <div className="truck-edge" />
        <div className="mx-auto grid max-w-6xl items-center gap-x-12 gap-y-8 px-5 py-12 lg:grid-cols-[1.25fr_1fr] lg:py-20">
          <RunLoop />
          <div>
            <h2 className="font-display text-4xl leading-none font-extrabold text-balance lg:text-5xl">Reach the dhaba with the jelly still on the roof</h2>
            <p className="mt-4 text-lg text-white/90">A run takes about 75 seconds. It is free and plays in your browser, on phones and laptops.</p>
          </div>
        </div>
      </section>

      <section className="bg-[#8fd8f7]">
        <div className="mx-auto max-w-6xl px-5 py-14 lg:py-20">
          <h2 className="font-display text-4xl leading-none font-extrabold lg:text-5xl">Everyone gets one job</h2>
          <p className="mt-3 max-w-2xl text-lg">Take one seat and let autopilot cover the rest, or share one screen and blame each other.</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {ROLES.map((role) => (
              <li key={role} className="flex items-center gap-4 rounded-[22px] bg-white p-4 shadow-[0_6px_0_var(--role)]" style={{ "--role": `color-mix(in oklab, ${ROLE_COPY[role].color} 75%, #120829)` } as React.CSSProperties}>
                <JellyIcon role={role} className="size-20" />
                <div>
                  <h3 className="font-display text-2xl leading-tight font-bold">{ROLE_COPY[role].name}</h3>
                  <p className="leading-snug text-ink-soft">{ROLE_COPY[role].job}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/game/play?learn=1" className="btn btn-ink mt-9 w-full sm:w-auto">
            Learn the controls
          </Link>
        </div>
      </section>

      <section className="bg-pink-deep text-white">
        <div className="truck-edge" />
        <div className="mx-auto grid max-w-6xl items-center gap-x-12 gap-y-6 px-5 py-12 lg:grid-cols-[1.2fr_1fr] lg:py-16">
          <div>
            <h2 className="font-display text-4xl leading-none font-extrabold text-balance lg:text-5xl">Then send your score to another crew</h2>
            <p className="mt-3 max-w-xl text-lg">After a run with all four of you, make a challenge link. The other crew gets the same road and the same rules, so there are no excuses.</p>
          </div>
          <PlayLink entry="challenge_section" className="btn btn-main w-full">
            Get your crew
          </PlayLink>
        </div>
      </section>
      <Footer />
    </main>
  );
}
