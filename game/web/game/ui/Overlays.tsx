"use client";

import { CLASSIC_ID, ROLES, earnedAwards, placeById, type RunResult } from "@auto-chaos/game-core";
import { NET, type ResultStatus, type Verdict, type VoidReason } from "@auto-chaos/shared";
import { Check, Link as LinkIcon, MapPin, RotateCw, Smartphone, Swords } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@game/brand/brand";
import { ProductCard } from "@game/brand/ProductCard";
import { director } from "../director";
import { useGame, type Fault, type Quality, type Steering } from "../store";
import { online } from "../online/client";
import { me, useOnline } from "../online/store";
import { JellyIcon } from "./JellyIcon";
import { fellShort } from "./Hud";
import { Faces, HeroFace, PaintedSelect, PaintedSlider, PaintedSwitch, Rolling, Setting, type HeroMood } from "./Painted";
import { SharePanel } from "./SharePanel";
import { ROLE_COPY } from "./copy";
import { ACTION_ERROR } from "./netCopy";

/** The numbers are painted on the start gate. Here is only what this seat has to do. */
export function Countdown() {
  const n = useGame((s) => s.countdown);
  const mode = useGame((s) => s.mode);
  const role = mode === "all" || mode === "watch" ? null : ROLE_COPY[mode];
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 grid justify-items-center px-4 text-center portrait:bottom-[19%] short:bottom-3">
      <span className="sr-only" role="status">
        {n > 0 ? n : "Chalo!"}
      </span>
      {role && (
        <p className="board rounded-2xl! px-4 py-2 font-semibold short:max-w-[22rem] short:text-sm">
          <strong className="font-display">{role.name}:</strong> {role.job}
          <span className="hidden text-ink-soft pointer-fine:block">{role.keys}</span>
        </p>
      )}
    </div>
  );
}

function Panel({ label, children, wide = false, ...rest }: { label: string; children: React.ReactNode; wide?: boolean; onPointerDown?: () => void; onKeyDown?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div {...rest} className={`safe absolute inset-0 flex items-center justify-center ${wide ? "portrait:items-end landscape:justify-end lg:pr-12!" : "bg-ink/45"}`}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-label={label} className={`board anim-rise max-h-full w-full overflow-y-auto p-5 outline-none short:p-3.5 ${wide ? "max-w-lg scroll-pt-24 landscape:w-[60%] short:scroll-pt-16" : "pause-board max-w-sm short:max-w-xl"}`}>
        {children}
      </div>
    </div>
  );
}

export function PauseMenu() {
  const { muted, volume, calm, quality, steering } = useGame();
  const live = useOnline((s) => s.link !== "off");
  return (
    <Panel label={live ? "Menu" : "Paused"}>
      <h2 className="font-display text-3xl leading-none font-extrabold text-pink-deep">{live ? "The auto is still moving" : "Chai break"}</h2>
      <p className="mt-1 text-ink-soft">{live ? "Your crew needs you. An online run cannot be paused." : "The run is paused."}</p>
      <div className="mt-3 grid gap-2.5 short:grid-cols-2">
        <button type="button" className="btn btn-main short:min-h-12" onClick={() => (live ? director.togglePause() : director.resume())}>
          {live ? "Back to the auto" : "Keep going"}
        </button>
        <button type="button" className="btn btn-ink" onClick={() => (live ? director.leaveRoom() : director.toSeats())}>
          {live ? "Leave the crew" : "Change seats"}
        </button>
      </div>
      <div className="mt-3 grid gap-x-8 gap-y-1 short:mt-2.5 short:grid-cols-2">
        <Setting label="Volume">
          <PaintedSlider min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => director.set({ volume: Number(e.target.value), muted: Number(e.target.value) === 0 })} />
        </Setting>
        <Setting label="Less motion">
          <PaintedSwitch checked={calm} onChange={(e) => director.set({ calm: e.target.checked })} />
        </Setting>
        <Setting label="Steering">
          <PaintedSelect value={steering} onChange={(e) => director.set({ steering: e.target.value as Steering })}>
            <option value="slide">Slide pad</option>
            <option value="buttons">Left and Right</option>
          </PaintedSelect>
        </Setting>
        <Setting label="Graphics">
          <PaintedSelect value={quality} onChange={(e) => director.set({ quality: e.target.value as Quality })}>
            <option value="auto">Automatic</option>
            <option value="high">Best looking</option>
            <option value="medium">Balanced</option>
            <option value="low">Fastest</option>
          </PaintedSelect>
        </Setting>
      </div>
    </Panel>
  );
}

