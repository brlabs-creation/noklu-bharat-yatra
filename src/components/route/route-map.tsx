"use client";

import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { Auto } from "@/components/auto/auto";
import { Container } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { RoadSign } from "@/components/primitives/road-sign";
import { routeStateLabel, type RouteState } from "@/components/primitives/route-marker";
import { SampleTag } from "@/components/primitives/sample-tag";
import type { Stop } from "@/content/campaign";
import { gameRoad } from "@/content/game";
import { cn } from "@/lib/cn";
import { peep } from "@/lib/horn";
import { inIst } from "@/lib/in-ist";
import { india } from "./india";
import { buildRoad } from "./road";

type RouteMapProps = {
  stops: readonly Stop[];
  /** Index of the city the real auto is in, or -1 before it sets off. */
  current: number;
  sample?: boolean;
  /** When the city last changed, as an ISO time. */
  updatedAt?: string | null;
};

/** Names stand on the right of their stop unless there is something there already. */
const onTheLeft = new Set(["Jammu", "Amritsar", "Jaipur", "Ahmedabad", "Mumbai", "Goa", "Bangalore", "Kochi", "Thiruvananthapuram"]);

/** Below this many pixels for one unit of the map, names would run into each other. */
const ROOM_FOR_NAMES = 0.48;

/** The scroll is counted in stops. All of India shows for a moment before the first one and after the last one. */
const BEFORE = 0.7;
const AFTER = 1.3;
/** How far you scroll for one stop, as a share of the screen's height. */
const STRIDE = 0.42;

const stateOf = (index: number, current: number): RouteState => (index < current ? "visited" : index === current ? "current" : "upcoming");
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/** The auto rests a little at every city, then pulls away gently. */
function rest(stops: number) {
  const city = Math.floor(stops);
  const t = clamp((stops - city - 0.2) / 0.76, 0, 1);
  return city + t * t * (3 - 2 * t);
}

/**
 * The whole yatra on a big map of India. The map stays on screen while you scroll, and the scroll drives the auto from
 * the first city to the last with the map gliding along. Pressing a city, the arrows, dragging the auto and the
 * "Drive the yatra" button all move the same scroll. Where the real auto is comes from `current` and is only ever said
 * in words and marked on its city.
 */
