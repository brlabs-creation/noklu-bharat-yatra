"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { Auto } from "@/components/auto/auto";
import { Container } from "@/components/layout/section";
import { RoadSign } from "@/components/primitives/road-sign";
import { RouteMarker, routeStateLabel, type RouteState } from "@/components/primitives/route-marker";
import { SampleTag } from "@/components/primitives/sample-tag";
import type { Stop } from "@/content/campaign";
import { cn } from "@/lib/cn";
import { inIst } from "@/lib/in-ist";
import { buildRoad } from "./road";

type TripProps = { stops: readonly Stop[]; /** Index of the city the auto is in, or -1 before it sets off. */ current: number };
type RouteMapProps = TripProps & { sample?: boolean; /** When the city last changed, as an ISO time. */ updatedAt?: string | null };

/** Where a name sits next to its stop. The button always reaches over the marker as well. */
const sides = {
  left: "right-[-0.875rem] top-[-1.375rem] h-11 pr-7",
  right: "left-[-0.875rem] top-[-1.375rem] h-11 pl-7",
  farLeft: "right-[-0.875rem] top-[-1.375rem] h-11 pr-9.5",
  lowLeft: "right-[-0.875rem] top-[-0.875rem] h-12 items-end pr-5 xl:h-13.5 xl:pr-7",
  /** Above while the edge of the screen is close. On the right from wide laptops, where there is room. */
  above: "bottom-[-0.875rem] right-[-3.25rem] h-18.5 items-start pr-2 xl:bottom-auto xl:left-[-0.875rem] xl:right-auto xl:top-[-1.375rem] xl:h-11 xl:items-center xl:pl-7 xl:pr-0",
  below: "left-0 top-[-0.875rem] h-14 -translate-x-1/2 items-end xl:h-15",
} as const;

/**
 * Set by hand so no name meets another name, a marker, the road or the parked auto.
 * `park` is where the auto pulls over, measured from the stop to the middle of its bumper.
 * A city that is not listed gets its name on the right and the auto above.
 */
const layout: Record<string, { side: keyof typeof sides; park?: [x: number, y: number] }> = {
  Jammu: { side: "left" },
  Dharamshala: { side: "right" },
  Amritsar: { side: "left", park: [-34, 94] },
  Delhi: { side: "right" },
  Jaipur: { side: "left" },
  Kota: { side: "right", park: [52, -16] },
  Ahmedabad: { side: "left" },
  Vadodara: { side: "right", park: [50, 94] },
  Mumbai: { side: "left", park: [-38, 96] },
  Pune: { side: "right", park: [38, -16] },
  Goa: { side: "left", park: [56, 0] },
  Bangalore: { side: "lowLeft", park: [-26, -14] },
  Pondicherry: { side: "above", park: [18, 96] },
  Kochi: { side: "left", park: [60, -6] },
  Thiruvananthapuram: { side: "farLeft", park: [72, 20] },
  Kanyakumari: { side: "below", park: [58, 12] },
};

const onTheRoad: [number, number] = [0, -17];
const parkAt = (city: string) => layout[city]?.park ?? onTheRoad;

const stateOf = (index: number, current: number): RouteState =>
  index < current ? "visited" : index === current ? "current" : "upcoming";

export function RouteMap({ stops, current, sample, updatedAt }: RouteMapProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const road = useMemo(() => buildRoad(stops), [stops]);
  const next = current + 1 < stops.length ? current + 1 : null;
  const shown = picked ?? next;

  const putBack = () => {
    // The button that was pressed is about to go, so the keyboard goes back to the city it came from.
    document.getElementById(`stop-${picked}`)?.focus({ preventScroll: true });
    setPicked(null);
  };

  return (
    <section id="journey" className="route relative overflow-clip bg-cobalt text-white">
      <Container className="route-layout">
        <div className="route-heading">
          <h2 className="font-display text-poster">One city <br />at a time</h2>
          {sample && <SampleTag className="mt-5">Sample route and dates</SampleTag>}
        </div>

        <div className="route-words">
          <p className="max-w-copy text-lead">
            <strong className="font-bold">{current < 0 ? "The auto has not set off yet." : `The auto is in ${stops[current].city}.`}</strong> {next === null
              ? "The crew moved it here by hand, city by city."
              : "The crew updates this map by hand at each new city, a little late."}
          </p>
          {current >= 0 && updatedAt && <p className="mt-2">Last moved {inIst(updatedAt, { day: "numeric", month: "long" })}</p>}
          <ul aria-hidden className="route-key mt-6 gap-2 font-semibold">
            {(["visited", "current", "upcoming"] as const).map((state) => (
              <li key={state} className="flex items-center gap-3">
                <svg viewBox="-40 -22 80 44" className="h-7 w-13">
                  <path d="M-40 0H40" stroke="var(--color-ink)" strokeWidth={33} />
                  {state === "visited" && <path d="M-40 0H40" stroke="var(--color-rani)" strokeWidth={20} />}
                  <RouteMarker state={state} />
                </svg>
                {routeStateLabel[state]}
              </li>
            ))}
          </ul>
        </div>

        <div
          className="route-sign"
          data-held={picked !== null || undefined}
          style={{ "--lat": shown === null ? 0.42 : road.points[shown].y / road.height } as React.CSSProperties}
        >
          <RoadSign kind="painted" className="w-full">
            <NextStop stops={stops} current={current} shown={shown} />
            <div className="-mb-2 mt-1 grid min-h-11 place-items-center font-body text-small">
              {picked === null ? (
                <p>Press any city to read about it.</p>
              ) : (
                <button
                  type="button"
                  onClick={putBack}
                  className="min-h-11 rounded-control bg-white px-4 text-body font-bold leading-none text-ink transition-colors duration-150 hover:bg-ink hover:text-white"
                >
                  {picked === next ? "Got it" : next === null ? "Back to the last stop" : "Back to the next stop"}
                </button>
              )}
            </div>
          </RoadSign>
        </div>

        <Road stops={stops} current={current} road={road} shown={shown} onPick={setPicked} />
      </Container>
    </section>
  );
}