const HEADLINE: Record<RunResult["reason"], string> = { destination: "Pahunch gaye!", jelly_ejected: "Jelly overboard!", time_up: "Out of time!" };

type ResultMood = "arrived" | "fell" | "won" | "lost";
const FACE: Record<ResultMood, HeroMood> = { arrived: "happy", fell: "splat", won: "proud", lost: "sulky" };

const n = (value: number) => value.toLocaleString("en-IN");

const VOID_REASON: Record<VoidReason, string> = {
  expired: "The challenge had already ended when this run started.",
  cancelled: "The challenge was taken down.",
  rules_changed: "The game was updated in between.",
  wrong_road: "This was a different road.",
  autopilot: "Autopilot held a seat for too long. All four seats need a person.",
  same_match: "This is the run you are trying to beat.",
};

/** How this run compares, as decided by the server. */
function verdict({ outcome, crewName, score, scoreDelta, why }: NonNullable<Verdict["versus"]>): [string, string] {
  const gap = n(Math.abs(scoreDelta));
  return {
    won: [`You beat ${crewName}!`, `${gap} points more than their ${n(score)}.`],
    lost: [`${crewName} still leads`, `${gap} short of their ${n(score)}.`],
    tied: [`Dead level with ${crewName}`, `You both have ${n(score)}. A tie does not beat them.`],
    void: ["This run does not count", why ? VOID_REASON[why] : ""],
  }[outcome] as [string, string];
}

/** Turns this result into a link. Nothing is shared until someone presses a button. */
function Challenge({ arrived }: { arrived: boolean }) {
  const room = useOnline((s) => s.room);
  const actionError = useOnline((s) => s.actionError);
  const [busy, setBusy] = useState(false);
  if (!room?.saved) return null;
  if (room.madeChallenge) return <SharePanel id={room.madeChallenge} crewName={room.crewName} type={resultType(room.saved)} />;
  const { saved } = room;
  if (saved.state === "saving")
    return (
      <p role="status" className="mt-3 text-center text-sm font-semibold text-ink-soft">
        Saving your score…
      </p>
    );
  if (saved.validation !== "valid")
    return <p className="mt-3 text-center text-sm font-semibold text-ink-soft">{ACTION_ERROR.not_counted}</p>;
  return (
    <div className="mt-3 short:mt-2">
      {arrived && <p className="mb-2 text-center font-semibold short:hidden">{BRAND.copy.results}</p>}
      <button
        type="button"
        className="btn btn-main w-full short:min-h-12"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await online.ask("make_challenge");
          setBusy(false);
        }}
      >
        <Swords aria-hidden="true" className="size-6" />
        {busy ? "Making the link…" : "Challenge another crew"}
      </button>
      {actionError && (
        <p role="alert" className="mt-2.5 rounded-xl bg-danger px-3 py-1.5 font-semibold text-white">
          {ACTION_ERROR[actionError]}
        </p>
      )}
    </div>
  );
}
const resultType = (saved: ResultStatus) => {
  const outcome = saved.state === "saved" ? saved.versus?.outcome : undefined;
  return outcome && outcome !== "void" ? outcome : "first";
};

/** Online, another run needs everyone who is still here. */
function CrewAgain() {
  const room = useOnline((s) => s.room);
  const here = room?.crew.filter((p) => p.status !== "gone") ?? [];
  const mine = me(room)?.ready ?? false;
  const missing = here.length < NET.crewSize && !room?.autofill;
  // Until there is something to share, going again is the next thing to do.
  const main = room?.saved?.state === "saved" && room.saved.validation !== "valid";
  return (
    <div className="mt-3 grid grid-cols-2 gap-2.5 short:mt-2">
      <button type="button" className={`btn ${main ? "btn-main short:min-h-12" : "btn-ink"}`} disabled={mine} onClick={() => void online.ask("again")}>
        {mine ? <Check aria-hidden="true" className="size-6" /> : null}
        {mine ? "You are in" : "Go again"}
      </button>
      <button type="button" className="btn bg-white!" onClick={() => director.leaveRoom()}>
        Leave the crew
      </button>
      <p className={`col-span-2 text-center text-sm font-semibold text-ink-soft ${missing ? "" : "sr-only"}`} role="status">
        {here.filter((p) => p.ready).length} of {here.length} want {room?.challenge ? "another try" : "another road"}.{missing && " You will need a new friend for the empty seat, or autopilot."}
      </p>
    </div>
  );
}

