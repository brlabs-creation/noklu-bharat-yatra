"use client";

import { LOOKS, type Look } from "@auto-chaos/shared";
import { ChevronLeft, ChevronRight, Dices } from "lucide-react";
import { useRef, useState } from "react";
import { audio } from "../audio/engine";
import { identity } from "../identity";
import { useGame } from "../store";
import { JellyIcon } from "./JellyIcon";

const LOOK_NAME: Record<Look, string> = { none: "Plain", marigold: "Marigolds", cap: "Cap", shades: "Shades", bow: "Bow", party: "Party hat" };
const ARROW = "absolute top-1/2 grid size-12 -translate-y-1/2 cursor-pointer place-content-center rounded-full bg-white shadow-[0_4px_0_#120829] active:translate-y-[calc(-50%+3px)] active:shadow-none";

/** One large jelly. Arrows, a swipe, the small pictures or the dice change what it wears. */
export function JellyPicker() {
  const look = useGame((s) => s.look);
  // Only a new hat drops on. The one from last time is already there.
  const [changed, setChanged] = useState(false);
  const from = useRef<number | null>(null);
  const wear = (next: Look) => {
    identity.look = next;
    useGame.setState({ look: next });
    setChanged(true);
    audio.unlock();
    audio.tap();
  };
  const step = (by: number) => wear(LOOKS[(LOOKS.indexOf(look) + by + LOOKS.length) % LOOKS.length]!);
  const random = () => {
    const others = LOOKS.filter((l) => l !== look);
    wear(others[Math.floor(Math.random() * others.length)]!);
  };
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Your jelly</legend>
      <div
        className="relative h-52 touch-pan-y overflow-hidden rounded-[22px] border-4 border-ink bg-[#8fd8f7] has-focus-visible:outline-4 has-focus-visible:outline-pink landscape:h-80 short:h-68!"
        onPointerDown={(e) => (from.current = e.clientX)}
        onPointerUp={(e) => {
          const moved = from.current === null ? 0 : e.clientX - from.current;
          from.current = null;
          if (Math.abs(moved) > 32) step(moved < 0 ? 1 : -1);
        }}
        onPointerCancel={() => (from.current = null)}
      >
        <span className="absolute inset-x-0 bottom-0 h-[24%] border-t-4 border-ink bg-pink-deep" />
        <span key={look} className={`absolute inset-x-0 -bottom-[3%] mx-auto block aspect-square h-[112%] max-h-80 ${changed ? "squash" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/game/assets/images/me/body.webp" alt="" draggable={false} className="absolute inset-0 size-full" />
          {look !== "none" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/game/assets/images/me/${look}.webp`} alt="" draggable={false} className={`absolute inset-0 size-full ${changed ? "hat-drop" : ""}`} />
          )}
        </span>
        <button type="button" aria-label="Previous look" className={`${ARROW} left-2.5`} onClick={() => step(-1)}>
          <ChevronLeft aria-hidden="true" className="size-7" strokeWidth={3} />
        </button>
        <button type="button" aria-label="Next look" className={`${ARROW} right-2.5`} onClick={() => step(1)}>
          <ChevronRight aria-hidden="true" className="size-7" strokeWidth={3} />
        </button>
        <span className="absolute top-2.5 left-2.5 rounded-lg bg-ink px-2.5 py-0.5 font-display font-bold text-white">{LOOK_NAME[look]}</span>
        <button type="button" aria-label="Random look" className="absolute top-2 right-2.5 grid size-11 cursor-pointer place-content-center rounded-xl bg-white shadow-[0_4px_0_#120829] active:translate-y-0.75 active:shadow-none" onClick={random}>
          <Dices aria-hidden="true" className="size-6" />
        </button>
      </div>
      <div className="mt-2.5 grid grid-cols-6 gap-1.5 short:mt-1.5">
        {LOOKS.map((l) => (
          <label key={l} className="grid min-h-12 cursor-pointer place-items-center rounded-xl border-3 border-transparent bg-white/70 has-checked:border-pink has-checked:bg-white has-focus-visible:outline-4 has-focus-visible:outline-marigold short:min-h-10">
            <input type="radio" name="look" className="sr-only" checked={look === l} aria-label={LOOK_NAME[l]} onChange={() => wear(l)} />
            <JellyIcon role="jelly_master" look={l} className="size-8 short:size-6" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
