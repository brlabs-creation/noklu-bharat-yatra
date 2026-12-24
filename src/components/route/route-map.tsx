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

const stateOf = (index: number, current: number): RouteState => (index < current ? "visited" : index === current ? "current" : "upcoming");

/**
 * The whole yatra on a map of India. Visitors drive the auto themselves: press a city, drag the auto along the road,
 * or let it run from end to end. Where the real auto is comes from `current` and is only ever said in words on the sign.
 */
export function RouteMap({ stops, current, sample, updatedAt }: RouteMapProps) {
  const road = useMemo(() => buildRoad(stops), [stops]);
  const home = Math.max(current, 0);
  const last = stops.length - 1;
  const reduced = useReducedMotion();

  const [shown, setShown] = useState(home);
  const [riding, setRiding] = useState(false);
  const [whole, setWhole] = useState(true);
  const [honks, setHonks] = useState(0);
  const [arrivals, setArrivals] = useState(0);

  const stage = useRef<HTMLDivElement>(null);
  const land = useRef<SVGGElement>(null);
  const driven = useRef<SVGPathElement>(null);
  const auto = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLOListElement>(null);
  /** Where the auto is, counted in stops, and what the map is looking at. Changed many times a second, so not in state. */
  const now = useRef({ progress: home, x: 0, y: 0, zoom: 0 });
  const wholeNow = useRef(true);
  const drive = useRef<{ stop: () => void } | null>(null);
  const trip = useRef(0);
  const dragging = useRef(false);
  const inView = useInView(stage, { margin: "80px" });

  /** Puts everything where `now` says. `snap` skips the camera's glide. */
  const draw = useCallback((snap: boolean) => {
    const box = stage.current;
    if (!box || !land.current || !auto.current || !names.current) return false;
    const [width, height] = [box.clientWidth, box.clientHeight];
    if (!width || !height) return false;
    const at = now.current;
    const spot = road.locate(at.progress);

    const fit = Math.min(width / (india.width + 20), height / (india.height + 20));
    const goal = wholeNow.current ? { x: india.width / 2, y: india.height / 2, zoom: fit } : { x: spot.x, y: spot.y, zoom: Math.max(fit * 2, 1.25) };
    const glide = snap || !at.zoom ? 1 : 0.12;
    at.x += (goal.x - at.x) * glide;
    at.y += (goal.y - at.y) * glide;
    at.zoom += (goal.zoom - at.zoom) * glide;
    const still = Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) < 0.2 && Math.abs(goal.zoom - at.zoom) < 0.0005;

    const left = width / 2 - at.x * at.zoom;
    const top = height / 2 - at.y * at.zoom;
    land.current.setAttribute("transform", `translate(${left} ${top}) scale(${at.zoom})`);
    driven.current?.setAttribute("stroke-dashoffset", String(1 - spot.driven));
    driven.current?.setAttribute("stroke-width", String(8 / at.zoom));
    auto.current.style.transform = `translate(${left + spot.x * at.zoom}px, ${top + spot.y * at.zoom}px)`;
    names.current.dataset.names = at.zoom > ROOM_FOR_NAMES ? "all" : "few";
    road.points.forEach((p, i) => {
      const item = names.current!.children[i] as HTMLElement;
      item.style.transform = `translate(${left + p.x * at.zoom}px, ${top + p.y * at.zoom}px)`;
      item.dataset.reached = String(i <= at.progress + 0.02);
    });
    return still;
  }, [road]);

  // The camera glides after the auto for as long as the map is on screen, and rests once it has caught up.
  const wake = useRef(() => {});
  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const tick = () => {
      frame = draw(Boolean(reduced)) && !drive.current && !dragging.current ? 0 : requestAnimationFrame(tick);
    };
    wake.current = () => { frame ||= requestAnimationFrame(tick); };
    wake.current();
    const resized = new ResizeObserver(() => draw(true));
    resized.observe(stage.current!);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      wake.current = () => {};
    };
  }, [draw, inView, reduced]);

  const look = (all: boolean) => {
    wholeNow.current = all;
    setWhole(all);
    wake.current();
  };

  const stop = useCallback(() => {
    trip.current++;
    drive.current?.stop();
    drive.current = null;
    setRiding(false);
  }, []);

  /** Drives to a stop. Resolves to false when something else took the wheel on the way. */
  const driveTo = useCallback((to: number, seconds: number) => {
    const mine = ++trip.current;
    drive.current?.stop();
    const from = now.current.progress;
    return new Promise<boolean>((done) => {
      const arrive = () => {
        if (mine !== trip.current) return done(false);
        now.current.progress = to;
        drive.current = null;
        setShown(to);
        setArrivals((n) => n + 1);
        wake.current();
        done(true);
      };
      if (reduced || from === to) return arrive();
      drive.current = animate(from, to, {
        duration: seconds,
        ease: [0.45, 0, 0.2, 1],
        onUpdate: (value) => {
          now.current.progress = value;
          setShown(Math.round(value));
        },
        onComplete: arrive,
      });
      wake.current();
    });
  }, [reduced]);

  // The crew moved the real auto, so this one goes there too.
  const placed = useRef(home);
  useEffect(() => {
    if (placed.current === home) return;
    placed.current = home;
    void driveTo(home, 1.4);
  }, [home, driveTo]);

  useEffect(() => stop, [stop]);

  const goTo = (to: number) => {
    setRiding(false);
    void driveTo(to, Math.min(0.7 + Math.abs(to - now.current.progress) * 0.25, 2.6));
  };

  /** Zoomed out on a phone the stops are closer together than a fingertip, so the nearest one to the finger counts. */
  const press = (event: React.MouseEvent, i: number) => {
    if (!event.detail || names.current?.dataset.names === "all") return goTo(i);
    const box = stage.current!.getBoundingClientRect();
    const at = now.current;
    const x = at.x + (event.clientX - box.left - box.width / 2) / at.zoom;
    const y = at.y + (event.clientY - box.top - box.height / 2) / at.zoom;
    const far = road.points.map((p) => Math.hypot(p.x - x, p.y - y));
    goTo(far.indexOf(Math.min(...far)));
  };

  const ride = async () => {
    if (riding) return stop();
    let next = Math.floor(now.current.progress + 0.001) + 1;
    if (next > last) {
      now.current.progress = 0;
      setShown(0);
      next = 1;
    }
    setRiding(true);
    look(false);
    for (; next <= last; next++) {
      if (!(await driveTo(next, 1.5))) return;
      const mine = trip.current;
      await new Promise((rest) => setTimeout(rest, 1100));
      if (mine !== trip.current) return;
    }
    setRiding(false);
    look(true);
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
    const box = stage.current!.getBoundingClientRect();
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => {
      if (!dragging.current && Math.hypot(moved.clientX - start.x, moved.clientY - start.y) < 6) return;
      if (!dragging.current) {
        stop();
        dragging.current = true;
        wake.current();
      }
      const at = now.current;
      // The hand holds the middle of the auto, the road is under its wheels.
      const reach = handle.offsetHeight / 2;
      at.progress = road.nearest({
        x: at.x + (moved.clientX - box.left - box.width / 2) / at.zoom,
        y: at.y + (moved.clientY + reach - box.top - box.height / 2) / at.zoom,
      });
      setShown(Math.round(at.progress));
    };
    const letGo = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", letGo);
      handle.removeEventListener("pointercancel", letGo);
      if (!dragging.current) return;
      dragging.current = false;
      swallow.current = true;
      setTimeout(() => { swallow.current = false; }, 0);
      void driveTo(Math.round(now.current.progress), 0.35);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", letGo);
    handle.addEventListener("pointercancel", letGo);
  };
  const swallow = useRef(false);

  return (
    <section id="journey" className="relative overflow-x-clip bg-cobalt pb-band pt-[calc(var(--spacing-band)+2.5rem)] text-white lg:pt-band">
      <Container className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="lg:col-start-1 lg:row-start-1">
          <h2 className="font-display text-poster">One city <br />at a time</h2>
          <p className="mt-6 max-w-copy text-lead">
            <strong className="font-bold">
              {current < 0 ? `The auto leaves ${stops[0].city} on ${stops[0].date}.` : `The auto is in ${stops[current].city}.`}
            </strong>{" "}
            {current < 0 ? "Until then, take it for a spin yourself." : "The crew moves it by hand, a little late. Take it for a spin yourself."}
          </p>
          {current >= 0 && updatedAt && <p className="mt-2">Last moved {inIst(updatedAt, { day: "numeric", month: "long" })}</p>}
          {sample && <SampleTag className="mt-5">Route plan. Cities and dates can still change</SampleTag>}
          <div className="mt-6 flex flex-wrap gap-3">
            <CampaignButton onClick={ride}>
              {riding ? <Pause aria-hidden className="size-5" fill="currentColor" /> : <Play aria-hidden className="size-5" fill="currentColor" />}
              {riding ? "Stop here" : "Drive the yatra"}
            </CampaignButton>
            <CampaignButton variant="signal" onClick={() => look(!whole)}>
              {whole ? <ZoomIn aria-hidden className="size-5" /> : <Maximize2 aria-hidden className="size-5" />}
              {whole ? "Follow the auto" : "Whole India"}
            </CampaignButton>
          </div>
        </div>

        <div className="mt-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <div className="lg:sticky lg:top-[calc(var(--header-height)+1rem)]">
          <div ref={stage} className="route-stage relative overflow-clip rounded-cell">
            <svg aria-hidden className="absolute inset-0 size-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <g ref={land}>
                <path d={india.outline} transform="translate(9 12)" fill="var(--color-ink)" />
                <path d={india.outline} fill="var(--color-mint)" />
                <path d={india.states} stroke="var(--color-mint-shade)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                <path d={road.path} stroke="var(--color-ink)" strokeWidth={13} vectorEffect="non-scaling-stroke" />
                <path d={road.path} stroke="var(--color-white)" strokeWidth={2} strokeDasharray="6 8" strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
                <path ref={driven} d={road.path} pathLength={1} stroke="var(--color-rani)" strokeDasharray="1 1" strokeDashoffset={1} strokeLinecap="butt" />
              </g>
            </svg>

            <ol ref={names} aria-label="Cities on the route, north to south" className="route-names">
              {stops.map((city, i) => (
                <li key={city.city} className="absolute left-0 top-0 size-0" aria-current={i === current ? "step" : undefined}>
                  <button
                    type="button"
                    aria-pressed={i === shown}
                    onClick={(event) => press(event, i)}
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
              {arrivals > 0 && <span key={arrivals} aria-hidden className="route-ping" />}
              <button
                type="button"
                aria-label="Horn. Drag to drive the auto along the route"
                onDragStart={(event) => event.preventDefault()}
                onPointerDown={grab}
                onClick={() => !swallow.current && honk()}
                className="route-auto pointer-events-auto absolute cursor-grab touch-none active:cursor-grabbing"
              >
                <Auto key={honks} decorative sizes="96px" honking={honks > 0} />
              </button>
            </div>
          </div>
          <p className="mt-3 text-small">Drag the auto, or press a city. Map of India: DataMeet, CC BY 4.0.</p>
          </div>
        </div>

        <RoadSign kind="painted" className="mx-auto mt-8 w-full max-w-md [--posts:0rem] lg:col-start-1 lg:row-start-2 lg:mx-0 lg:mt-10 lg:self-end">
          <CitySign stops={stops} current={current} shown={shown} quiet={riding} onPick={goTo} />
        </RoadSign>
      </Container>
    </section>
  );
}

type CitySignProps = { stops: readonly Stop[]; current: number; shown: number; /** While the auto runs on its own, screen readers are not read every city. */ quiet: boolean; onPick: (index: number) => void };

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
      <CampaignButton href={road.href} prefetch={false} variant="secondary" className="mt-4 w-full font-body">
        {road.picture ? `Play in ${stop.city}` : "Play the game"}
      </CampaignButton>
      <p className="mt-3 font-body text-small text-ink">Stop {shown + 1} of {stops.length}</p>
    </div>
  );
}