export function Results({ result }: { result: RunResult }) {
  const live = useOnline((s) => s.link !== "off");
  const crew = useOnline((s) => s.room?.crew);
  const saved = useOnline((s) => s.room?.saved);
  const versus = live && saved?.state === "saved" ? saved.versus : null;
  const newBest = useGame((s) => s.newBest);
  const metresLeft = useGame((s) => s.metresLeft);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  /** One tap anywhere, or any key, finishes every animation. */
  const [skipped, setSkipped] = useState(false);
  const skip = () => setSkipped(true);

  const fate =
    result.reason === "destination" ? `You reached the dhaba.${result.intact ? " Jelly intact, +500." : ` ${result.stability}% of the jelly did too.`}` : result.reason === "jelly_ejected" ? `${versus ? "Jelly overboard, " : ""}${fellShort(metresLeft)}` : `The dhaba closed ${n(metresLeft)} m ahead of you.`;
  const counts = versus && versus.outcome !== "void";
  const mood: ResultMood = counts ? (versus.outcome === "won" ? "won" : "lost") : result.reason === "destination" ? "arrived" : "fell";
  const [title, compared] = versus ? verdict(versus) : [HEADLINE[result.reason], ""];
  const s = result.stats;
  const facts: [string, string | number][] = [
    ["Time", `${(result.durationMs / 1000).toFixed(0)} s`],
    ["Drops", s.drops],
    ["Bumps", s.majorHits + s.minorHits],
    ["Jelly left", `${result.stability}%`],
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/game/play?road=${result.seed}${result.mapId === CLASSIC_ID ? "" : `&place=${result.mapId}`}`);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };
  const faces = ROLES.map((role) => {
    const seat = crew?.find((p) => p.role === role);
    if (!live) return { role, name: ROLE_COPY[role].name, lit: true };
    return { role, look: seat?.look, name: seat?.name ?? "Autopilot", lit: Boolean(seat?.ready && seat.status !== "gone"), note: seat?.status === "gone" ? "left" : seat?.ready ? "wants to go again" : "has not decided" };
  });
  return (
    <Panel label="Results" wide onPointerDown={skip} onKeyDown={skip}>
      {/* Stays in place while the rest scrolls, so the outcome and the score are always in sight. */}
      <div data-mood={mood} data-outcome={versus?.outcome} className="result-head sticky -top-5 z-10 -mx-5 -mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-4 pb-4 short:-top-3.5 short:-mx-3.5 short:-mt-3.5 short:px-3.5 short:pt-2 short:pb-2.5">
        <HeroFace key={mood} mood={FACE[mood]} className={`size-16 max-[480px]:size-12 short:size-10 ${skipped ? "" : "anim-pop"}`} />
        <h2 className="min-w-0 flex-1 font-display text-3xl leading-none font-extrabold break-words max-[480px]:text-2xl short:text-2xl">{title}</h2>
        <p className="text-right">
          {newBest && <span className="block font-display text-sm font-bold text-[#ffe08a]">New best!</span>}
          <span className="font-display text-5xl leading-none font-extrabold max-[480px]:text-4xl short:text-4xl">
            <Rolling label="Score" value={result.score} from={0} ms={900} least={1} skip={skipped} />
          </span>
        </p>
        <p className="w-full leading-snug short:text-sm short:leading-tight">
          {compared} {fate}
        </p>
      </div>
      <dl className="mt-2 grid grid-cols-4 gap-2 text-center short:mt-1.5">
        {facts.map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse">
            <dt className="text-xs leading-tight font-semibold text-ink-soft">{k}</dt>
            <dd className="font-display text-xl leading-tight font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 short:mt-2 short:grid-cols-2 short:gap-2">
        {earnedAwards(result).map((a) => (
          <div key={a.title} className="award short:py-1.5" data-roast={a.roast || undefined}>
            <JellyIcon role={a.role} className="size-10 short:size-8" />
            <p className="min-w-0">
              <strong className="block font-display text-base leading-tight font-extrabold">{a.title}</strong>
              <span className="block text-sm leading-tight text-ink-soft">{a.detail}</span>
            </p>
          </div>
        ))}
      </div>
      <PlaceLine result={result} />
      {live && <Challenge arrived={result.reason === "destination"} />}
      <div className="mt-3 short:mt-2">
        <Faces faces={faces} />
      </div>
      {live ? <CrewAgain /> : <div className="mt-3 grid grid-cols-2 gap-x-2.5 gap-y-3 short:mt-2.5 short:grid-cols-4 short:gap-x-2">
        <button type="button" className="btn btn-main col-span-2 short:col-span-1 short:min-h-12 short:px-1 short:text-sm" onClick={() => director.again(false)}>
          New road
        </button>
        <button type="button" className="btn btn-ink short:px-1 short:text-sm" onClick={() => director.again(true)}>
          Same road
        </button>
        <button type="button" className="btn btn-ink short:px-1 short:text-sm" onClick={() => director.toSeats()}>
          Change seats
        </button>
        <button type="button" className="btn col-span-2 bg-white! short:col-span-1 short:px-1 short:text-sm" onClick={copy}>
          {copied === "yes" ? <Check aria-hidden="true" className="size-5" /> : <LinkIcon aria-hidden="true" className="size-5" />}
          <span role="status">{copied === "yes" ? "Link copied" : copied === "failed" ? `Road ${result.seed}` : "Copy link"}</span>
        </button>
      </div>}
      <ProductCard className="mt-3" />
    </Panel>
  );
}

/** Where the run went, whether the job of that place is done, and a new stamp in the passport. */
function PlaceLine({ result }: { result: RunResult }) {
  const newStamp = useGame((s) => s.newStamp);
  if (result.mapId === CLASSIC_ID) return null;
  const { cityName, missions } = placeById(result.mapId);
  return (
    <p className="mt-3 flex items-center gap-2.5 rounded-xl bg-ink px-3 py-1.5 leading-snug text-white short:mt-2 short:text-sm">
      <MapPin aria-hidden="true" className="size-5 shrink-0 text-marigold" />
      <span className="min-w-0 flex-1">
        <strong className="font-display text-marigold">{cityName}.</strong> {missions[0]!.name}: {result.objectiveDone ? "done!" : "still to do."}
      </span>
      {newStamp && <span className="stamp shrink-0 rounded-lg border-3 border-[#8be0d8] px-1.5 font-display text-sm font-extrabold text-[#8be0d8] uppercase">New stamp</span>}
    </p>
  );
}

export function RotatePrompt({ onStay }: { onStay: () => void }) {
  const live = useOnline((s) => s.link !== "off");
  const covered = useOnline((s) => me(s.room)?.autopilot ?? false);
  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-ink p-8 text-center text-white" role="dialog" aria-label="Turn your phone">
      <Smartphone aria-hidden="true" className="anim-tilt size-24 text-marigold" strokeWidth={1.6} />
      <h2 className="font-display text-3xl leading-tight font-extrabold">Turn your phone sideways</h2>
      <p className="max-w-xs text-lg">You see much more of the road that way. {live ? "Hurry, your crew is already moving." : "The run is waiting for you."}</p>
      {covered && (
        <p role="status" className="chip">
          Autopilot is holding your seat
        </p>
      )}
      <button type="button" className="btn mt-2" onClick={onStay}>
        Play upright anyway
      </button>
    </div>
  );
}

const FAULTS: Record<Fault, [string, string]> = {
  unsupported: ["This browser cannot show 3D", "The game needs WebGL 2. Update your browser, turn on hardware acceleration, or try Chrome, Edge, Firefox or Safari on another device."],
  context_lost: ["The graphics stopped", "Your device paused the 3D view. It usually comes back by itself. If not, reload the page."],
  load_failed: ["The auto did not load", "Check your connection, then try again."],
};

export function FaultScreen({ fault }: { fault: Fault }) {
  const [title, text] = FAULTS[fault];
  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-ink p-8 text-center text-white" role="alert">
      <JellyIcon role="driver" className="size-20" />
      <h2 className="font-display text-3xl leading-tight font-extrabold">{title}</h2>
      <p className="max-w-md text-lg">{text}</p>
      {fault === "unsupported" ? (
        <Link href="/game" className="btn mt-2">
          Back to the start
        </Link>
      ) : (
        <button type="button" className="btn mt-2" onClick={() => location.reload()}>
          <RotateCw aria-hidden="true" className="size-5" />
          Reload
        </button>
      )}
    </div>
  );
}
