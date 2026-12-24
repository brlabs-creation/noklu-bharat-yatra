import { isPlace } from "@auto-chaos/game-core";
import Link from "next/link";
import { Suspense } from "react";
import { ExplorePage } from "@game/game/india/ExplorePage";
import { JellyIcon } from "@game/game/ui/JellyIcon";
import { preview } from "@game/server/site";

export const metadata = preview("Explore India · The Great Indian Auto Chaos", "Every state has its own chaos. Pick a city on the map and drive its road.", "/game/explore");

type Props = Pick<PageProps<"/game/explore">, "searchParams">;

async function India({ searchParams }: Props) {
  const { place } = await searchParams;
  return <ExplorePage start={isPlace(place) ? place : undefined} />;
}

export default function Page({ searchParams }: Props) {
  return (
    <div className="flex h-dvh min-h-80 flex-col bg-cream">
      <header className="shrink-0 bg-marigold">
        <nav aria-label="Main" className="flex items-center justify-between gap-3 px-3 py-1 sm:px-5 short:py-0">
          <Link href="/game" className="flex min-h-11 items-center gap-2 font-display text-lg leading-none font-extrabold">
            <JellyIcon role="chaos_manager" className="size-8" />
            Auto Chaos
          </Link>
          <h1 className="truncate font-display text-xl font-extrabold sm:text-2xl short:text-lg">Explore India</h1>
          <Link href="/game/play" className="flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline">
            Play
          </Link>
        </nav>
      </header>
      <main className="min-h-0 flex-1 p-3 sm:p-5 short:p-2">
        <Suspense>
          <India searchParams={searchParams} />
        </Suspense>
      </main>
      <p className="shrink-0 px-3 pb-1.5 text-center text-xs text-ink-soft">
        Boundaries: <a className="underline" href="https://github.com/datameet/maps">DataMeet India community</a>, <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, simplified. For play, not for navigation.
      </p>
    </div>
  );
}
