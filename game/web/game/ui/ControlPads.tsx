"use client";

import { RULES, type AbilityId, type Role } from "@auto-chaos/game-core";
import { ArrowBigLeft, ArrowBigRight, ArrowBigUpDash, Hand, Magnet, Shield, Siren, Undo2, Redo2, Zap, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import type { Action } from "../controls";
import { director } from "../director";
import { useGame, type SeatMode } from "../store";
import { LaneMap } from "./LaneMap";
import { ROLE_COPY } from "./copy";

type PadProps = {
  action: Action;
  label: string;
  hint: string;
  icon: LucideIcon;
  small: boolean;
  wait?: number;
  chosen?: boolean;
  live?: boolean;
  color?: string;
  /** Extra state for screen readers, such as charges left. */
  detail?: string;
  badge?: number;
};

function Pad({ action, label, hint, icon: Icon, small, wait = 0, chosen, live, color, detail, badge }: PadProps) {
  const style = { "--wait": Math.min(1, Math.max(0, wait)), ...(color && { "--role": color }) } as CSSProperties;
  return (
    <button
      type="button"
      className={`btn pad ${small ? "pad-small" : ""}`}
      style={style}
      data-action={action}
      data-chosen={chosen || undefined}
      data-live={live || undefined}
      aria-label={detail ? `${label}, ${detail}` : label}
      aria-pressed={chosen}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        director.pad.press(action, `touch:${e.pointerId}`);
      }}
      onPointerUp={(e) => director.pad.release(action, `touch:${e.pointerId}`)}
      onPointerCancel={(e) => director.pad.release(action, `touch:${e.pointerId}`)}
      onLostPointerCapture={(e) => director.pad.release(action, `touch:${e.pointerId}`)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // detail 0 means a keyboard or screen reader pressed it, so no pointer events were sent.
        if (e.detail !== 0) return;
        director.pad.press(action, "assist");
        setTimeout(() => director.pad.release(action, "assist"), 160);
      }}
    >
      <Icon aria-hidden="true" className={small ? "size-6" : "size-8 lg:size-9"} strokeWidth={2.4} />
      <span className="leading-none">{label}</span>
      <kbd aria-hidden="true">{hint}</kbd>
      {badge !== undefined && (
        <span aria-hidden="true" className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-ink text-xs text-white">
          {badge}
        </span>
      )}
    </button>
  );
}

