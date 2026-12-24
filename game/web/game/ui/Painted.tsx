"use client";

import type { Role } from "@auto-chaos/game-core";
import type { Look } from "@auto-chaos/shared";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { useGame } from "../store";
import { JellyIcon } from "./JellyIcon";

export type HeroMood = "happy" | "proud" | "worried" | "splat" | "sulky";

const MOUTH: Record<HeroMood, string> = { happy: "M25 42q7 8 14 0", proud: "M23 40q9 12 18 0Z", worried: "M27 45q5-5 10 0", splat: "M26 47q6-6 12 0", sulky: "M26 45h12" };

/** The orange jelly from the roof, flat. Its face says how the run went. */
export function HeroFace({ mood, className = "size-14" }: { mood: HeroMood; className?: string }) {
  const flat = mood === "splat";
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 overflow-visible ${className}`} aria-hidden="true">
      {flat && <path d="M2 58q6-9 14-6 8-6 16-1 9-6 17 1 9-2 13 6Z" fill="#c96d00" />}
      <g transform={flat ? "translate(0 14) scale(1 .78)" : undefined}>
        <path d="M14 56q-7 0-6-8l5-26q3-15 19-15t19 15l5 26q1 8-6 8Z" fill="#ffa313" stroke="#241547" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M18 21q3-8 11-9" stroke="#fff1c9" strokeWidth="4" strokeLinecap="round" fill="none" />
        {flat ? (
          <path d="m20 28 7 7m0-7-7 7m17-7 7 7m0-7-7 7" stroke="#241547" strokeWidth="3.5" strokeLinecap="round" />
        ) : (
          <>
            <circle cx="24" cy="32" r="6.5" fill="#fff" />
            <circle cx="40" cy="32" r="6.5" fill="#fff" />
            <circle cx={mood === "sulky" ? 27 : 25} cy={mood === "sulky" ? 34 : 33} r="3.3" fill="#241547" />
            <circle cx={mood === "sulky" ? 43 : 39} cy={mood === "sulky" ? 34 : 33} r="3.3" fill="#241547" />
            {(mood === "sulky" || mood === "worried") && <path d={mood === "sulky" ? "m17 25 12 4m18-4-12 4" : "m18 26 9-4m19 4-9-4"} stroke="#241547" strokeWidth="3" strokeLinecap="round" />}
          </>
        )}
        <path d={MOUTH[mood]} stroke="#241547" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill={mood === "proud" ? "#8a0f45" : "none"} />
      </g>
      {mood === "proud" && <path d="m18 8 3-13 8 7 4-10 4 10 8-7 2 13Z" fill="#ffe08a" stroke="#241547" strokeWidth="3" strokeLinejoin="round" />}
    </svg>
  );
}

/**
 * A number that rolls to its new value. The real value is always in the page for screen readers and tests,
 * the rolling digits are only painted.
 */
export function Rolling({ label, value, from, ms = 300, least = 50, skip = false }: { label: string; value: number; from?: number; ms?: number; least?: number; skip?: boolean }) {
  const digits = useRef<HTMLSpanElement>(null);
  const shown = useRef(from ?? value);
  const calm = useGame((s) => s.calm);
  useEffect(() => {
    const start = shown.current;
    const paint = (n: number) => {
      shown.current = n;
      if (digits.current) digits.current.dataset.shown = Math.round(n).toLocaleString("en-IN");
    };
    if (skip || calm || Math.abs(value - start) < least) return paint(value);
    let id = 0;
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / ms);
      paint(start + (value - start) * (1 - (1 - t) ** 3));
      if (t < 1) id = requestAnimationFrame(step);
    };
    paint(start);
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value, ms, least, skip, calm]);
  return (
    <span>
      <span className="sr-only">{label} </span>
      <span className="sr-only">{value.toLocaleString("en-IN")}</span>
      <span ref={digits} className="rolling" aria-hidden="true" />
    </span>
  );
}

/** A setting on the painted board: its name on the left, a native control in paint on the right. */
export function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="setting">
      {label}
      {children}
    </label>
  );
}
export const PaintedSlider = (props: Omit<ComponentProps<"input">, "type">) => <input {...props} type="range" className="painted-slider" style={{ "--fill": Number(props.value) / Number(props.max ?? 1) } as React.CSSProperties} />;
export const PaintedSwitch = (props: Omit<ComponentProps<"input">, "type">) => <input {...props} type="checkbox" className="painted-switch" />;
export const PaintedSelect = (props: ComponentProps<"select">) => (
  <span className="painted-select">
    <select {...props} />
  </span>
);

export type Face = { role: Role; look?: Look; name: string; lit: boolean; note?: string };

/** The four seats as faces. A face lights up when that friend wants to go again. */
export function Faces({ faces }: { faces: Face[] }) {
  return (
    <ul className="grid grid-cols-4 gap-2">
      {faces.map((f) => (
        <li key={f.role} className="face" data-lit={f.lit || undefined}>
          <JellyIcon role={f.role} look={f.look} className="size-10 short:size-8" />
          <span className="block w-full line-clamp-2 text-center text-xs leading-tight font-semibold break-words">{f.name}</span>
          {f.note && <span className="sr-only">{f.note}</span>}
        </li>
      ))}
    </ul>
  );
}
