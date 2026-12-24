"use client";

import { Loader2, Wifi, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { director } from "../director";
import { me, serverNow, useOnline } from "../online/store";
import { useGame } from "../store";
import { ROLE_COPY } from "./copy";
import { LOST } from "./netCopy";

const SLOW_MS = 180;

export function useSecondsLeft(until: number, serverTime = false): number {
  const left = () => Math.max(0, Math.ceil((until - (serverTime ? serverNow() : Date.now())) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    const id = setInterval(() => setSeconds(left()), 250);
    return () => clearInterval(id);
  });
  return seconds;
}

/** Always says in words how the connection is doing. */
export function PingChip() {
  const { ping, link } = useOnline();
  if (link !== "online") return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5 font-semibold text-ink-soft tabular-nums">
      <Wifi aria-hidden="true" className="size-4" />
      {ping === 0 ? "Connected" : ping > SLOW_MS ? `Slow, ${ping} ms` : `Good, ${ping} ms`}
    </span>
  );
}

/** Small notes under the score while the run goes on: who dropped out, and whether this connection is slow. */
export function CrewNotices() {
  const room = useOnline((s) => s.room);
  const ping = useOnline((s) => s.ping);
  const mine = me(room);
  const covered = room?.crew.filter((p) => p.autopilot && p.role && p.id !== room.meId) ?? [];
  if (covered.length === 0 && ping <= SLOW_MS && !mine?.autopilot) return null;
  return (
    <ul className="mt-2 grid gap-1" aria-live="polite">
      {covered.map((p) => (
        <li key={p.id} className="chip justify-self-start text-sm">
          {p.name} {p.status === "gone" ? "left" : p.status === "away" ? "dropped out" : "is away"}. Autopilot is {ROLE_COPY[p.role as keyof typeof ROLE_COPY].name}
        </li>
      ))}
      {mine?.autopilot && <li className="chip justify-self-start text-sm">Autopilot is holding your seat</li>}
      {ping > SLOW_MS && <li className="chip justify-self-start text-sm">Slow connection, {ping} ms</li>}
    </ul>
  );
}

function Cover({ children, label, urgent = false }: { children: React.ReactNode; label: string; urgent?: boolean }) {
  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-ink/80 p-6 text-center text-white" role={urgent ? "alert" : "status"} aria-label={label}>
      {children}
    </div>
  );
}

export function Connecting() {
  return (
    <Cover label="Connecting">
      <Loader2 aria-hidden="true" className="size-14 text-marigold motion-safe:animate-spin" />
      <h2 className="font-display text-3xl leading-tight font-extrabold">Finding your auto…</h2>
      <button type="button" className="btn mt-2" onClick={() => director.leaveRoom()}>
        Cancel
      </button>
    </Cover>
  );
}

export function Reconnecting() {
  const until = useOnline((s) => s.seatHeldUntil);
  const playing = useGame((s) => s.phase === "playing");
  const seconds = useSecondsLeft(until);
  return (
    <Cover label="Reconnecting" urgent>
      <WifiOff aria-hidden="true" className="size-14 text-marigold" />
      <h2 className="font-display text-3xl leading-tight font-extrabold">Connection lost</h2>
      <p className="max-w-sm text-lg" aria-live="off">
        Getting you back in. Your seat is yours for {seconds} more seconds.
        {playing && " Autopilot is covering for you."}
      </p>
      <button type="button" className="btn mt-2" onClick={() => director.leaveRoom()}>
        Leave the crew
      </button>
    </Cover>
  );
}

export function LostScreen() {
  const lost = useOnline((s) => s.lost) ?? "connection";
  const [title, text] = LOST[lost];
  return (
    <Cover label={title} urgent>
      <WifiOff aria-hidden="true" className="size-14 text-marigold" />
      <h2 className="font-display text-3xl leading-tight font-extrabold">{title}</h2>
      <p className="max-w-sm text-lg">{text}</p>
      <button type="button" className="btn btn-main mt-2" onClick={() => director.leaveRoom()}>
        Back to the start
      </button>
    </Cover>
  );
}