export function RouteMap({ stops, current, sample, updatedAt }: RouteMapProps) {
  const road = useMemo(() => buildRoad(stops), [stops]);
  const last = stops.length - 1;
  const reduced = useReducedMotion();

  const [shown, setShown] = useState(0);
  const [riding, setRiding] = useState(false);
  /** Set by the button. Otherwise the scroll decides. */
  const [whole, setWhole] = useState(false);
  const [honks, setHonks] = useState(0);
  /** Somebody asked for this city, so screen readers say it. Cities that scroll by are not read out. */
  const [asked, setAsked] = useState(false);

  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const land = useRef<SVGGElement>(null);
  const driven = useRef<SVGPathElement>(null);
  const auto = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLOListElement>(null);
  /** Where the auto is, counted in stops, and what the map is looking at. Changed many times a second, so not in state. */
  const now = useRef({ progress: 0, x: 0, y: 0, zoom: 0, left: 0, top: 0 });
  const wholeNow = useRef(false);
  /** While a hand holds the auto, the hand decides and not the scroll. */
  const held = useRef<number | null>(null);
  const swallow = useRef(false);
  const ridden = useRef<{ stop: () => void } | null>(null);
  const inView = useInView(track, { margin: "80px" });

  /** How far the page is through the track, in stops. Below 0 and past the last stop all of India shows. */
  const scrolled = useCallback(() => {
    const [long, tall] = [track.current!, stage.current!];
    const share = (tall.getBoundingClientRect().top - long.getBoundingClientRect().top) / Math.max(long.offsetHeight - tall.offsetHeight, 1);
    return clamp(share, 0, 1) * (BEFORE + last + AFTER) - BEFORE;
  }, [last]);

  /** Where the page has to be for the auto to stand at a stop. */
  const pageAt = useCallback((stop: number) => {
    const long = track.current!;
    const free = long.offsetHeight - stage.current!.offsetHeight;
    const pinned = parseFloat(getComputedStyle(stage.current!).top) || 0;
    return window.scrollY + long.getBoundingClientRect().top - pinned + (free * (BEFORE + stop + 0.1)) / (BEFORE + last + AFTER);
  }, [last]);

  /** Moves the auto and the map one step nearer to where they should be. True once they are there. */
  const draw = useCallback((snap: boolean) => {
    const [box, card] = [stage.current, panel.current];
    if (!box || !card || !land.current || !auto.current || !names.current) return false;
    const [width, height] = [box.clientWidth, box.clientHeight];
    if (!width || !height) return false;
    const at = now.current;
    const first = !at.zoom;

    const scroll = scrolled();
    const aim = held.current ?? clamp(rest(scroll), 0, last);
    at.progress += (aim - at.progress) * (snap || first || held.current !== null ? 1 : 0.2);
    if (Math.abs(aim - at.progress) < 0.002) at.progress = aim;
    const spot = road.locate(at.progress);

    // The card stands beside the map, or under it on phones. The map keeps to the room that is left.
    const beside = card.offsetWidth < width * 0.6;
    const room = beside
      ? { left: card.offsetLeft + card.offsetWidth, top: 0, right: width, bottom: height }
      : { left: 0, top: 0, right: width, bottom: card.offsetTop };
    const fit = Math.min((room.right - room.left) / (india.width + 90), (room.bottom - room.top) / (india.height + 90));
    const close = Math.max(clamp(width / 720, 1.15, 1.9), fit * 1.6);
    const far = wholeNow.current || (held.current === null && (scroll < -BEFORE * 0.35 || scroll > last + AFTER * 0.45));
    const goal = {
      ...(far ? { x: india.width / 2, y: india.height / 2 + 10, zoom: fit } : { x: spot.x, y: spot.y, zoom: close }),
      left: (room.left + room.right) / 2,
      top: (room.top + room.bottom) / 2,
    };
    const glide = snap || first ? 1 : 0.11;
    let off = 0;
    for (const key of ["x", "y", "zoom", "left", "top"] as const) {
      at[key] += (goal[key] - at[key]) * glide;
      off += Math.abs(goal[key] - at[key]) * (key === "zoom" ? 400 : 1);
    }

    const left = at.left - at.x * at.zoom;
    const top = at.top - at.y * at.zoom;
    land.current.setAttribute("transform", `translate(${left} ${top}) scale(${at.zoom})`);
    driven.current?.setAttribute("stroke-dashoffset", String(1 - spot.driven));
    driven.current?.setAttribute("stroke-width", String((at.zoom > 1 ? 11 : 8) / at.zoom));
    auto.current.style.transform = `translate(${left + spot.x * at.zoom}px, ${top + spot.y * at.zoom}px)`;
    box.dataset.close = String(at.zoom > 1);
    names.current.dataset.names = at.zoom > ROOM_FOR_NAMES ? "all" : "few";
    road.points.forEach((p, i) => {
      const item = names.current!.children[i] as HTMLElement;
      item.style.transform = `translate(${left + p.x * at.zoom}px, ${top + p.y * at.zoom}px)`;
      item.dataset.reached = String(i <= at.progress + 0.02);
    });
    setShown(Math.round(at.progress));
    return off < 0.4 && at.progress === aim;
  }, [last, road, scrolled]);

  // Draws only while the map is on screen and something still has to move.
  const wake = useRef(() => {});
  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const tick = () => { frame = draw(Boolean(reduced)) ? 0 : requestAnimationFrame(tick); };
    const start = () => { frame ||= requestAnimationFrame(tick); };
    wake.current = start;
    start();
    const resized = new ResizeObserver(() => draw(true));
    resized.observe(stage.current!);
    window.addEventListener("scroll", start, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener("scroll", start);
      wake.current = () => {};
    };
  }, [draw, inView, reduced]);

  const look = (all: boolean) => {
    wholeNow.current = all;
    setWhole(all);
    wake.current();
  };

  const stop = useCallback(() => {
    ridden.current?.stop();
    ridden.current = null;
    setRiding(false);
  }, []);

  // Whoever scrolls, taps or presses a key takes the wheel back.
  useEffect(() => {
    if (!riding) return;
    const listeners = new AbortController();
    for (const type of ["wheel", "touchmove", "keydown"]) window.addEventListener(type, stop, { passive: true, signal: listeners.signal });
    return () => listeners.abort();
  }, [riding, stop]);
  useEffect(() => stop, [stop]);

  const goTo = useCallback((to: number, jump = false) => {
    stop();
    window.scrollTo({ top: pageAt(to), behavior: jump || reduced ? "instant" : "smooth" });
  }, [pageAt, reduced, stop]);

  const ask = (to: number) => {
    setAsked(true);
    goTo(to);
  };

  // The crew moved the real auto, so this one goes there too.
  const placed = useRef(current);
  useEffect(() => {
    if (placed.current === current) return;
    placed.current = current;
    goTo(Math.max(current, 0));
  }, [current, goTo]);

  /** Scrolls the page from here to the last city. */
  const ride = () => {
    if (riding) return stop();
    setAsked(false);
    look(false);
    const from = now.current.progress > last - 0.5 ? 0 : clamp(scrolled(), 0, last);
    const end = pageAt(last);
    if (reduced) return goTo(Math.min(Math.floor(from + 0.05) + 1, last));
    window.scrollTo({ top: pageAt(from) , behavior: "instant" });
    setRiding(true);
    ridden.current = animate(window.scrollY, end, {
      duration: (last - from) * 1.7,
      ease: "linear",
      onUpdate: (top) => window.scrollTo({ top, behavior: "instant" }),
      onComplete: stop,
    });
  };

  /** Zoomed out on a phone the stops are closer together than a fingertip, so the nearest one to the finger counts. */
  const press = (event: React.MouseEvent, i: number) => {
    if (!event.detail || names.current?.dataset.names === "all") return ask(i);
    const to = onMap(event.clientX, event.clientY);
    const far = road.points.map((p) => Math.hypot(p.x - to.x, p.y - to.y));
    ask(far.indexOf(Math.min(...far)));
  };

  const onMap = (clientX: number, clientY: number) => {
    const box = stage.current!.getBoundingClientRect();
    const at = now.current;
    return { x: at.x + (clientX - box.left - at.left) / at.zoom, y: at.y + (clientY - box.top - at.top) / at.zoom };
  };

  const honk = () => {
    setHonks((n) => n + 1);
    peep();
  };

  /** Dragging slides the auto along the road. A press without a drag is the horn. */
  const grab = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button) return;
    const handle = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => {
      if (held.current === null) {
        if (Math.hypot(moved.clientX - start.x, moved.clientY - start.y) < 6) return;
        stop();
      }
      // The hand holds the middle of the auto, the road is under its wheels.
      held.current = road.nearest(onMap(moved.clientX, moved.clientY + handle.offsetHeight / 2));
      wake.current();
    };
    const letGo = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", letGo);
      handle.removeEventListener("pointercancel", letGo);
      if (held.current === null) return;
      const to = Math.round(held.current);
      held.current = null;
      swallow.current = true;
      setTimeout(() => { swallow.current = false; }, 0);
      goTo(to, true);
      wake.current();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", letGo);
    handle.addEventListener("pointercancel", letGo);
  };

  return (
    <section id="journey" className="relative bg-cobalt text-white">
      <Container className="grid gap-x-12 gap-y-6 pb-10 pt-[calc(var(--spacing-band)+2.5rem)] lg:grid-cols-2 lg:items-end">
        <h2 className="font-display text-poster">One city <br />at a time</h2>
        <div>
          <p className="max-w-copy text-lead">
            <strong className="font-bold">
              {current < 0 ? `The auto leaves ${stops[0].city} on ${stops[0].date}.` : `The auto is in ${stops[current].city}.`}
            </strong>{" "}
            Scroll to drive it all the way down India.
          </p>
          {current >= 0 && updatedAt && <p className="mt-2">Last moved {inIst(updatedAt, { day: "numeric", month: "long" })}</p>}
          {sample && <SampleTag className="mt-4">Route plan. Cities and dates can still change</SampleTag>}
        </div>
      </Container>

      <div ref={track} className="route-track" style={{ "--strides": (BEFORE + last + AFTER) * STRIDE } as React.CSSProperties}>
        <div ref={stage} className="route-stage">
          <svg aria-hidden className="absolute inset-0 size-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <g ref={land}>
              <path d={india.outline} transform="translate(9 12)" fill="var(--color-ink)" />
              <path d={india.outline} fill="var(--color-mint)" />
              <path d={india.states} stroke="var(--color-mint-shade)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <path d={road.path} className="route-tar" stroke="var(--color-ink)" vectorEffect="non-scaling-stroke" />
              <path d={road.path} stroke="var(--color-white)" strokeWidth={2.5} strokeDasharray="8 10" strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
              <path ref={driven} d={road.path} pathLength={1} stroke="var(--color-rani)" strokeDasharray="1 1" strokeDashoffset={1} strokeLinecap="butt" />
            </g>
          </svg>

          <ol ref={names} aria-label="Cities on the route, north to south">
            {stops.map((city, i) => (
              <li key={city.city} className="absolute left-0 top-0 size-0" aria-current={i === current ? "step" : undefined}>
                <button
                  type="button"
                  aria-pressed={i === shown}
                  onClick={(event) => press(event, i)}
                  // The map follows the keyboard, so the city in focus is never off the screen.
                  onFocus={(event) => event.currentTarget.matches(":focus-visible") && ask(i)}
                  data-end={i === 0 || i === last || undefined}
                  className={cn("route-stop group", onTheLeft.has(city.city) && "route-stop-left")}
                >
                  <span aria-hidden className="route-dot" />
                  <span className="route-label">{city.city}</span>
                  <span className="sr-only">, {routeStateLabel[stateOf(i, current)].toLowerCase()}</span>
                </button>
              </li>
            ))}
          </ol>

          <div ref={auto} className="pointer-events-none absolute left-0 top-0 size-0">
            {shown > 0 && <span key={shown} aria-hidden className="route-ping" />}
            <button
              type="button"
              aria-label="Horn. Drag to drive the auto along the route"
              onDragStart={(event) => event.preventDefault()}
              onPointerDown={grab}
              onClick={() => !swallow.current && honk()}
              className="route-auto pointer-events-auto absolute cursor-grab touch-none active:cursor-grabbing"
            >
              <Auto key={honks} decorative sizes="144px" honking={honks > 0} />
            </button>
          </div>

          <div ref={panel} className="route-panel">
            <div className="mb-3 flex gap-2">
              <CampaignButton size="compact" onClick={ride}>
                {riding ? <Pause aria-hidden className="size-5" fill="currentColor" /> : <Play aria-hidden className="size-5" fill="currentColor" />}
                {riding ? "Stop here" : "Drive the yatra"}
              </CampaignButton>
              <CampaignButton size="compact" variant="secondary" onClick={() => look(!whole)}>
                {whole ? <ZoomIn aria-hidden className="size-5" /> : <Maximize2 aria-hidden className="size-5" />}
                {whole ? "Follow the auto" : "Whole India"}
              </CampaignButton>
            </div>
            <RoadSign kind="painted" className="w-full [--posts:0rem]">
              <CitySign stops={stops} current={current} shown={shown} quiet={!asked} onPick={ask} />
            </RoadSign>
          </div>
          <p className="route-credit">Map: DataMeet, CC BY 4.0</p>
        </div>
      </div>
    </section>
  );
}

