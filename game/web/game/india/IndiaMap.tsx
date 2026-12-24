"use client";

import { STATES, placeById, type Place } from "@auto-chaos/game-core";
import { Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LABELS, MAP, STATE_COLORS, project, type Box } from "./geo";
import { JOURNEY, journeyStops } from "./journey";
import type { Passport } from "./passport";

export type Mode = "roam" | "journey";
type View = { x: number; y: number; w: number };

const FULL: View = { x: -10, y: -10, w: MAP.width + 20 };
const NEAREST = 90;
/** Too small to hit with a finger while the whole country is in view, so they get a round handle. */
const TINY = ["chandigarh", "delhi", "goa", "sikkim", "tripura", "puducherry", "lakshadweep", "andaman-and-nicobar-islands", "dadra-and-nagar-haveli-and-daman-and-diu"];
const INK = "#241547";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A view that shows the whole box, with room around it. */
const around = ([x0, y0, x1, y1]: Box, aspect: number): View => {
  const w = Math.min(FULL.w, Math.max(NEAREST, (x1 - x0) * 1.5, (y1 - y0) * 1.35 * aspect));
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - w / aspect / 2, w };
};

type Props = { state: string | null; city: string | null; mode: Mode; passport: Passport; onState: (id: string) => void; onCity: (place: Place) => void };

