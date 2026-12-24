"use client";

import { RULES, type Lane } from "@auto-chaos/game-core";
import type { Action } from "../controls";
import { MAP_REACH, director } from "../director";
import { useGame, type LaneMap as MapData } from "../store";

const LANES: { lane: Lane; action: Action; label: string; key: string }[] = [
  { lane: -1, action: "mark_left", label: "left", key: "1" },
  { lane: 0, action: "mark_middle", label: "middle", key: "2" },
  { lane: 1, action: "mark_right", label: "right", key: "3" },
];

/** The picture is 90 wide, 30 for each lane. The auto sits at the bottom. */
const W = 90;
const H = 132;
const X = (x: number) => W / 2 + (x / RULES.road.laneOffset) * 30;
const Y = (ahead: number) => H - 8 - (Math.max(0, ahead) / MAP_REACH) * (H - 14);

/** Shapes, not only colours: a cross for anything solid, a hole, a wave and a striped bar. */
function Mark({ kind, x, y }: { kind: MapData["hazards"][number]["kind"]; x: number; y: number }) {
  if (kind === "breaker") return <path d={`M3 ${y}H${W - 3}`} stroke="var(--color-marigold)" strokeWidth="5" strokeDasharray="8 5" />;
  if (kind === "water") return <path d={`M${x - 11} ${y}q5.5 -6 11 0t11 0`} fill="none" stroke="#5fd0ff" strokeWidth="3.4" strokeLinecap="round" />;
  if (kind === "pothole") return <ellipse cx={x} cy={y} rx="9" ry="4.4" fill="#120829" stroke="#b9acd6" strokeWidth="2" />;
  return (
    <g>
      <rect x={x - 12} y={y - 6} width="24" height="12" rx="3" fill="var(--color-danger)" />
      <path d={`M${x - 4} ${y - 3.4}l8 6.8m0 -6.8l-8 6.8`} stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/** Only the Navigator sees this: what is coming before it is in view, and three lanes to mark for everybody. */
export function LaneMap() {
  const map = useGame((s) => s.hud?.map);
  const mark = useGame((s) => s.hud?.mark ?? null);
  if (!map) return null;
  return (
    <div className="pointer-events-auto relative h-38 w-41 overflow-hidden rounded-2xl border-4 border-(--role) bg-[#574f6d] short:h-36 lg:h-52 lg:w-52" role="group" aria-label="Road ahead">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
        {mark !== null && <rect x={(mark + 1) * 30} y={Y(map.markedUntil)} width="30" height={H - Y(map.markedUntil)} fill="#2ff0b4" opacity=".55" />}
        <path d="M30 0V132M60 0V132" stroke="#fff" strokeWidth="1.6" strokeDasharray="7 6" opacity=".6" />
        {map.drops.map((d) => (
          <circle key={d.id} cx={X(d.x)} cy={Y(d.ahead)} r="2.1" fill="#ff8fc4" />
        ))}
        {map.hazards.map((h) => (
          <Mark key={h.id} kind={h.kind} x={X(h.x)} y={Y(h.ahead)} />
        ))}
        {map.split !== null && <path d={`M45 ${Y(map.split) + 7}v-5l-13 -8m13 8l13 -8`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
        <path d={`M45 ${H - 9}l-6 8h12z`} fill="var(--color-pink)" stroke="#fff" strokeWidth="1.4" />
      </svg>
      <div className="absolute inset-0 grid grid-cols-3">
        {LANES.map(({ lane, action, label, key }) => (
          <button
            key={action}
            type="button"
            data-action={action}
            aria-label={`Mark the ${label} lane`}
            aria-pressed={mark === lane}
            className="flex cursor-pointer touch-none items-start justify-center pt-1 data-pressed:bg-white/25"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              director.pad.press(action, `touch:${e.pointerId}`);
            }}
            onPointerUp={(e) => director.pad.release(action, `touch:${e.pointerId}`)}
            onPointerCancel={(e) => director.pad.release(action, `touch:${e.pointerId}`)}
            onPointerLeave={(e) => director.pad.release(action, `touch:${e.pointerId}`)}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              if (e.detail !== 0) return;
              director.pad.press(action, "assist");
              director.pad.release(action, "assist");
            }}
          >
            <kbd aria-hidden="true" className="hidden rounded bg-ink/80 px-1.5 font-sans text-xs font-bold text-white pointer-fine:block">
              {key}
            </kbd>
          </button>
        ))}
      </div>
    </div>
  );
}
