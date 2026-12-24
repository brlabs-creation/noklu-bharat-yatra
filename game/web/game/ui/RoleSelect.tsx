"use client";

import { ROLES } from "@auto-chaos/game-core";
import { useState } from "react";
import { audio } from "../audio/engine";
import { director } from "../director";
import { usePassport } from "../india/passport";
import { useGame, type SeatMode } from "../store";
import { Destination } from "./Destination";
import { JobCard, VERB } from "./Jobs";
import { JellyIcon } from "./JellyIcon";
import { ROLE_COPY } from "./copy";
import { goLandscape } from "./screen";

export function RoleSelect({ dev, onBack }: { dev: boolean; onBack: () => void }) {
  const [mode, setMode] = useState<SeatMode>(() => useGame.getState().mode);
  const place = useGame((s) => s.place);
  const best = usePassport()[place]?.best ?? 0;
  const choose = (m: SeatMode) => {
    audio.unlock();
    audio.tap();
    setMode(m);
  };
  const option = (m: SeatMode, name: string, detail: string, icon: React.ReactNode, color: string, verb?: string) => (
    <label
      key={m}
      className="flex cursor-pointer items-center gap-3 rounded-2xl border-3 border-transparent bg-white/70 p-2 transition-colors has-checked:border-(--role) has-checked:bg-white has-focus-visible:outline-4 has-focus-visible:outline-marigold short:gap-2 short:p-1.5"
      style={{ "--role": color } as React.CSSProperties}
    >
      <input type="radio" name="seat" className="sr-only" checked={mode === m} onChange={() => choose(m)} />
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg leading-tight font-bold short:text-base">{name}</span>
        <span className="block text-sm leading-snug text-ink-soft short:text-xs">{detail}</span>
      </span>
      {verb && <span className="shrink-0 rounded-lg bg-ink px-2.5 py-0.5 font-display font-bold text-white short:text-sm">{verb}</span>}
    </label>
  );

  return (
    <div className="safe absolute inset-0 flex items-end justify-center landscape:items-center landscape:justify-end lg:pr-10!">
      <form
        className="board anim-rise grid max-h-full w-full max-w-md grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 overflow-y-auto p-4 landscape:max-w-3xl landscape:grid-cols-2 landscape:p-6 short:gap-x-4 short:p-3!"
        onSubmit={(e) => {
          e.preventDefault();
          void goLandscape();
          director.start(mode);
        }}
      >
        <div>
          <h1 className="font-display text-[2rem] leading-none font-extrabold text-pink-deep short:text-2xl">Pick your seat</h1>
          <p className="mt-1 mb-2.5 text-ink-soft short:mb-1.5 short:text-sm">Autopilot takes the seats you leave empty.</p>
          <fieldset className="grid gap-1.5 short:gap-1">
            <legend className="sr-only">Seat</legend>
            {ROLES.map((r) => option(r, ROLE_COPY[r].name, ROLE_COPY[r].brief, <JellyIcon role={r} className="size-11 short:size-8" />, ROLE_COPY[r].color, VERB[r]))}
            {option("all", "All four seats", "One keyboard, or friends sharing a screen", <span className="grid size-11 shrink-0 grid-cols-2 short:size-8">{ROLES.map((r) => <JellyIcon key={r} role={r} className="size-5.5 short:size-4" />)}</span>, "var(--color-pink)")}
            {dev && option("watch", "Watch", "Developer: autopilot plays every seat.", <span className="size-11 shrink-0 rounded-full bg-ink short:size-8" />, "var(--color-ink)")}
          </fieldset>
        </div>
        <div className="flex min-w-0 flex-col justify-end gap-3 landscape:justify-between short:gap-2">
          {mode !== "all" && mode !== "watch" ? <JobCard key={mode} role={mode} /> : <p className="rounded-2xl border-4 border-ink bg-white p-3 font-semibold">Total chaos: every control at once. Share the keyboard and blame each other.</p>}
          <Destination room={null} />
          <div className="grid gap-2.5 short:sticky short:-bottom-3 short:bg-cream short:pb-1.5">
            {best > 0 && <p className="text-center text-sm font-semibold text-ink-soft">Your best here: {best.toLocaleString("en-IN")}</p>}
            <button type="submit" className="btn btn-main w-full short:min-h-12">
              Start the auto
            </button>
            <button type="button" className="btn w-full bg-white! short:min-h-11" onClick={onBack}>
              Play with friends instead
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
