"use client";

import { NAME_MAX, ROOM_CODE, cleanName, type Challenge } from "@auto-chaos/shared";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/engine";
import { identity } from "../identity";
import { online } from "../online/client";
import { useOnline } from "../online/store";
import { useGame } from "../store";
import { HowTo } from "./HowTo";
import { JellyPicker } from "./JellyPicker";
import { JOIN_ERROR } from "./netCopy";

/** Pasting the whole invite link into the code box also works. */
const toCode = (text: string) => (/[?&]room=([^&#]+)/i.exec(text)?.[1] ?? text).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

const FIELD = "min-h-12 w-full rounded-xl border-3 border-ink/20 bg-white px-3 text-lg font-semibold select-text placeholder:font-normal placeholder:text-ink-soft/70 focus:border-pink focus:outline-none";

/** The first screen: make a room, join one, or practise alone. An invite link puts joining first. */
export type Entry = { invite: string | null; challenge: Challenge | null; campaign: string; learn: boolean };

export function CrewMenu({ invite, challenge, campaign, learn, onPractice }: Entry & { onPractice: () => void }) {
  const joinError = useOnline((s) => s.joinError);
  const [name, setName] = useState(() => identity.name);
  const [lesson, setLesson] = useState(learn);
  const [code, setCode] = useState(() => toCode(invite ?? ""));
  const [short, setShort] = useState(false);
  const invited = invite !== null && ROOM_CODE.test(toCode(invite));
  const tried = useRef(false);

  // After a reload in the middle of a match, go straight back to the seat.
  useEffect(() => {
    if (tried.current || !invite || !online.hasSeat(toCode(invite))) return;
    tried.current = true;
    void online.join(toCode(invite), { name: identity.name, look: identity.look });
  }, [invite]);

  // "Got a code?" on the landing page leads straight to the code box.
  useEffect(() => {
    if (location.hash === "#code") document.getElementById("code")?.focus();
  }, []);

  const guest = () => {
    audio.unlock();
    identity.name = name;
    return { name: cleanName(name), look: useGame.getState().look };
  };
  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = ROOM_CODE.test(code);
    setShort(!ok);
    if (ok) void online.join(code, guest());
  };
  const error = short ? "A code has 6 letters and numbers." : joinError ? JOIN_ERROR[joinError] : null;

  const make = (
    <button type="button" className={`btn w-full ${invited ? "btn-ink" : "btn-main short:min-h-12"}`} onClick={() => void online.create(guest(), { ...(challenge ? { challenge: challenge.id } : {}), ...(campaign ? { campaign } : {}) })}>
      Make a room
    </button>
  );
  const enter = (
    <form className="grid gap-1" onSubmit={join} noValidate>
      <label htmlFor="code" className="font-semibold short:text-sm">
        {invited ? "Your friend's room" : "Got a code from a friend?"}
      </label>
      <div className="flex items-start gap-2.5">
        <input
          id="code"
          value={code}
          onChange={(e) => {
            setCode(toCode(e.target.value));
            setShort(false);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABC234"
          aria-invalid={error !== null}
          aria-describedby={error ? "join-error" : undefined}
          className={`${FIELD} font-display tracking-[0.16em] uppercase`}
        />
        <button type="submit" className={`btn shrink-0 ${invited ? "btn-main short:min-h-12" : "btn-ink"}`}>
          Join
        </button>
      </div>
    </form>
  );

  return (
    <div className="safe absolute inset-0 flex items-end justify-center landscape:items-center landscape:justify-end lg:pr-10!">
      <div className="board anim-rise grid max-h-full w-full max-w-md grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 overflow-y-auto p-4 landscape:max-w-3xl landscape:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] landscape:p-6 short:gap-x-4 short:p-3!">
        <JellyPicker />
        <div className="grid min-w-0 content-start gap-3 short:gap-2">
          <h1 className="font-display text-[2rem] leading-none font-extrabold text-pink-deep short:text-2xl">{invited ? "Your seat is waiting" : challenge ? `Beat ${challenge.crewName}` : "Get your crew"}</h1>
          {challenge && !invited && (
            <p className="-mt-1.5 leading-snug font-semibold text-ink-soft short:text-sm">
              {challenge.score.toLocaleString("en-IN")} points on the same road. You need all four friends.
            </p>
          )}
          <div className="grid gap-1">
            <label htmlFor="name" className="font-semibold short:text-sm">
              Your name
            </label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="nickname" placeholder="What friends call you" aria-describedby="privacy" className={FIELD} />
          </div>
          {invited ? enter : make}
          {error && (
            <p key={error} ref={(el) => el?.scrollIntoView({ block: "center" })} id="join-error" role="alert" className="rounded-xl bg-danger px-3 py-2 font-semibold text-white">
              {error}
            </p>
          )}
          {invited ? make : enter}
          <div className="mt-1 grid grid-cols-2 gap-2.5 short:mt-0">
            <button type="button" className="btn bg-white! px-2! short:min-h-11 short:text-base" onClick={onPractice}>
              Practise alone
            </button>
            <button type="button" className="btn bg-white! px-2! short:min-h-11 short:text-base" onClick={() => setLesson(true)}>
              How to play
            </button>
          </div>
          <p id="privacy" className="mt-1 text-sm leading-snug text-ink-soft short:text-xs">
            No account needed. Only your crew sees your name. <Link href="/game/privacy" className="font-semibold underline underline-offset-2">Privacy</Link>
          </p>
        </div>
        {lesson && <HowTo onClose={() => setLesson(false)} />}
      </div>
    </div>
  );
}
