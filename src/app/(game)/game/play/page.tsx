import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isPlayable, type Challenge } from "@auto-chaos/shared";
import { GameApp } from "@game/game/ui/GameApp";
import { getChallenge, sameRules } from "@game/server/challenges";
import { preview, quietly } from "@game/server/site";

/** An invite says nothing about the room: no code, no names, and no claim about free seats, which would be out of date. It has no `og:url`, because some apps would then share that address without the room. */
export async function generateMetadata({ searchParams }: PageProps<"/game/play">): Promise<Metadata> {
  const invited = Boolean((await searchParams).room);
  return {
    title: "Play · The Great Indian Auto Chaos",
    ...(invited
      ? { robots: { index: false }, ...(preview("Your crew is waiting", "Hop into the auto. Four friends, one steering wheel, one very wobbly jelly.")) }
      : preview("The Great Indian Auto Chaos", "One auto. Four friends. Zero coordination. Play free in your browser.", "/game/play")),
  };
}

const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);

async function Play({ searchParams }: Pick<PageProps<"/game/play">, "searchParams">) {
  const q = await searchParams;
  const room = text(q.room);
  let challenge: Challenge | null = null;
  const wanted = text(q.challenge);
  // An invite to a room comes first: the room already knows its challenge.
  if (wanted && !room) {
    challenge = await quietly(() => getChallenge(wanted), null);
    // The challenge page explains what is wrong with it.
    if (!challenge || !isPlayable(challenge) || !sameRules(challenge)) redirect(`/game/c/${encodeURIComponent(wanted)}`);
  }
  return (
    <GameApp
      road={text(q.road)?.toUpperCase() ?? null}
      place={challenge?.mapId ?? text(q.place)}
      invite={room?.toUpperCase().slice(0, 12) ?? null}
      dev={q.dev === "1"}
      challenge={challenge}
      campaign=""
      environment="day"
      learn={q.learn === "1"}
    />
  );
}

/** The address decides what opens, so the sky shows until it has been read. */
export default function PlayPage({ searchParams }: PageProps<"/game/play">) {
  return (
    <Suspense fallback={<div className="game-root" />}>
      <Play searchParams={searchParams} />
    </Suspense>
  );
}
