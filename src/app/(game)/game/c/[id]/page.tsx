import { placeName } from "@auto-chaos/game-core";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, cache } from "react";
import { PlayLink, TrackView } from "@game/components/Track";
import { Scene, Sign } from "@game/components/Scene";
import { onDay, points, seconds } from "@game/lib/format";
import { funnyLine, loadCard } from "@game/server/card";
import { bestAttempts, sameRules } from "@game/server/challenges";
import { quietly } from "@game/server/site";

type Props = { params: Promise<{ id: string }> };
const load = cache((id: string) => quietly(() => loadCard(id), "away" as const));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const card = await load(id);
  const robots = { index: false };
  if (!card || card === "away") return { title: "Challenge · The Great Indian Auto Chaos", robots };
  const title = `Can your crew beat ${card.challenge.crewName}?`;
  const description = `${points(card.challenge.score)} points on one shared road. Four friends, one auto.`;
  const images = [{ url: `/game/c/${id}/card`, width: 1200, height: 630, alt: `${card.challenge.crewName}: ${points(card.challenge.score)} points` }];
  return { title, description, robots, openGraph: { title, description, images }, twitter: { card: "summary_large_image", title, description, images } };
}

const RESULT = { won: "won", lost: "lost", tied: "tied", void: "" } as const;

async function Challenge({ params }: Props) {
  const { id } = await params;
  const card = await load(id);
  if (!card || card === "away")
    return (
      <Scene art="lost">
        <Sign title={card ? "Challenges are not answering right now" : "No challenge here"} lead={card ? "Try the link again in a minute." : "The link may be cut off, or the challenge was taken down."}>
          <PlayLink entry="challenge_missing" className="btn btn-main w-full">
            Play anyway
          </PlayLink>
        </Sign>
      </Scene>
    );
  const { challenge: c } = card;
  const old = !sameRules(c);
  const over = c.status === "expired" || old;
  const tries = await quietly(() => bestAttempts(id), { count: 0, best: [] });
  const road = placeName(c.mapId);
  const plate = (
    <p className="plate w-full max-w-md landscape:w-auto landscape:min-w-72 short:min-w-0 short:py-0.5!">
      <span className="line-clamp-2 font-display text-xl leading-tight font-bold wrap-break-word short:text-base">{c.crewName}</span>
      <span className="block font-display text-6xl leading-none font-extrabold text-pink-deep tabular-nums short:text-4xl lg:text-7xl">{points(c.score)}</span>
      <span className="block text-sm leading-tight font-semibold">
        points in {seconds(c.durationMs)} · {road}
      </span>
    </p>
  );
  return (
    <Scene
      art="rival"
      place="challenge"
      below={
        <section className="bg-cream">
          <div className="truck-edge" />
          <div className="mx-auto grid max-w-5xl gap-x-12 gap-y-9 px-5 py-10 lg:grid-cols-2">
            {!over && (
              <section aria-labelledby="rules">
                <h2 id="rules" className="font-display text-2xl leading-tight font-bold">
                  How it works
                </h2>
                <ol className="mt-3 grid list-decimal gap-2.5 pl-6 marker:font-display marker:font-bold marker:text-pink-deep">
                  <li>One of you makes a room and shares its code. You need four players.</li>
                  <li>You get the same road, the same time and the same rules as {c.crewName}.</li>
                  <li>Score more than {points(c.score)} to win. A tie does not beat them.</li>
                  <li>If autopilot holds a seat for more than {c.maxAutopilotSeconds} seconds, the run does not count.</li>
                  <li>Try as often as you like until {onDay(c.expiresAt)}.</li>
                </ol>
              </section>
            )}
            <div>
              {tries.count > 0 && (
                <section aria-labelledby="tries">
                  <h2 id="tries" className="font-display text-2xl leading-tight font-bold">
                    {tries.count === 1 ? "One run so far" : `${tries.count} runs so far`}
                  </h2>
                  <ol className="mt-2">
                    {tries.best.map((a, i) => (
                      <li key={i} className="flex items-baseline justify-between gap-4 border-b-2 border-dashed border-ink/20 py-2">
                        <span className="min-w-0 truncate font-semibold">{a.crewName}</span>
                        <span className="shrink-0 tabular-nums">
                          <strong className="font-display text-xl">{points(a.score)}</strong> {RESULT[a.outcome]}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              <p className="mt-6 text-sm text-ink-soft">
                Scores are worked out by our server, not by the players&apos; phones. <Link href="/game/privacy" className="font-semibold underline underline-offset-2">What we store</Link>
              </p>
            </div>
          </div>
        </section>
      }
    >
      <TrackView name="challenge_opened" props={{ challenge_id: id }} />
      <Sign title={over ? `${c.crewName} set this one` : `Can your crew beat ${c.crewName}?`} lead={<span className="portrait:hidden">{funnyLine(card)}</span>}>
        <div className="grid justify-items-center gap-4 short:gap-2.5">
          <div className="contents landscape:hidden">{plate}</div>
          {over ? (
            <>
              <p className="w-full rounded-xl bg-ink px-4 py-3 font-semibold text-white">{old ? "The game has been updated since, so new scores cannot be compared with this one." : `This challenge ended on ${onDay(c.expiresAt)}.`}</p>
              <PlayLink entry="challenge_over" className="btn btn-main w-full">
                Set your own score
              </PlayLink>
            </>
          ) : (
            <PlayLink entry="challenge" href={`/game/play?challenge=${id}`} className="btn btn-main w-full">
              Beat this crew
            </PlayLink>
          )}
        </div>
      </Sign>
      <div className="absolute right-[7%] bottom-6 hidden landscape:block short:right-[9%] short:bottom-3">{plate}</div>
    </Scene>
  );
}

export default function ChallengePage({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-[#8fd8f7]" />}>
      <Challenge params={params} />
    </Suspense>
  );
}
