"use client";

import { ROLES, type Role } from "@auto-chaos/game-core";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/engine";
import { actionForKey, type Action } from "../controls";
import { identity } from "../identity";
import { useGame } from "../store";
import { JellyIcon } from "./JellyIcon";
import { VERB } from "./Jobs";
import { ROLE_COPY } from "./copy";

type Move = { action: Action; label: string; key: string; tilt?: number };
const LESSON: Record<Role, { tip: string; moves: Move[] }> = {
  driver: {
    tip: "Slow down before yellow stripes. Swerve around potholes and barriers.",
    moves: [
      { action: "steer_left", label: "Left", key: "←", tilt: -18 },
      { action: "steer_right", label: "Right", key: "→", tilt: 18 },
      { action: "brake", label: "Brake", key: "↓" },
    ],
  },
  navigator: {
    tip: "Your map shows trouble the others cannot see yet. Mark the clear lane for everyone. A ping makes the next hit hurt less. Risky roads pay twice as much as safe ones.",
    moves: [
      { action: "mark_middle", label: "Mark lane", key: "2" },
      { action: "route_right", label: "Go right", key: "→", tilt: 18 },
      { action: "ping", label: "Ping", key: "↑" },
    ],
  },
  jelly_master: {
    tip: "Push the opposite way to the wobble. Bounce just before a bump, and again at the next one: a row pays more. Hammering the button costs jelly.",
    moves: [
      { action: "balance_left", label: "Lean left", key: "←", tilt: -18 },
      { action: "balance_right", label: "Lean right", key: "→", tilt: 18 },
      { action: "bounce", label: "Bounce", key: "↑" },
    ],
  },
  chaos_manager: {
    tip: "One tap fires. Shield stops one crash. Turbo is fast and bumpy. Magnet pulls in jelly drops. Every 25 drops charge one power again.",
    moves: [
      { action: "shield", label: "Shield", key: "1" },
      { action: "turbo", label: "Turbo", key: "2" },
      { action: "magnet", label: "Magnet", key: "3" },
    ],
  },
};

/** One short lesson for each seat. Pressing the real controls ticks them off. */
export function HowTo({ first = "driver", onClose }: { first?: Role; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const look = useGame((s) => s.look);
  const [role, setRole] = useState<Role>(first);
  const [done, setDone] = useState<Action[]>([]);
  const [last, setLast] = useState<Move | null>(null);
  const [learned, setLearned] = useState(() => identity.learned);
  const { tip, moves } = LESSON[role];
  const all = moves.every((m) => done.includes(m.action));

  const press = (move: Move) => {
    audio.unlock();
    audio.tap();
    setDone((d) => (d.includes(move.action) ? d : [...d, move.action]));
    setLast(move);
  };
  const pick = (next: Role) => {
    setRole(next);
    setDone([]);
    setLast(null);
  };
  const gotIt = () => {
    identity.learn(role);
    const now = identity.learned.length ? identity.learned : [...learned, role];
    setLearned(now);
    const next = ROLES.find((r) => !now.includes(r));
    if (next) pick(next);
    else onClose();
  };

  useEffect(() => box.current?.showModal(), []);
  useEffect(() => {
    if (!last) return;
    const id = setTimeout(() => setLast(null), 260);
    return () => clearTimeout(id);
  }, [last]);

  return (
    <dialog
      ref={box}
      aria-labelledby="howto-title"
      onClose={onClose}
      onKeyDown={(e) => {
        // Space and Enter on a focused button already press that button.
        if (e.repeat || (e.target instanceof HTMLButtonElement && (e.code === "Space" || e.code === "Enter"))) return;
        const action = actionForKey(e.code, role);
        const move = moves.find((m) => m.action === action);
        if (!move) return;
        e.preventDefault();
        press(move);
      }}
      className="board m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto p-5 text-ink backdrop:bg-ink/60 short:max-w-2xl short:p-3.5"
    >
      <h2 id="howto-title" className="font-display text-3xl leading-none font-extrabold text-pink-deep short:text-2xl">
        How to play
      </h2>
      <p className="mt-1 text-ink-soft short:text-sm">Reach the dhaba with the jelly still on the roof. Each of you has one job.</p>
      <div className="mt-3 grid grid-cols-4 gap-1.5 short:mt-2" role="group" aria-label="Seat">
        {ROLES.map((r) => (
          <button key={r} type="button" aria-pressed={r === role} onClick={() => pick(r)} className={`relative grid min-h-11 cursor-pointer justify-items-center rounded-xl border-3 p-1 text-xs leading-tight font-semibold ${r === role ? "border-pink bg-white" : "border-transparent bg-white/60"}`}>
            <JellyIcon role={r} look={look} className="size-10 short:size-7" />
            {ROLE_COPY[r].name}
            {learned.includes(r) && (
              <span className="absolute top-1 right-1 grid size-5 place-content-center rounded-full bg-teal text-white">
                <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} />
                <span className="sr-only">Learned</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4 short:mt-2">
        <span className="transition-transform duration-200 motion-reduce:transition-none" style={{ transform: last ? `rotate(${last.tilt ?? 0}deg) translateY(${last.tilt ? 0 : -8}px)` : undefined }}>
          <JellyIcon role={role} look={look} className="size-20 short:size-14" />
        </span>
        <p className="text-lg leading-snug short:text-base">
          <strong className="block font-display text-xl leading-tight">
            {VERB[role]}. <span className="font-bold">{ROLE_COPY[role].job}</span>
          </strong>
          {tip}
        </p>
      </div>
      <p className="mt-3 font-semibold short:mt-2" role="status">
        {all ? "That is all there is to it." : "Try each one:"}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2.5">
        {moves.map((m) => (
          <button key={m.action} type="button" className="btn flex-col gap-0.5! text-base!" style={{ "--face": ROLE_COPY[role].color, "--edge": `color-mix(in oklab, ${ROLE_COPY[role].color} 58%, #120829)` } as React.CSSProperties} onClick={() => press(m)}>
            <span className="flex items-center gap-1">
              {done.includes(m.action) && <Check aria-label="Done" className="size-5" strokeWidth={3} />}
              {m.label}
            </span>
            <kbd aria-hidden="true" className="hidden font-sans text-xs font-semibold pointer-fine:block">
              {m.key}
            </kbd>
          </button>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2.5 short:mt-3">
        <button type="button" className="btn bg-white!" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn btn-main short:min-h-12" disabled={!all} onClick={gotIt}>
          Got it
        </button>
      </div>
    </dialog>
  );
}