type CitySignProps = { stops: readonly Stop[]; current: number; shown: number; /** Not read out by screen readers. */ quiet: boolean; onPick: (index: number) => void };

/** The city the auto is at: when the crew plans to be there, what happens, and the same city in the game. */
function CitySign({ stops, current, shown, quiet, onPick }: CitySignProps) {
  const stop = stops[shown];
  const road = gameRoad(stop.city);
  const when = current < 0 && shown === 0 ? "Sets off on" : shown < current ? "Visited around" : shown === current ? "Here now, since around" : shown === current + 1 ? "Next stop, around" : "Planned for around";
  const arrow = "grid size-11 shrink-0 place-items-center rounded-control bg-white text-ink transition-colors duration-150 enabled:hover:bg-ink enabled:hover:text-white disabled:opacity-40";
  return (
    <div className="@container">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Previous city" disabled={shown === 0} onClick={() => onPick(shown - 1)} className={arrow}><ChevronLeft aria-hidden /></button>
        <p className="route-name flex-1" style={{ "--letters": stop.city.length } as React.CSSProperties}>{stop.city}</p>
        <button type="button" aria-label="Next city" disabled={shown === stops.length - 1} onClick={() => onPick(shown + 1)} className={arrow}><ChevronRight aria-hidden /></button>
      </div>
      <div aria-live={quiet ? "off" : "polite"} aria-atomic className="font-body text-ink">
        <span className="sr-only">{stop.city}.</span>
        <p className="mt-2 text-lead font-bold">{when} {stop.date.replace(" ", "\u00a0")}</p>
        <p className="text-body">{stop.happening}</p>
      </div>
      {road.picture && <Image key={road.picture} src={road.picture} alt="" width={640} height={300} sizes="(min-width: 1024px) 26rem, 90vw" className="route-picture mt-4 aspect-[640/200] w-full rounded-control object-cover" />}
      <CampaignButton href={road.href} prefetch={false} variant="secondary" size="compact" className="mt-3 w-full font-body">
        {road.picture ? `Play in ${stop.city}` : "Play the game"}
      </CampaignButton>
      <p className="route-count mt-2 font-body text-small text-ink">Stop {shown + 1} of {stops.length}</p>
    </div>
  );
}