/** India as a drawing you can touch: every state is its real outline. */
export function IndiaMap({ state, city, mode, passport, onState, onCity }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [aspect, setAspect] = useState(MAP.width / MAP.height);
  const [width, setWidth] = useState(0);
  const whole = useMemo<View>(() => {
    // The whole country, in the middle of whatever shape the map area has. The flag in the north needs some sky.
    const sky = mode === "journey" ? 110 : 0;
    const w = Math.max(FULL.w, (MAP.height + 20 + sky) * aspect);
    return { x: MAP.width / 2 - w / 2, y: (MAP.height - sky) / 2 - w / aspect / 2, w };
  }, [aspect, mode]);
  const [view, setView] = useState<View>(FULL);
  const [hover, setHover] = useState<string | null>(null);
  const live = useRef(view);
  const flight = useRef(0);

  const show = useCallback((next: View) => {
    live.current = next;
    setView(next);
  }, []);
  const fly = useCallback(
    (to: View) => {
      cancelAnimationFrame(flight.current);
      const ms = calm() ? 1 : 420;
      const from = live.current;
      const began = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - began) / ms);
        const k = 1 - (1 - t) ** 3;
        show({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, w: from.w + (to.w - from.w) * k });
        if (t < 1) flight.current = requestAnimationFrame(step);
      };
      flight.current = requestAnimationFrame(step);
    },
    [show],
  );
  useEffect(() => () => cancelAnimationFrame(flight.current), []);

  // Measured before the first paint, so the map never shifts under a finger that is already on its way.
  useLayoutEffect(() => {
    const el = svg.current!;
    const measure = () => el.clientHeight > 0 && (setAspect(el.clientWidth / el.clientHeight), setWidth(el.clientWidth));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const fitted = useRef(0);
  useLayoutEffect(() => {
    const to = state && mode === "roam" ? around(MAP.states[state]!.box, aspect) : whole;
    // A new screen shape is not a journey. Sliding there would move the map from under a finger.
    if (fitted.current !== aspect) {
      fitted.current = aspect;
      cancelAnimationFrame(flight.current);
      show(to);
    } else fly(to);
  }, [state, mode, aspect, whole, fly, show]);

  const zoom = useCallback(
    (factor: number, at?: [number, number]) => {
      const v = live.current;
      const w = Math.min(whole.w * 1.15, Math.max(NEAREST, v.w * factor));
      const [cx, cy] = at ?? [v.x + v.w / 2, v.y + v.w / aspect / 2];
      const k = w / v.w;
      return { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w };
    },
    [aspect, whole],
  );
  const onMap = useCallback((clientX: number, clientY: number): [number, number] => {
    const box = svg.current!.getBoundingClientRect();
    const v = live.current;
    return [v.x + ((clientX - box.left) / box.width) * v.w, v.y + ((clientY - box.top) / box.width) * v.w];
  }, []);

  // React listens to the wheel passively, and then the page would scroll along.
  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(flight.current);
      show(zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), onMap(e.clientX, e.clientY)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoom, show, onMap]);

  // One finger moves the map, two fingers zoom it. A press that moved is not a tap on a state.
  const fingers = useRef(new Map<number, [number, number]>());
  const moved = useRef(0);
  const down = (e: React.PointerEvent) => {
    if (fingers.current.size === 0) moved.current = 0;
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const move = (e: React.PointerEvent) => {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    const [dx, dy] = [e.clientX - old[0], e.clientY - old[1]];
    const width = svg.current!.clientWidth;
    moved.current += Math.hypot(dx, dy);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (moved.current < 6) return;
    if (!svg.current!.hasPointerCapture(e.pointerId)) svg.current!.setPointerCapture(e.pointerId);
    cancelAnimationFrame(flight.current);
    const v = live.current;
    if (other) {
      const was = Math.hypot(old[0] - other[0], old[1] - other[1]);
      const is = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
      if (was > 10 && is > 10) show(zoom(was / is, onMap((e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2)));
    } else show({ ...v, x: Math.min(MAP.width, Math.max(-v.w, v.x - (dx / width) * v.w)), y: Math.min(MAP.height, Math.max(-v.w / aspect, v.y - (dy / width) * v.w)) });
  };
  const up = (e: React.PointerEvent) => void fingers.current.delete(e.pointerId);
  const tapped = (run: () => void) => () => moved.current < 6 && run();
  const byKey = (run: () => void) => (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    run();
  };

  /** Keeps pins and letters the same size on the screen while the map grows. */
  const px = view.w / (width || 700);
  const pin = px * (width < 480 ? 0.78 : 1);
  const near = view.w < 620;
  const current = state ? STATES.find((s) => s.id === state) : undefined;
  const named = hover ?? (state && !near ? state : null);
  // The chosen city writes its name first. Others only where it covers no name and no pin.
  const taken: [number, number, number, number][] = [];
  const spots = [...(current?.cities ?? [])]
    .map((place) => ({ place, x: project(place.lat, place.lon)[0], y: project(place.lat, place.lon)[1], named: false }))
    .sort((a, b) => Number(b.place.id === city) - Number(a.place.id === city) || a.y - b.y);
  for (const spot of spots) {
    const half = spot.place.cityName.length * 4.4 * pin;
    const box: [number, number, number, number] = [spot.x - half, spot.y + 5 * pin, spot.x + half, spot.y + 23 * pin];
    const free = ([x0, y0, x1, y1]: typeof box) => box[2] < x0 || box[0] > x1 || box[3] < y0 || box[1] > y1;
    spot.named = spot.place.id === city || (taken.every(free) && spots.every((o) => o === spot || free([o.x - 12 * pin, o.y - 33 * pin, o.x + 12 * pin, o.y + 2 * pin])));
    if (spot.named) taken.push(box);
  }
  spots.sort((a, b) => Number(a.place.id === city) - Number(b.place.id === city) || a.y - b.y);
  const route = useMemo(() => journeyStops().map((stop) => ({ ...stop, at: project(placeById(stop.place).lat, placeById(stop.place).lon) })), []);
  const path = route.map(({ at: [x, y] }, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

  return (
    <div className="relative size-full overflow-hidden rounded-[22px] bg-[#bfe5ee]">
      <svg
        ref={svg}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.w / aspect}`}
        className="size-full cursor-grab touch-none select-none active:cursor-grabbing"
        role="group"
        aria-label="Map of India. Choose a state."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {/* A second outline below gives the land a cut-out edge. */}
        <g aria-hidden="true" transform={`translate(0 ${5 * px})`}>
          {STATES.map((s) => (
            <path key={s.id} d={MAP.states[s.id]!.d} fill="#5f94a6" stroke="#5f94a6" strokeWidth={5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          ))}
        </g>
        {STATES.map((s) => {
          const lit = s.id === state || s.id === hover;
          const been = s.cities.some((c) => passport[c.id]?.arrived);
          return (
            <path
              key={s.id}
              d={MAP.states[s.id]!.d}
              tabIndex={0}
              role="button"
              aria-pressed={s.id === state}
              aria-label={`${s.name}${been ? ", visited" : ""}`}
              className="map-state cursor-pointer"
              data-dim={(mode === "roam" && state !== null && near && s.id !== state) || undefined}
              fill={STATE_COLORS[s.id]}
              stroke={lit ? INK : "#fff8ea"}
              strokeWidth={lit ? 3 : 1.4}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              onClick={tapped(() => onState(s.id))}
              onKeyDown={byKey(() => onState(s.id))}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(s.id)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(s.id)}
              onBlur={() => setHover(null)}
            />
          );
        })}
        {/* The chosen outline goes on top, or its neighbours would cover half of it. */}
        {[state, hover].map((id, i) => id && <path key={i} aria-hidden="true" d={MAP.states[id]!.d} className={i === 0 ? "map-chosen" : ""} fill="none" stroke={i === 0 ? INK : "#fff"} strokeWidth={i === 0 ? 4 : 3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" pointerEvents="none" />)}

        <g aria-hidden="true" pointerEvents="none" className="font-display" fontWeight={700} textAnchor="middle" fill={INK}>
          {!near &&
            Object.entries(LABELS).map(([id, [text, x, y, size = 1]]) => {
              const letters = Math.min(20 * size, 15.5 * px * size);
              // Too small to read is worse than no name. Touching the state still shows it.
              return (
                letters / px >= 8.5 && (
                  <text key={id} x={x} y={y} fontSize={letters} opacity={0.86}>
                    {text}
                  </text>
                )
              );
            })}
        </g>

        {!near &&
          mode === "roam" &&
          TINY.map((id) => {
            const spot = STATES.find((s) => s.id === id)!.cities[0]!;
            const [x, y] = project(spot.lat, spot.lon);
            return <circle key={id} cx={x} cy={y} r={7 * px} fill={STATE_COLORS[id]} stroke={INK} strokeWidth={2.5 * px} className="cursor-pointer" aria-hidden="true" onClick={tapped(() => onState(id))} onPointerEnter={(e) => e.pointerType === "mouse" && setHover(id)} onPointerLeave={() => setHover(null)} />;
          })}

        {mode === "journey" && (
          <g pointerEvents="none">
            <path d={path} fill="none" stroke="#fff" strokeWidth={8 * px} strokeLinecap="round" />
            <path d={path} fill="none" stroke="#c2145c" strokeWidth={4 * px} strokeLinecap="round" strokeDasharray={`${3 * px} ${9 * px}`} className="map-route" />
            {route.map(({ place, at: [x, y], reached }, i) => (
              <g key={place} transform={`translate(${x} ${y}) scale(${px})`}>
                <path d="M0 2V-34" stroke={INK} strokeWidth="4" strokeLinecap="round" />
                <path d="M2-34 26-26 2-17Z" fill={reached ? "#0b7f7c" : "#ffb21a"} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
                <text x={i === 0 ? 14 : -10} y={i === 0 ? 4 : -40} textAnchor={i === 0 ? "start" : "middle"} className="font-display" fontWeight={800} fontSize="17" fill={INK} stroke="#fff8ea" strokeWidth="5" paintOrder="stroke">
                  {placeById(place).cityName}
                </text>
              </g>
            ))}
            <g transform={`translate(${route[Math.max(0, route.filter((r) => r.reached).length - 1)]!.at.join(" ")}) translate(${-26 * px} ${-10 * px}) scale(${px})`}>
              <AutoPin />
            </g>
          </g>
        )}

        {near &&
          mode === "roam" &&
          spots.map(({ place, x, y, named }) => {
            const chosen = place.id === city;
            const been = passport[place.id]?.arrived;
            return (
              <g key={place.id} transform={`translate(${x} ${y}) scale(${pin})`} tabIndex={0} role="button" aria-pressed={chosen} aria-label={place.cityName} className="map-pin cursor-pointer" onClick={tapped(() => onCity(place))} onKeyDown={byKey(() => onCity(place))}>
                <circle r="24" fill="transparent" />
                <ellipse cy="2" rx="8" ry="3.5" fill={INK} opacity="0.35" />
                <path d={chosen ? "M0 2C-9-12-17-20-17-31a17 17 0 0 1 34 0C17-20 9-12 0 2Z" : "M0 2C-6-7-12-13-12-21a12 12 0 0 1 24 0C12-13 6-7 0 2Z"} fill={chosen ? "#c2145c" : been ? "#0b7f7c" : "#fff8ea"} stroke={INK} strokeWidth="2.5" />
                {been ? <path d={chosen ? "m-7-31 5 5 9-10" : "m-5-21 4 4 7-8"} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /> : <circle cy={chosen ? -31 : -21} r={chosen ? 6 : 4.5} fill={chosen ? "#fff" : "#c2145c"} />}
                {named && (
                  <text y="19" textAnchor="middle" className="font-display" fontWeight={800} fontSize={chosen ? 17 : 15} fill={INK} stroke="#fff8ea" strokeWidth="5" paintOrder="stroke">
                    {place.cityName.replace(/ \(.*/, "")}
                  </text>
                )}
                {chosen && (
                  <g className="map-hop">
                    <g transform="translate(0 -50)">
                      <AutoPin />
                    </g>
                  </g>
                )}
              </g>
            );
          })}
      </svg>

      {named && mode === "roam" && (
        <p aria-hidden="true" className="chip pointer-events-none absolute top-3 left-3 max-w-[70%] text-lg">
          {STATES.find((s) => s.id === named)?.name}
        </p>
      )}
      <div className="absolute right-3 bottom-3 grid gap-2">
        <button type="button" className="btn size-12 min-h-0! p-0! short:size-11" aria-label="Zoom in" onClick={() => fly(zoom(0.6))}>
          <Plus aria-hidden="true" className="size-5" />
        </button>
        <button type="button" className="btn size-12 min-h-0! p-0! short:size-11" aria-label="Zoom out" onClick={() => fly(zoom(1.65))}>
          <Minus aria-hidden="true" className="size-5" />
        </button>
      </div>
      {near && (
        <div className="absolute bottom-3 left-3">
          <button type="button" className="btn min-h-11! px-3.5! text-base!" onClick={() => fly(whole)}>
            All of India
          </button>
        </div>
      )}
      {mode === "journey" && !JOURNEY.confirmed && <p className="absolute bottom-3 left-3 max-w-40 max-md:hidden short:hidden rounded-xl bg-white px-3 py-1.5 text-sm leading-tight font-semibold">The road between is not announced yet.</p>}
    </div>
  );
}

/** A tiny pink auto, 44 units wide, standing on 0. */
function AutoPin() {
  return (
    <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
      <path d="M-20-6v-10q0-13 12-13H8q9 0 11 13l3 10Z" fill="#ff3d8b" />
      <path d="M-22-23q2-9 14-9H8q8 0 11 9Z" fill="#fff4df" />
      <path d="M-11-22h9v9h-9Zm13 0h7l3 9H2Z" fill="#bfe5ee" />
      <circle cx="-11" cy="-4" r="5" fill={INK} />
      <circle cx="14" cy="-4" r="5" fill={INK} />
      <path d="M-6-32q-1-11 6-11t6 11Z" fill="#ff9a3d" />
    </g>
  );
}