/** Steering by degrees: the further the finger is from the middle, the harder the auto turns. */
function SlidePad({ small }: { small: boolean }) {
  const thumb = useRef<HTMLSpanElement>(null);
  const finger = useRef<number | null>(null);
  const show = (box: HTMLElement, value: number) => {
    const reach = (box.clientWidth - thumb.current!.offsetWidth) / 2;
    thumb.current!.style.transform = `translateX(${value * reach}px)`;
    box.setAttribute("aria-valuenow", String(Math.round(value * 100)));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== finger.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const reach = (box.width - thumb.current!.offsetWidth) / 2;
    const value = Math.min(1, Math.max(-1, (e.clientX - box.left - box.width / 2) / reach));
    show(e.currentTarget, value);
    director.pad.slide(value);
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== finger.current) return;
    finger.current = null;
    show(e.currentTarget, 0);
    director.pad.slide(0);
  };
  // Leaving the screen in the middle of a turn must not leave the wheel turned.
  useEffect(() => () => director.pad.slide(0), []);
  return (
    <div
      role="slider"
      aria-label="Steer"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={0}
      tabIndex={0}
      className={`slide ${small ? "pad-small" : ""}`}
      onPointerDown={(e) => {
        if (e.button !== 0 || finger.current !== null) return;
        finger.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <ArrowBigLeft data-action="steer_left" aria-hidden="true" className="size-8" strokeWidth={2.4} />
      <span className="self-end pb-1.5 text-sm leading-none">Steer</span>
      <ArrowBigRight data-action="steer_right" aria-hidden="true" className="size-8" strokeWidth={2.4} />
      <span ref={thumb} className="slide-thumb" aria-hidden="true" />
    </div>
  );
}

const ABILITIES: { id: AbilityId; label: string; icon: LucideIcon; key: string }[] = [
  { id: "shield", label: "Shield", icon: Shield, key: "1" },
  { id: "turbo", label: "Turbo", icon: Zap, key: "2" },
  { id: "magnet", label: "Magnet", icon: Magnet, key: "3" },
];

function Group({ role, children, className = "" }: { role: Role; children: React.ReactNode; className?: string }) {
  return (
    <div role="group" aria-label={`${ROLE_COPY[role].name} controls`} className={`pad-row pointer-events-auto flex items-end gap-2.5 ${className}`} style={{ "--role": ROLE_COPY[role].color } as CSSProperties}>
      {children}
    </div>
  );
}

/** Left-hand and right-hand halves of one role's controls. */
function useHalves(role: Role, small: boolean, solo: boolean): [React.ReactNode, React.ReactNode] {
  const hud = useGame((s) => s.hud);
  const slide = useGame((s) => s.steering === "slide");
  switch (role) {
    case "driver":
      return [
        <Group key="l" role={role}>
          {slide ? (
            <SlidePad small={small} />
          ) : (
            <>
              <Pad small={small} action="steer_left" label="Left" hint={solo ? "←" : "A"} icon={ArrowBigLeft} />
              <Pad small={small} action="steer_right" label="Right" hint={solo ? "→" : "D"} icon={ArrowBigRight} />
            </>
          )}
        </Group>,
        <Group key="r" role={role}>
          <Pad small={small} action="brake" label="Brake" hint={solo ? "↓" : "S"} icon={Hand} />
        </Group>,
      ];
    case "navigator": {
      const open = Boolean(hud?.fork);
      const choice = hud?.fork?.choice;
      return [
        <Group key="l" role={role}>
          <Pad small={small} action="route_left" label="Go left" hint={solo ? "←" : "Q"} icon={Undo2} wait={open ? 0 : 1} live={open && !choice} chosen={choice === "left"} detail={open ? "road splits now" : "no split ahead"} />
          <Pad small={small} action="route_right" label="Go right" hint={solo ? "→" : "E"} icon={Redo2} wait={open ? 0 : 1} live={open && !choice} chosen={choice === "right"} detail={open ? "road splits now" : "no split ahead"} />
        </Group>,
        <Group key="r" role={role} className="flex-col items-end!">
          {solo && <LaneMap />}
          <Pad small={small} action="ping" label="Ping" hint={solo ? "↑" : "W"} icon={Siren} wait={(hud?.pingCooldown ?? 0) / RULES.navigator.pingCooldownS} />
        </Group>,
      ];
    }
    case "jelly_master":
      return [
        <Group key="l" role={role}>
          <Pad small={small} action="balance_left" label="Lean left" hint="←" icon={Undo2} live={(hud?.lean ?? 0) > 0.45} />
          <Pad small={small} action="balance_right" label="Lean right" hint="→" icon={Redo2} live={(hud?.lean ?? 0) < -0.45} />
        </Group>,
        <Group key="r" role={role}>
          <Pad small={small} action="bounce" label="Bounce" hint="↑" icon={ArrowBigUpDash} wait={(hud?.bounceCooldown ?? 0) / RULES.jelly.bounceCooldownS} />
        </Group>,
      ];
    case "chaos_manager": {
      const pads = ABILITIES.map(({ id, label, icon, key }) => {
        const s = hud?.abilities[id];
        const wait = !s ? 0 : s.active > 0 ? 0 : s.charges === 0 ? 1 : s.cooldown / RULES.abilities[id].cooldownS;
        return <Pad key={id} small={small} action={id} label={label} hint={key} icon={icon} wait={wait} live={Boolean(s && s.active > 0)} badge={s?.charges ?? 0} detail={`${s?.charges ?? 0} left${wait > 0 ? ", recharging" : ""}`} />;
      });
      // Alone there is a power under each thumb. Sharing a screen, they stay together.
      return [
        <Group key="l" role={role}>{small ? pads : pads.slice(0, 1)}</Group>,
        small ? null : <Group key="r" role={role}>{pads.slice(1)}</Group>,
      ];
    }
  }
}

function SoloPads({ role }: { role: Role }) {
  const [left, right] = useHalves(role, false, true);
  return (
    <div className="flex items-end justify-between">
      {left}
      {right}
    </div>
  );
}

/** All four roles, two per side, so the middle of the road stays clear. */
function CrewPads() {
  const driver = useHalves("driver", true, false);
  const jelly = useHalves("jelly_master", true, false);
  const navigator = useHalves("navigator", true, false);
  const chaos = useHalves("chaos_manager", true, false);
  return (
    <div className="flex items-end justify-between portrait:flex-col portrait:items-stretch portrait:gap-2">
      <div className="flex flex-col gap-3 portrait:flex-col-reverse">
        <div className="pad-row flex gap-2.5 portrait:justify-between">{navigator}</div>
        <div className="pad-row flex gap-2.5 portrait:justify-between">{driver}</div>
      </div>
      <div className="flex flex-col items-end gap-3 portrait:items-stretch">
        <div className="pad-row flex gap-2.5 portrait:justify-between">{chaos}</div>
        <div className="pad-row flex gap-2.5 portrait:justify-between">{jelly}</div>
      </div>
    </div>
  );
}

export function ControlPads({ mode }: { mode: SeatMode }) {
  const over = useGame((s) => s.ending !== null);
  // Nothing is left to steer while the last picture plays.
  if (mode === "watch" || over) return null;
  return <div className="safe pointer-events-none absolute inset-x-0 bottom-0">{mode === "all" ? <CrewPads /> : <SoloPads role={mode} />}</div>;
}
