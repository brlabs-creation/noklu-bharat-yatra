import type { Metadata } from "next";
import { Auto } from "@/components/auto/auto";
import { Windscreen } from "@/components/not-found/windscreen";

export const metadata: Metadata = { title: "The road ends here" };

/** You are at the wheel, the glass is fogged up, and the auto is somewhere ahead. */
export default function NotFound() {
  return (
    <main id="main" className="flex min-h-svh flex-col bg-ink p-2 text-white sm:p-4">
      <Windscreen
        dashboard={
          <div>
            <h1 className="font-display text-poster [@media(max-height:30rem)]:text-title">The road ends here</h1>
            <p className="mt-3 max-w-[38rem] text-lead">
              This page does not exist. The auto does. It is parked behind all that fog, so give the glass a wipe.
            </p>
          </div>
        }
      >
        <div data-road aria-hidden className="road-wedge absolute inset-x-0 bottom-0 [--horizon:46cqh]" />
        <Auto sizes="(min-width: 1024px) 30rem, 62vw" className="absolute bottom-[14cqh] left-1/2 w-[min(62cqw,43cqh)] -translate-x-1/2 [@container(min-aspect-ratio:17/10)]:w-[58cqh]" />
      </Windscreen>
    </main>
  );
}