/** What the sign says. It speaks up when it changes, because the city that was pressed can be far down the map. */
function NextStop({ stops, current, shown }: TripProps & { shown: number | null }) {
  const stop = shown === null ? null : stops[shown];
  const name = stop?.city ?? "Road khatam";
  const when = (index: number, date: string) => {
    if (index < current) return `Visited around ${date}`;
    if (index === current) return `Here now, since around ${date}`;
    if (index === 0) return `First stop, around ${date}`;
    return index === current + 1 ? `Next stop, around ${date}` : `Planned for around ${date}`;
  };
  return (
    <div aria-live="polite" aria-atomic className="route-said @container text-balance">
      <p lang={stop ? undefined : "hi-Latn"} className="route-name" style={{ "--letters": name.length } as React.CSSProperties}>{name}</p>
      <p className="mt-2 font-body text-lead font-bold">{stop && shown !== null ? when(shown, stop.date.replace(" ", "\u00a0")) : `${stops[current].city} was the last stop`}</p>
      <p className="font-body text-body">{stop?.happening ?? `${stops.length} cities, all the way from ${stops[0].city}.`}</p>
    </div>
  );
}

type RoadProps = TripProps & { road: ReturnType<typeof buildRoad>; shown: number | null; onPick: (index: number) => void };

function Road({ stops, current, road, shown, onPick }: RoadProps) {
  /** Before the trip the auto waits at the first city. */
  const at = Math.max(current, 0);
  const reduced = useReducedMotion();
  const here = useRef<HTMLDivElement>(null);
  const seen = useInView(here, { once: true, margin: "0px 0px -5% 0px" });
  /** Counted in stops, see `locate`. */
  const progress = useMotionValue(at);
  /** The two cities this drive runs between. It pulls over at these and drives straight through any others. */
  const ends = useMotionValue([at, at]);

  useEffect(() => {
    if (reduced || !seen) {
      // Until someone looks, the auto waits one city back, so the first thing they see is it driving in.
      const wait = reduced ? at : Math.max(at - 1, 0);
      progress.jump(wait);
      return ends.set([wait, at]);
    }
    ends.set([Math.round(progress.get()), at]);
    const drive = animate(progress, at, { duration: 1.2, ease: [0.45, 0, 0.2, 1] });
    return () => drive.stop();
  }, [at, ends, progress, reduced, seen]);

  const spot = useTransform(() => {
    const value = progress.get();
    const { x, y } = road.locate(value);
    // It leaves its parking spot, drives on the road, and pulls over again at the other end.
    const nearest = Math.round(value);
    const pull = ends.get().includes(nearest) ? Math.max(0, 1 - Math.abs(value - nearest) * 2.5) : 0;
    const park = parkAt(stops[nearest].city);
    return {
      x: x + onTheRoad[0] + (park[0] - onTheRoad[0]) * pull,
      y: y + onTheRoad[1] + (park[1] - onTheRoad[1]) * pull,
    };
  });
  const x = useTransform(spot, (p) => `${(p.x / road.width) * 100}%`);
  const y = useTransform(spot, (p) => `${(p.y / road.height) * 100}%`);
  const driven = useTransform(progress, (value) => road.locate(value).driven);

  const place = (p: { x: number; y: number }) => ({ left: `${(p.x / road.width) * 100}%`, top: `${(p.y / road.height) * 100}%` });

  return (
    <div className="route-road" style={{ aspectRatio: `${road.width} / ${road.height}` }}>
      <svg aria-hidden viewBox={`0 0 ${road.width} ${road.height}`} className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={road.path} stroke="var(--color-ink)" strokeWidth={22} />
        <path d={road.path} stroke="var(--color-white)" strokeWidth={2.5} strokeDasharray="9 10" strokeLinecap="butt" />
        <motion.path d={road.path} stroke="var(--color-rani)" strokeWidth={13} style={{ pathLength: driven }} />
        {road.points.map((point, i) => (
          <g key={stops[i].city} transform={`translate(${point.x} ${point.y}) scale(0.66)`}>
            <RouteMarker state={stateOf(i, current)} />
          </g>
        ))}
      </svg>

      <div ref={here} aria-hidden className="absolute" style={place(road.points[at])} />

      <ol aria-label="Cities on the route, north to south">
        {stops.map((stop, i) => (
          <li key={stop.city} className="absolute size-0" style={place(road.points[i])} aria-current={i === current ? "step" : undefined}>
            <button
              type="button"
              id={`stop-${i}`}
              aria-pressed={i === shown}
              onClick={() => onPick(i)}
              className={cn("group absolute flex items-center whitespace-nowrap rounded-control leading-none", sides[layout[stop.city]?.side ?? "right"])}
            >
              <span
                className={cn(
                  "rounded-[0.5rem] px-1.5 py-1 text-small leading-none transition-colors duration-150 xl:text-lead xl:leading-none",
                  i === shown ? "bg-mint font-bold text-ink" : "font-semibold group-hover:bg-ink",
                )}
              >
                {stop.city}
              </span>
              <span className="sr-only">, {routeStateLabel[stateOf(i, current)].toLowerCase()}</span>
            </button>
          </li>
        ))}
      </ol>

      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ x, y }}>
        <Auto decorative sizes="80px" className="route-auto" />
      </motion.div>
    </div>
  );
}
