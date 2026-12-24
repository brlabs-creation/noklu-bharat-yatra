"use client";

import { ROLES, type Role } from "@auto-chaos/game-core";
import { CREW_NAME_MAX, NET } from "@auto-chaos/shared";
import { Check, Crown, Pencil, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/engine";
import { director } from "../director";
import { online } from "../online/client";
import { HowTo } from "./HowTo";
import { useGame } from "../store";
import { me, useOnline, type CrewMember, type Room } from "../online/store";
import { Destination } from "./Destination";
import { JellyIcon } from "./JellyIcon";
import { JobCard, VERB } from "./Jobs";
import { PingChip, useSecondsLeft } from "./NetStatus";
import { ROLE_COPY } from "./copy";
import { ACTION_ERROR } from "./netCopy";
import { goLandscape } from "./screen";

function InviteButton({ code, main }: { code: string; main: boolean }) {
  const [note, setNote] = useState("");
  const invite = async () => {
    const url = `${location.origin}/game/play?room=${code}`;
    try {
      if (matchMedia("(pointer: coarse)").matches && navigator.share) await navigator.share({ title: "The Great Indian Auto Chaos", text: `Get in the auto! Room ${code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setNote("Link copied");
      }
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError") setNote("Read out the code");
    }
  };
  return (
    <button type="button" className={`btn shrink-0 ${main ? "btn-main short:min-h-12" : "btn-ink px-3.5!"}`} onClick={invite}>
      {note === "Link copied" ? <Check aria-hidden="true" className="size-5" /> : <Share2 aria-hidden="true" className="size-5" />}
      <span role="status">{note || "Invite"}</span>
    </button>
  );
}

/** The host names the crew. The name goes on challenge links, so everyone is told that. */
function CrewName({ name, host }: { name: string; host: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (!host || draft === null)
    return (
      <div className="order-1 flex w-full min-w-0 items-center justify-between gap-2 short:order-none short:w-0 short:flex-1">
        <p className="line-clamp-2 min-w-0 font-display text-xl leading-tight font-bold wrap-break-word short:text-base short:leading-none">
          <span className="sr-only">Crew name: </span>
          {name}
        </p>
        {host && (
          <button type="button" className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-2 text-sm short:-mx-1 short:px-0 font-semibold underline underline-offset-4" onClick={() => setDraft(name)}>
            <Pencil aria-hidden="true" className="size-4" />
            <span className="short:sr-only">Rename crew</span>
          </button>
        )}
      </div>
    );
  return (
    <form
      className="order-1 grid w-full gap-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (draft.trim() === name || !draft.trim() || (await online.ask("crew_name", { name: draft }))) setDraft(null);
      }}
    >
      <label htmlFor="crew" className="text-sm font-semibold">
        Crew name. Everyone who opens your challenge will see it.
      </label>
      <div className="flex gap-2">
        <input id="crew" autoFocus value={draft} maxLength={CREW_NAME_MAX} autoComplete="off" onChange={(e) => setDraft(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border-3 border-ink/20 bg-white px-3 text-lg font-semibold select-text focus:border-pink focus:outline-none" />
        <button type="submit" className="btn btn-ink shrink-0">
          Save
        </button>
      </div>
    </form>
  );
}

function AwayLabel({ until }: { until: number }) {
  return <>Reconnecting, {useSecondsLeft(until, true)} s</>;
}

function Seat({ role, who, mine, canFree, autopilot }: { role: Role; who: CrewMember | undefined; mine: boolean; canFree: boolean; autopilot: boolean }) {
  const copy = ROLE_COPY[role];
  const taken = who !== undefined && !mine;
  return (
    <li className="relative">
      <button
        type="button"
        disabled={taken}
        aria-pressed={mine}
        onClick={() => {
          audio.unlock();
          audio.tap();
          void online.ask(mine ? "release_role" : "claim_role", mine ? {} : { role });
        }}
        className={`flex size-full items-center gap-2.5 rounded-2xl border-3 p-2 text-left transition-colors short:gap-2 short:p-1.5 tiny:gap-1.5 ${mine ? "border-(--role) bg-white" : taken ? "border-transparent bg-ink/8" : "cursor-pointer border-dashed border-ink/30 bg-white/60 hover:bg-white"}`}
        style={{ "--role": copy.color } as React.CSSProperties}
      >
        <JellyIcon role={role} look={who?.look} className={`size-11 short:size-9 tiny:size-7 ${who ? "" : "opacity-55"}`} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-tight font-bold short:text-base tiny:text-sm">{copy.name}</span>
          <span className="block text-sm leading-tight wrap-break-word text-ink-soft">{!who ? (autopilot ? "Autopilot" : "Free seat") : who.status === "away" ? <AwayLabel until={who.graceEndsAt} /> : `${who.name}${mine ? " (you)" : ""}`}</span>
        </span>
        {who?.ready ? (
          <span className="stamp mr-1 shrink-0 rounded-lg border-4 border-teal px-2 font-display text-lg leading-tight font-extrabold text-teal uppercase short:border-3 short:px-1.5 short:text-sm tiny:mr-0 tiny:border-2 tiny:px-1 tiny:text-xs">Ready</span>
        ) : (
          <span className={`shrink-0 rounded-lg bg-ink px-2.5 py-0.5 font-display font-bold text-white short:px-2 short:text-sm tiny:hidden ${canFree && taken ? "mr-9" : ""}`}>{VERB[role]}</span>
        )}
      </button>
      {canFree && taken && !who.ready && (
        <button type="button" aria-label={`Free the ${copy.name} seat`} className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 cursor-pointer place-content-center rounded-full text-ink-soft hover:bg-white" onClick={() => void online.ask("assign_role", { playerId: who.id, role: null })}>
          <X aria-hidden="true" className="size-5" />
        </button>
      )}
    </li>
  );
}

/** The auto, parked. Whoever takes a seat drops into it. With everyone ready the headlight goes on. */
function ParkedAuto({ room }: { room: Room }) {
  const set = room.phase === "ready";
  return (
    <div className="relative mx-auto aspect-4/3 h-full max-h-full max-w-full landscape:h-auto landscape:w-full" aria-hidden="true">
      {set && (
        <svg viewBox="0 0 1000 750" className="anim-pop absolute inset-0 size-full origin-[25%_70%] overflow-visible">
          <path d="M262 500-760 400V760L262 570Z" fill="#ffe9a8" opacity="0.85" />
        </svg>
      )}
      <span className="absolute right-[10%] bottom-[4%] left-[14%] h-[13%] rounded-[50%] bg-ink/45" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/game/assets/images/lobby/auto.webp" alt="" className="absolute inset-0 size-full" />
      {ROLES.map((role) => {
        const who = room.crew.find((p) => p.role === role);
        // eslint-disable-next-line @next/next/no-img-element
        return who && <img key={`${role}${who.id}`} src={`/game/assets/images/lobby/${role}-${who.look}.webp`} alt="" className={`drop-in absolute inset-0 size-full ${who.status === "away" ? "opacity-40" : ""}`} />;
      })}
    </div>
  );
}

function statusLine(room: Room, mine: CrewMember | undefined): string {
  const here = room.crew.length;
  const host = room.crew.find((p) => p.id === room.hostId);
  const filled = room.autofill && here >= NET.minCrew;
  if (here < NET.crewSize && !filled) return `${here} of ${NET.crewSize} here. Share the code to fill the auto.`;
  if (!mine?.role) return "Pick a seat to get going.";
  if (!mine.ready) return filled ? "Autopilot fills in. Say when you are ready." : "Everyone is here. Say when you are ready.";
  if (room.phase === "ready") return room.hostId === room.meId ? "All set. Start when you like." : `All set. Waiting for ${host?.name ?? "the host"} to start.`;
  const slow = room.crew.filter((p) => !p.ready).map((p) => p.name);
  return `Waiting for ${slow.join(" and ")}.`;
}

/** The waiting room. Everything on it comes from the server, so all four players see the same thing. */
export function Lobby({ room }: { room: Room }) {
  const actionError = useOnline((s) => s.actionError);
  // Nobody can say they are ready before their own screen can show the road.
  const loaded = useGame((s) => (s.ready ? 1 : s.loaded));
  const mine = me(room);
  const [lesson, setLesson] = useState(false);
  const host = room.hostId === room.meId;
  const standing = room.crew.filter((p) => !p.role);
  const short = room.crew.length >= NET.minCrew && room.crew.length < NET.crewSize;
  // The one thing to do next: call friends, say you are ready, or start.
  const next = host && room.crew.length === 1 ? "invite" : !mine?.ready ? "ready" : host ? "start" : "wait";
  const here = useRef(room.crew.length);
  useEffect(() => {
    if (room.crew.length > here.current) audio.horn();
    here.current = room.crew.length;
  }, [room.crew.length]);
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#8fd8f7]">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[24%] border-b-[10px] border-[#e0b277] bg-teal landscape:h-[62%]">
        <div className="absolute inset-x-0 bottom-0 h-[34%] border-t-8 border-marigold bg-pink-deep" />
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[76%] bg-[#6f7399] landscape:h-[38%]" />
      <div className="safe relative grid size-full grid-rows-[minmax(7rem,28%)_minmax(0,1fr)] gap-2 landscape:grid-cols-[minmax(0,41%)_minmax(0,1fr)] landscape:grid-rows-1 landscape:gap-4 lg:gap-10 lg:px-10!">
        <div className="flex min-h-0 flex-col justify-center gap-3">
          <div className="min-h-0 flex-1 landscape:flex-none">
            <ParkedAuto room={room} />
          </div>
          {mine?.role && <JobCard key={mine.role} role={mine.role} look={mine.look} className="anim-rise hidden landscape:flex" />}
        </div>
        <section aria-label="Crew room" className="board anim-rise grid max-h-full w-full max-w-xl grid-cols-[minmax(0,1fr)] content-start gap-2.5 self-end justify-self-center overflow-y-auto p-4 landscape:self-center landscape:p-5 short:gap-2 short:p-3!">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <div>
              <h1 className="text-sm leading-none font-semibold text-ink-soft">Room code</h1>
              <p className="font-display text-4xl leading-none font-extrabold tracking-[0.12em] text-pink-deep select-text short:text-3xl short:max-[720px]:text-2xl">{room.code}</p>
            </div>
            <CrewName name={room.crewName} host={host} />
            <InviteButton code={room.code} main={next === "invite"} />
          </div>

          {room.challenge && (
            <p className="rounded-xl bg-ink px-3 py-2 leading-snug font-semibold text-white short:py-1 short:text-sm">
              Beat {room.challenge.crewName}: <span className="font-display text-lg font-extrabold text-marigold short:text-base">{room.challenge.score.toLocaleString("en-IN")}</span> points. Same road, same rules, all four seats.
            </p>
          )}

          <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5 short:grid-cols-2" aria-label="Seats">
            {ROLES.map((role) => {
              const who = room.crew.find((p) => p.role === role);
              return <Seat key={role} role={role} who={who} mine={who !== undefined && who.id === room.meId} canFree={host} autopilot={short && room.autofill} />;
            })}
          </ul>

          {standing.length > 0 && (
            <p className="text-sm font-semibold text-ink-soft">
              Still choosing: {standing.map((p) => (p.id === room.meId ? "you" : p.name)).join(", ")}
            </p>
          )}
          <p role="status" className={actionError ? "rounded-xl bg-danger px-3 py-1.5 font-semibold text-white" : "font-semibold"}>
            {actionError ? ACTION_ERROR[actionError] : statusLine(room, mine)}
          </p>

          <Destination room={room} />
          {mine?.role && <JobCard key={mine.role} role={mine.role} look={mine.look} className="landscape:hidden" />}

          {short &&
            (room.challenge ? (
              <p className="text-sm font-semibold text-ink-soft">A challenge needs a person in all four seats.</p>
            ) : host ? (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-ink/8 px-3 py-1.5 leading-tight font-semibold">
                <input type="checkbox" checked={room.autofill} className="size-6 shrink-0 accent-pink-deep" onChange={(e) => void online.ask("autofill", { on: e.target.checked })} />
                <span>
                  Fill empty seats with autopilot
                  <span className="block text-sm text-ink-soft">This run cannot become a challenge.</span>
                </span>
              </label>
            ) : (
              room.autofill && <p className="text-sm font-semibold text-ink-soft">Autopilot joins in, so this run cannot become a challenge.</p>
            ))}

          <p className="hidden text-sm font-semibold text-ink-soft pointer-coarse:portrait:block">Turn your phone sideways before the start. You see more road that way.</p>
          <div className={`sticky -bottom-4 z-10 -mx-4 grid gap-2.5 bg-cream px-4 pt-1.5 pb-3 landscape:-bottom-5 landscape:-mx-5 landscape:px-5 short:-bottom-3! short:-mx-3! short:px-3! short:pt-1 short:pb-2.5 ${host ? "grid-cols-2" : ""}`}>
            <button
              type="button"
              className={`btn ${next === "ready" ? "btn-main short:min-h-12" : "bg-white!"}`}
              disabled={!mine?.role || (loaded < 1 && !mine.ready)}
              onClick={() => {
                void goLandscape();
                void online.ask("ready", { ready: !mine?.ready });
              }}
            >
              {mine?.ready ? "Not ready" : loaded < 1 && mine?.role ? `Loading ${Math.round(loaded * 100)}%` : "I am ready"}
            </button>
            {host && (
              <button type="button" className={`btn ${next === "start" ? "btn-main px-2! portrait:text-xl short:min-h-12" : "btn-ink"}`} disabled={room.phase !== "ready"} onClick={() => void online.ask("start")}>
                Start the auto
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-1.5 text-sm">
            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-ink-soft">
              <Crown aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{host ? "Host: you" : `Host: ${room.crew.find((p) => p.id === room.hostId)?.name ?? "nobody"}`}</span>
            </span>
            <PingChip />
            <button type="button" className="min-h-11 shrink-0 cursor-pointer px-1 font-semibold whitespace-nowrap underline underline-offset-4" onClick={() => setLesson(true)}>
              How to play
            </button>
            <button type="button" className="min-h-11 cursor-pointer px-2 font-semibold underline underline-offset-4" onClick={() => director.leaveRoom()}>
              Leave
            </button>
          </div>
        </section>
      </div>
      {lesson && <HowTo first={mine?.role || "driver"} onClose={() => setLesson(false)} />}
    </div>
  );
}
