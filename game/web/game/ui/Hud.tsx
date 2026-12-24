"use client";

import { Menu, Pause, Volume2, VolumeX } from "lucide-react";
import { memo, useEffect } from "react";
import { DANGER, director } from "../director";
import { useGame, type Hud as HudState } from "../store";
import { useOnline } from "../online/store";
import { MomentLayer } from "./Moments";
import { CrewNotices } from "./NetStatus";
import { HeroFace, Rolling } from "./Painted";
import { OBJECTIVE_COPY } from "./copy";

const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** How much jelly is left. The strongest thing on the screen, because losing it ends the run. */
function JellyMeter({ stability }: { stability: number }) {
  const value = Math.round(stability);
  const low = stability < DANGER;
  return (
    <div className="jelly-meter" data-low={low || undefined}>
      <HeroFace mood={low ? "worried" : "happy"} className="relative z-10 -mr-4 size-12 short:size-10" />
      <div role="meter" aria-label="Jelly stability" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="jelly-tube">
        <div style={{ transform: `scaleX(${value / 100})`, background: low ? "var(--color-danger)" : value < 60 ? "#f08a00" : "#3fae3a" }} />
        <span aria-hidden="true">{low ? `Careful! ${value}%` : `Jelly ${value}%`}</span>
      </div>
    </div>
  );
}

/** The whole road along the top edge, with the dhaba at its end. */
function RoadStrip({ progress }: { progress: number }) {
  return (
    <div role="progressbar" aria-label="Distance to destination" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} className="road-strip">
      <div className="road-done" style={{ transform: `scaleX(${progress})` }} />
      <div className="absolute inset-y-0 left-0 w-[calc(100%-40px)]" style={{ transform: `translateX(${progress * 100}%)` }}>
        <svg viewBox="0 0 30 22" className="absolute -top-1 -left-2 h-5.5 w-7.5" aria-hidden="true">
          <path d="M3 17V8q0-5 6-5h9q3 0 4 4l1 4 4 2v4Z" fill="#ffe08a" stroke="#241547" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="9" cy="18" r="3.4" fill="#241547" />
          <circle cx="22" cy="18" r="3.4" fill="#241547" />
        </svg>
      </div>
      <svg viewBox="0 0 34 26" className="absolute -top-0.5 right-1 h-6.5 w-8.5" aria-hidden="true">
        <path d="M5 11h24v13H5Z" fill="#fff4df" stroke="#241547" strokeWidth="2.4" />
        <path d="M2 11 6 3h22l4 8Z" fill="#c2145c" stroke="#241547" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M14 24v-7h6v7Z" fill="#241547" />
      </svg>
    </div>
  );
}

/** Road signs at the two sides, shown only while the Navigator can still decide. The road between them stays clear. */
function RoutePrompt({ fork, mine }: { fork: NonNullable<HudState["fork"]>; mine: boolean }) {
  const sign = (side: "left" | "right") => {
    const risky = fork.risky === side;
    const chosen = fork.choice === side;
    return (
      <div className={`route-sign ${risky ? "bg-danger" : "bg-teal"} ${fork.choice && !chosen ? "opacity-45" : ""} ${chosen ? "outline-4 outline-white" : ""}`}>
        <span className="block font-display text-lg leading-tight font-extrabold short:text-base">
          {side === "left" ? "← " : ""}
          {risky ? "Risky" : "Safe"}
          {side === "right" ? " →" : ""}
        </span>
        <span className="block text-xs font-semibold">{risky ? "+150, more trouble" : "+75, quiet road"}</span>
      </div>
    );
  };
  return (
    <div className="under-score anim-pop w-[min(34rem,94vw)] short:w-[min(28rem,62vw)]">
      <p className="chip mx-auto w-fit text-sm">{fork.choice ? `Going ${fork.choice}` : mine ? `Choose a road: ${Math.max(0, fork.timeLeft).toFixed(0)}` : "Navigator is choosing"}</p>
      <div className="mt-1.5 flex justify-between">
        {sign("left")}
        {sign("right")}
      </div>
    </div>
  );
}

