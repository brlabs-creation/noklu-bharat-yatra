"use client";

import type { Role } from "@auto-chaos/game-core";
import { me, useOnline } from "../online/store";
import { useGame } from "../store";
import { VERB } from "./Jobs";

const TIP: Record<Role, string> = {
  driver: "Yellow stripes mean a speed breaker. Brake before it, not on it.",
  navigator: "Only you can see far ahead. Mark the clear lane early.",
  jelly_master: "Go just before a bump. Get the next one too and it pays more.",
  chaos_manager: "Keep one shield for the last stretch. You will want it.",
};

/** Shown when someone is ready to play before the 3D scene is. The auto drives as far as parts have really arrived. */
export function Loading() {
  const loaded = useGame((s) => s.loaded);
  const mode = useGame((s) => s.mode);
  const online = useOnline((s) => me(s.room)?.role);
  const role = online || (mode === "all" || mode === "watch" ? null : mode);
  const done = Math.round(loaded * 100);
  return (
    <div className="absolute inset-0 flex flex-col justify-end overflow-hidden short:justify-between" role="status">
      <div className="safe anim-rise mx-auto mb-4 w-full max-w-xl short:mb-0">
        <p className="rounded-2xl border-4 border-ink bg-white px-4 py-2.5 text-center text-lg leading-snug font-semibold short:text-base">
          {role ? (
            <>
              <strong className="font-display text-pink-deep">{VERB[role]}:</strong> {TIP[role]}
            </>
          ) : (
            "Four jobs, one auto. Shout at each other nicely."
          )}
        </p>
      </div>
      <div className="relative h-44 border-t-[10px] border-[#e0b277] bg-[#6f7399] short:h-32">
        <div role="progressbar" aria-label="Loading" aria-valuenow={done} className="absolute inset-x-[max(1.25rem,6vw)] bottom-7 h-4 overflow-hidden rounded-full border-3 border-ink bg-white short:bottom-5">
          <div className="h-full origin-left bg-marigold transition-transform duration-300" style={{ transform: `scaleX(${loaded})` }} />
        </div>
        <div className="absolute inset-y-0 right-[max(7.5rem,22vw)] left-[max(0.5rem,3vw)]">
          <div className="h-full transition-transform duration-300 ease-out" style={{ transform: `translateX(${done}%)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/game/assets/images/auto-side.webp" alt="" width={176} height={176} className="absolute bottom-9 left-0 size-44 max-w-none short:bottom-7 short:size-32" />
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-1 text-center font-display text-base font-bold text-white short:bottom-0 short:text-sm">Loading the auto… {done}%</p>
      </div>
    </div>
  );
}
