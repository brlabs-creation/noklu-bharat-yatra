"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useMotionValue, useReducedMotion, type MotionValue } from "framer-motion";
import { RouteMarker, routeStateLabel, type RouteState } from "@/components/primitives/route-marker";
import { cn } from "@/lib/cn";

type RoadShape = { path: string; width: number; height: number };

const WIDE: RoadShape = { path: "M50 170C150 20 250 40 330 130S500 260 610 150 800 20 950 110", width: 1000, height: 260 };
const TALL: RoadShape = { path: "M70 90C240 60 330 130 220 200S30 280 110 370 330 380 300 480", width: 360, height: 520 };

/** Where each stop sits along the road, from 0 to 1. */
const at = (index: number, count: number) => (count > 1 ? index / (count - 1) : 0);
const stateOf = (index: number, current: number): RouteState =>
  index < current ? "visited" : index === current ? "current" : "upcoming";

type RouteLineProps = { stops: readonly string[]; current: number; className?: string };

/** Stylised road, not a map. The auto drives from stop to stop when `current` changes. */
export function RouteLine({ stops, current, className }: RouteLineProps) {
  const reduced = useReducedMotion();
  const progress = useMotionValue(at(current, stops.length));

  useEffect(() => {
    const target = at(current, stops.length);
    const drive = animate(progress, target, { duration: reduced ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] });
    return () => drive.stop();
  }, [current, stops.length, progress, reduced]);

  return (
    <div className={className}>
      <Drawing shape={WIDE} stops={stops} current={current} progress={progress} className="hidden w-full md:block" />
      <Drawing shape={TALL} stops={stops} current={current} progress={progress} className="mx-auto w-full max-w-sm md:hidden" />
      <ol className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 md:flex md:justify-between">
        {stops.map((stop, i) => (
          <li key={stop} aria-current={i === current ? "step" : undefined}>
            <span className="block text-heading font-bold">{stop}</span>
            <span className={cn("text-small", i === current && "rounded-control bg-rani px-2 py-1 font-bold text-white")}>
              {routeStateLabel[stateOf(i, current)]}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

type DrawingProps = Required<RouteLineProps> & { shape: RoadShape; progress: MotionValue<number> };

function Drawing({ shape, stops, current, progress, className }: DrawingProps) {
  const road = useRef<SVGPathElement>(null);
  const auto = useRef<SVGGElement>(null);
  const markers = useRef<(SVGGElement | null)[]>([]);

  useEffect(() => {
    const path = road.current;
    if (!path) return;
    const total = path.getTotalLength();
    const place = (node: SVGGElement | null, fraction: number) => {
      const point = path.getPointAtLength(total * fraction);
      node?.setAttribute("transform", `translate(${point.x} ${point.y})`);
    };
    stops.forEach((_, i) => place(markers.current[i], at(i, stops.length)));
    place(auto.current, progress.get());
    return progress.on("change", (value) => place(auto.current, value));
  }, [stops, progress]);

  return (
    <svg aria-hidden viewBox={`0 0 ${shape.width} ${shape.height}`} className={cn("overflow-visible", className)} fill="none">
      <path ref={road} d={shape.path} stroke="var(--color-ink)" strokeWidth={26} strokeLinecap="round" />
      <path d={shape.path} stroke="var(--color-white)" strokeWidth={3} strokeDasharray="16 14" />
      <motion.path d={shape.path} stroke="var(--color-rani)" strokeWidth={12} strokeLinecap="round" style={{ pathLength: progress }} />
      {stops.map((stop, i) => (
        <g key={stop} ref={(node) => { markers.current[i] = node; }}>
          <RouteMarker state={stateOf(i, current)} />
        </g>
      ))}
      <g ref={auto}>
        <image href="/assets/auto/real-auto-rear.webp" x={-38} y={-100} width={76} height={91} />
      </g>
    </svg>
  );
}
