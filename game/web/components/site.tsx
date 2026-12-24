import Link from "next/link";
import { DISCLAIMER } from "@game/brand/brand";
import { JellyIcon } from "@game/game/ui/JellyIcon";

const LINK = "flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline";
const FOOT = "mx-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4";

/** Frame for every page that is not the game itself. */
export function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-cream">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <header className="bg-marigold">
        <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-1.5">
          <Link href="/game" className="flex min-h-11 items-center gap-2 font-display text-lg leading-none font-extrabold">
            <JellyIcon role="chaos_manager" className="size-8" />
            Auto Chaos
          </Link>
          <span className="flex items-center">
            <Link href="/" target="_top" prefetch={false} className={LINK}>
              NoKlu
            </Link>
            <Link href="/game/play" className={LINK}>
              Play
            </Link>
          </span>
        </nav>
      </header>
      <div className="truck-edge" />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink px-5 py-5 text-center text-sm text-white/90">
      <p>A concept game by BR Labs, with original art. {DISCLAIMER}</p>
      <p>
        <Link href="/" target="_top" prefetch={false} className={FOOT}>
          Back to NoKlu Bharat Yatra
        </Link>{" "}
        <Link href="/game/privacy" className={FOOT}>
          Privacy
        </Link>
      </p>
    </footer>
  );
}

export function Title({ children, lead }: { children: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-[0.98] font-extrabold text-balance text-pink-deep">{children}</h1>
      {lead && <p className="mt-3 max-w-2xl text-lg text-pretty text-ink-soft">{lead}</p>}
    </header>
  );
}
