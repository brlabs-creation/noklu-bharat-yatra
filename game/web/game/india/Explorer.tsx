"use client";

import { PLACES, STATES, placeById, type Place } from "@auto-chaos/game-core";
import { Dices, Flag, Pause, Play, Search, Stamp } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { track } from "@game/lib/track";
import { IndiaMap, type Mode } from "./IndiaMap";
import { STATE_COLORS } from "./geo";
import { JOURNEY, PLANNED } from "./journey";
import { MOODS } from "./moods";
import { usePassport } from "./passport";
import { placePicture } from "./picture";

export const DIFFICULTY = ["", "Easy going", "Bumpy", "Total chaos"] as const;
const CITIES = PLACES.slice(1);

/** A level from 1 to 3 as little jelly moulds, and in words. */
function Level({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      <span aria-hidden="true" className="flex gap-0.5">
        {[1, 2, 3].map((n) => (
          <svg key={n} viewBox="0 0 20 18" className="h-4">
            <path d="M3 15C3 6 5 2 10 2s7 4 7 13Z" fill={n <= level ? "#ff7a2f" : "transparent"} stroke="#241547" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        ))}
      </span>
      {DIFFICULTY[level]}
    </span>
  );
}

function Finder({ onPick }: { onPick: (place: Place) => void }) {
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (q.length < 2) return [];
    // A hit at the start of a name comes before one in the middle, and a state offers all its cities.
    const rank = (p: Place) => (p.cityName.toLowerCase().startsWith(q) ? 0 : p.stateName.toLowerCase().startsWith(q) ? 1 : `${p.cityName} ${p.stateName}`.toLowerCase().includes(q) ? 2 : 9);
    return CITIES.filter((p) => rank(p) < 9).sort((a, b) => rank(a) - rank(b)).slice(0, 7);
  }, [text]);
  const pick = (p: Place) => {
    setText("");
    input.current?.blur();
    onPick(p);
  };
  return (
    <div className="relative min-w-0 flex-1">
      <Search aria-hidden="true" className="absolute top-3.5 left-3 size-5 text-ink-soft" />
      <input
        ref={input}
        type="text"
        value={text}
        onChange={(e) => (setText(e.target.value), setAt(0))}
        onKeyDown={(e) => {
          const step = { ArrowDown: 1, ArrowUp: found.length - 1 }[e.key];
          // Escape only empties the field here. It must not also close the map around it.
          if (e.key === "Escape" && text) setText("");
          else if (step !== undefined) setAt((n) => (found.length ? (n + step) % found.length : 0));
          else if (e.key === "Enter" && found[at]) pick(found[at]);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
        className="field pl-10!"
        placeholder="Find a city or state"
        aria-label="Find a city or state"
        role="combobox"
        aria-expanded={found.length > 0}
        aria-controls={id}
        aria-activedescendant={found[at] ? `${id}-${at}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
      />
      {text.trim().length >= 2 && (
        <ul id={id} role="listbox" aria-label="Places" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border-3 border-ink bg-white p-1">
          {found.map((p, i) => (
            <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === at} className={`cursor-pointer rounded-lg px-3 py-2.5 leading-tight font-semibold ${i === at ? "bg-ink text-white" : ""}`} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(p)}>
              {p.cityName}
              <span className={`block text-sm font-medium ${i === at ? "text-white/85" : "text-ink-soft"}`}>{p.stateName}</span>
            </li>
          ))}
          {found.length === 0 && <li className="px-3 py-2.5 font-semibold text-ink-soft">Nothing on the map with that name.</li>}
        </ul>
      )}
    </div>
  );
}

function PlaceSheet({ place }: { place: Place }) {
  const mine = usePassport()[place.id];
  const mission = place.missions[0]!;
  const facts: [string, string][] = [
    ["Road", place.terrain],
    ["Weather", place.climate],
    ["Look out for", place.landmarkName],
    ["Mind the", place.obstacles.join(", ").toLowerCase()],
    ["Collect", `${place.treat.name}, worth double`],
  ];
  return (
    <article key={place.id} className="anim-rise grid gap-3" aria-label={place.cityName}>
      <div className="relative overflow-hidden rounded-2xl bg-ink/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={placePicture(place.id)} alt={`The road in ${place.cityName}, from the game`} width={640} height={300} loading="lazy" decoding="async" className="aspect-[32/15] w-full object-cover" />
        {mine?.arrived && <span className="stamp absolute top-3 right-3 rounded-lg border-4 border-teal bg-cream px-2 font-display text-lg leading-tight font-extrabold text-teal-deep uppercase">Visited</span>}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-display text-3xl leading-none font-extrabold text-pink-deep">{place.cityName}</h3>
        <Level level={place.difficulty} />
      </div>
      <p className="-mt-1 leading-snug text-pretty">{place.blurb}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        {facts.map(([name, text]) => (
          <div key={name} className="contents">
            <dt className="font-semibold text-ink-soft">{name}</dt>
            <dd className="font-medium first-letter:uppercase">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="rounded-xl bg-ink px-3 py-2 leading-snug text-white">
        <Flag aria-hidden="true" className="mr-1.5 inline size-4 -translate-y-px text-marigold" />
        <strong className="font-display text-lg text-marigold">{mission.name}.</strong> {mission.text}
        {mine?.mission && <span className="ml-1 font-semibold text-[#8be0d8]">Done!</span>}
      </p>
      {mine && mine.best > 0 && <p className="text-sm font-semibold text-ink-soft">Your best here: {mine.best.toLocaleString("en-IN")}</p>}
    </article>
  );
}

type Props = {
  /** Where to begin. */
  start?: string | undefined;
  /** What the big button does. A link target when it is a function of the place, for pages without a game. */
  action: (place: Place) => React.ReactNode;
  source: string;
};

/** Map, search and place sheet together. The same on its own page and inside the game. */
export function Explorer({ start, action, source }: Props) {
  const first = start ? placeById(start) : null;
  const [state, setState] = useState<string | null>(first?.stateId || null);
  const [city, setCity] = useState<string | null>(first?.stateId ? first.id : null);
  const [mode, setMode] = useState<Mode>("roam");
  const [mood, setMood] = useState(MOODS[0]!.id);
  const [stop, setStop] = useState<number | null>(null);
  const [riding, setRiding] = useState(false);
  const passport = usePassport();
  const sheet = useRef<HTMLDivElement>(null);
  const info = STATES.find((s) => s.id === state);
  const place = city ? placeById(city) : null;
  const wanted = MOODS.find((m) => m.id === mood)!;
  const halt = mode === "journey" && stop !== null ? JOURNEY[stop]! : null;

  // The ride waits a moment at every stop. Leaving the journey ends it.
  useEffect(() => {
    if (!riding) return;
    const timer = setTimeout(() => {
      if (stop === JOURNEY.length - 1) return setRiding(false);
      setStop((stop ?? -1) + 1);
    }, stop === null ? 0 : 2100);
    return () => clearTimeout(timer);
  }, [riding, stop]);
  const show = (next: Mode) => {
    setMode(next);
    setRiding(false);
  };
  const halted = (i: number) => {
    setRiding(false);
    setStop(i);
  };
  const ride = () => {
    if (!riding && stop === JOURNEY.length - 1) setStop(0);
    setRiding(!riding);
  };

  const go = (p: Place) => {
    show("roam");
    setState(p.stateId);
    setCity(p.id);
    sheet.current?.scrollTo({ top: 0 });
    track("destination_selected", { state: p.stateId, city: p.id, source });
  };
  const chance = () => {
    const others = CITIES.filter((p) => p.id !== city);
    go(others[Math.floor(Math.random() * others.length)]!);
  };

  return (
    <div className="grid size-full min-h-0 grid-rows-[minmax(0,46%)_minmax(0,1fr)] gap-3 landscape:grid-cols-[minmax(0,1.25fr)_minmax(19rem,1fr)] landscape:grid-rows-1 lg:gap-5">
      <IndiaMap state={state} city={city} mode={mode} marked={mood === "first" ? null : wanted.places} stop={stop} onStop={halted} passport={passport} onState={(id) => go(STATES.find((s) => s.id === id)!.cities[0]!)} onCity={go} />
      <div className="flex min-h-0 min-w-0 flex-col gap-2.5">
        <div className="flex shrink-0 gap-2">
          <Finder onPick={go} />
          <button type="button" className="btn shrink-0 px-3!" onClick={chance}>
            <Dices aria-hidden="true" className="size-5" />
            <span className="short:sr-only max-[400px]:sr-only">Random</span>
          </button>
        </div>
        <div role="radiogroup" aria-label="Map" className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-ink/10 p-1 font-display font-bold">
          {(["roam", "journey"] as const).map((m) => (
            <label key={m} className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-center leading-tight has-checked:bg-ink has-checked:text-white has-focus-visible:outline-4 has-focus-visible:outline-pink short:min-h-9">
              <input type="radio" name="map-mode" className="sr-only" checked={mode === m} onChange={() => show(m)} />
              {m === "roam" ? "Free roam" : "The yatra"}
            </label>
          ))}
        </div>
        <div ref={sheet} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 pb-2">
          {mode === "journey" ? (
            <Journey stop={stop} riding={riding} onStop={halted} onRide={ride} />
          ) : info && place ? (
            <div className="grid gap-3">
              <header>
                <p className="flex items-center gap-2 font-display text-xl leading-tight font-bold">
                  <span aria-hidden="true" className="size-5 shrink-0 rounded-md border-3 border-ink" style={{ background: STATE_COLORS[info.id] }} />
                  <span className="sr-only">State: </span>
                  {info.name}
                </p>
                {place.cityName !== info.name && <p className="mt-1 text-sm leading-snug text-pretty text-ink-soft">{info.blurb}</p>}
              </header>
              {info.cities.length > 1 && (
                <ul aria-label={`Cities in ${info.name}`} className="flex flex-wrap gap-1.5">
                  {info.cities.map((c) => (
                    <li key={c.id}>
                      <button type="button" aria-pressed={c.id === city} className="min-h-11 cursor-pointer rounded-xl border-3 border-ink/25 bg-white px-3 leading-tight font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white" onClick={() => go(c)}>
                        {c.cityName}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <PlaceSheet place={place} />
            </div>
          ) : (
            <Start mood={mood} onMood={setMood} onPick={go} />
          )}
        </div>
        {/* Always in sight, however long the text above it is. */}
        {mode === "roam" && info && place && action(place)}
        {halt?.place && action(placeById(halt.place))}
      </div>
    </div>
  );
}

/** Before a place is chosen: roads by kind, which the map points out, and how full the passport is. */
function Start({ mood, onMood, onPick }: { mood: string; onMood: (id: string) => void; onPick: (place: Place) => void }) {
  const passport = usePassport();
  const visited = CITIES.filter((p) => passport[p.id]?.arrived).length;
  return (
    <div className="grid gap-4 py-2">
      <div className="grid gap-2">
        <h2 className="font-display text-3xl leading-none font-extrabold text-balance text-pink-deep">Every state has its own chaos</h2>
        <p className="text-pretty">Tap a state on the map, or choose the kind of trouble you like.</p>
      </div>
      <ul aria-label="Kinds of road" className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible">
        {MOODS.map((m) => (
          <li key={m.id} className="shrink-0">
            <button type="button" aria-pressed={m.id === mood} className="min-h-11 cursor-pointer rounded-xl border-3 border-ink/25 bg-white px-3 leading-tight font-semibold hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white" onClick={() => onMood(m.id)}>
              {m.name}
            </button>
          </li>
        ))}
      </ul>
      <ul key={mood} aria-label="Roads" className="anim-rise grid grid-cols-2 gap-2.5 xl:grid-cols-3">
        {MOODS.find((m) => m.id === mood)!.places.map((p) => (
          <li key={p.id}>
            <button type="button" className="group size-full cursor-pointer overflow-hidden rounded-2xl bg-white text-left outline-offset-2 focus-visible:outline-4 focus-visible:outline-pink" onClick={() => onPick(p)}>
              <span className="block overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={placePicture(p.id)} alt="" width={640} height={300} loading="lazy" decoding="async" className="aspect-[32/17] w-full bg-ink/15 object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
              </span>
              <span className="block px-3 pt-2 font-display text-lg leading-tight font-bold">{p.cityName}</span>
              <span className="block px-3 pb-2.5 text-sm leading-tight text-ink-soft">
                {p.stateName}
                {passport[p.id]?.arrived && <span className="font-semibold text-teal-deep">, visited</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="grid gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Stamp aria-hidden="true" className="size-5 text-teal" />
          {visited === 0 ? "Reach a dhaba to collect your first stamp." : `${visited} of ${CITIES.length} places in your passport.`}
        </p>
        {visited > 0 && (
          <span aria-hidden="true" className="block h-3 overflow-hidden rounded-full bg-ink/15">
            <span className="block h-full rounded-full bg-teal" style={{ width: `${Math.max(3, (visited / CITIES.length) * 100)}%` }} />
          </span>
        )}
      </div>
    </div>
  );
}

function Journey({ stop, riding, onStop, onRide }: { stop: number | null; riding: boolean; onStop: (stop: number) => void; onRide: () => void }) {
  const list = useRef<HTMLOListElement>(null);
  // Keeps the stop the auto is at in sight, by moving the list and never the page.
  useEffect(() => {
    const row = stop === null ? null : list.current?.children[stop];
    const sheet = list.current?.closest(".overflow-y-auto");
    if (!row || !sheet) return;
    const [a, b] = [row.getBoundingClientRect(), sheet.getBoundingClientRect()];
    sheet.scrollBy({ top: a.top - b.top - (b.height - a.height) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [stop]);
  return (
    <div className="grid gap-3 py-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl leading-none font-extrabold text-pink-deep">Jammu to Kanyakumari</h2>
        <button type="button" className="btn px-4! text-base!" onClick={onRide}>
          {riding ? <Pause aria-hidden="true" className="size-5" fill="currentColor" /> : <Play aria-hidden="true" className="size-5" fill="currentColor" />}
          {riding ? "Stop here" : "Drive the yatra"}
        </button>
      </div>
      <p className="text-pretty">
        {JOURNEY.length} cities, top to bottom.{PLANNED && " This is the plan. Cities and dates can still change."}
      </p>
      <ol ref={list} className="grid gap-2">
        {JOURNEY.map(({ city, date, happening, place }, i) => (
          <li key={city}>
            <button type="button" aria-pressed={i === stop} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-3 border-transparent bg-white p-2 text-left hover:border-ink/25 aria-pressed:border-ink" onClick={() => onStop(i)}>
              {place ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={placePicture(place)} alt="" width={96} height={64} loading="lazy" className="h-16 w-24 shrink-0 rounded-xl bg-ink/15 object-cover" />
              ) : (
                <span aria-hidden="true" className="grid h-16 w-24 shrink-0 place-items-center rounded-xl bg-marigold font-display text-2xl font-extrabold">{city[0]}</span>
              )}
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-display text-lg font-bold">{city}</span>
                <span className="block text-sm text-ink-soft">{happening}</span>
              </span>
              <span className="shrink-0 pr-1 text-sm font-semibold">{date}</span>
            </button>
          </li>
        ))}
      </ol>
      <Link href="/#journey" target="_top" prefetch={false} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
        See it on the website
      </Link>
    </div>
  );
}
