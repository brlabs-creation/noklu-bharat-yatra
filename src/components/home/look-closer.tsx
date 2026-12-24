"use client";

import { useRef } from "react";

/** The picture under the pointer comes closer, so the brush strokes can be seen. */
export function LookCloser({ children }: { children: React.ReactNode }) {
  const inside = useRef<HTMLDivElement>(null);
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    inside.current!.style.transformOrigin = `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`;
  };
  return (
    <div onPointerMove={move} className="group overflow-clip rounded-cell">
      <div ref={inside} className="transition-[scale] duration-300 ease-road motion-safe:[@media(hover:hover)]:group-hover:scale-[1.9]">{children}</div>
    </div>
  );
}