const Corner = memo(function Corner({ muted, online }: { muted: boolean; online: boolean }) {
  return (
    <div className="pointer-events-auto flex gap-2 portrait:flex-col portrait:gap-3">
      <button type="button" className="btn px-3! text-sm!" aria-pressed={muted} onClick={() => director.set({ muted: !muted })}>
        {muted ? <VolumeX aria-hidden="true" className="size-5" /> : <Volume2 aria-hidden="true" className="size-5" />}
        <span className="max-[1000px]:sr-only">{muted ? "Muted" : "Sound"}</span>
      </button>
      <button type="button" className="btn px-3! text-sm!" onClick={() => director.togglePause()}>
        {online ? <Menu aria-hidden="true" className="size-5" /> : <Pause aria-hidden="true" className="size-5" />}
        <span className="max-[1000px]:sr-only">{online ? "Menu" : "Pause"}</span>
      </button>
    </div>
  );
});

const DISTANCE_JOKE = (metres: number) => (metres < 120 ? "You could smell the chai." : metres < 500 ? "The chai is going cold." : "That is a long walk.");
export const fellShort = (metres: number) => `${metres.toLocaleString("en-IN")} m from the dhaba. ${DISTANCE_JOKE(metres)}`;

/** The last picture of the run. Nothing covers it at first, then one line. A tap goes on. */
function Ending({ reason, metresLeft }: { reason: string; metresLeft: number }) {
  useEffect(() => {
    const skip = (e: KeyboardEvent) => (e.code === "Enter" || e.code === "Space") && director.skipEnding();
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, []);
  return (
    <button type="button" aria-label="Skip to the results" className="absolute inset-0 cursor-pointer" onClick={() => director.skipEnding()}>
      <span className="ending-line" data-wait={reason === "jelly_ejected" || undefined}>
        <span className="block font-display text-3xl leading-tight font-extrabold short:text-2xl">{reason === "destination" ? "Pahunch gaye!" : reason === "time_up" ? "Out of time!" : "Jelly overboard!"}</span>
        {reason !== "destination" && <span className="block text-lg leading-snug font-semibold short:text-base">{fellShort(metresLeft)}</span>}
      </span>
    </button>
  );
}

export function Hud() {
  const hud = useGame((s) => s.hud);
  const mode = useGame((s) => s.mode);
  const muted = useGame((s) => s.muted);
  const ending = useGame((s) => s.ending);
  const waiting = useGame((s) => s.phase === "countdown");
  const online = useOnline((s) => s.link !== "off");
  const target = useOnline((s) => s.room?.challenge?.score);
  if (!hud) return null;
  if (ending)
    return (
      <>
        <MomentLayer />
        <Ending {...ending} />
      </>
    );
  const { objective: o } = hud;
  return (
    <>
      <MomentLayer />
      <RoadStrip progress={hud.progress} />
      <div className="hud-top pointer-events-none">
        <div className="hud-side">
          <div className="board hud-note">
            <p className={`font-display text-2xl leading-none font-extrabold tabular-nums ${hud.secondsLeft <= 10 ? "text-danger" : ""}`}>
              <span className="sr-only">Time left </span>
              {time(hud.secondsLeft)}
            </p>
            {/* A new key restarts the short swell when the number changes. */}
            <p key={o.done} className="goal mt-0.5 text-xs leading-tight font-semibold text-ink-soft">
              {o.complete ? "Crew goal done, +200" : `${o.done}/${o.target} ${o.name ?? OBJECTIVE_COPY[o.kind]}`}
            </p>
            {target !== undefined && <p className="mt-0.5 text-xs leading-tight font-bold text-pink-deep">{hud.score > target ? "You are ahead!" : `To beat: ${target.toLocaleString("en-IN")}`}</p>}
          </div>
          {online && (
            <div className={hud.fork ? "pt-16" : ""}>
              <CrewNotices />
            </div>
          )}
        </div>
        <Corner muted={muted} online={online} />
      </div>
      <div className="hud-centre pointer-events-none">
        <p className="on-scene font-display text-[2.75rem] leading-none font-extrabold max-[1000px]:text-[1.75rem] short:text-[1.75rem]">
          <Rolling label="Score" value={hud.score} />
        </p>
        <JellyMeter stability={hud.stability} />
      </div>
      {hud.fork ? (
        <RoutePrompt fork={hud.fork} mine={mode === "navigator" || mode === "all"} />
      ) : (
        mode === "navigator" &&
        !waiting &&
        hud.nextSplit !== null && (
          // Says why the two road buttons are resting.
          <p className="under-score chip text-sm tabular-nums">Split in {hud.nextSplit} m</p>
        )
      )}
    </>
  );
}
