"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/cn";
import type { WallHandle } from "./start-wall";

/**
 * The brand checker turned to jelly with WebGPU (vgpu): the same artwork in the same colours, but it sways, bulges under
 * the pointer and shakes when tapped or honked at. The section's own background is the same picture, so it stays
 * where WebGPU is missing or the visitor asked for less motion.
 */
export function JellyWall({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const inView = useInView(canvas, { margin: "100px" });
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = canvas.current;
    const section = node?.closest("section");
    if (!inView || reduced || !node || !section || !("gpu" in navigator)) return;
    let wall: WallHandle | undefined;
    const listeners = new AbortController();

    import("./start-wall")
      .then(({ startWall }) => startWall(node))
      .then((started) => {
        if (listeners.signal.aborted) return started.stop();
        wall = started;
        setLive(true);
        const place = (x: number, y: number) => {
          const area = node.getBoundingClientRect();
          return [x - area.left, y - area.top] as const;
        };
        const on = { signal: listeners.signal, passive: true };
        section.addEventListener("pointermove", (event) => started.touch(...place(event.clientX, event.clientY)), on);
        section.addEventListener("pointerleave", () => started.leave(), on);
        section.addEventListener("click", (event) => {
          // A key press has no place of its own, so the ring starts at the button.
          const box = (event.target as Element).getBoundingClientRect();
          const [x, y] = event.detail ? [event.clientX, event.clientY] : [box.x + box.width / 2, box.y + box.height / 2];
          started.tap(...place(x, y));
        }, on);
      })
      .catch(() => {
        // No WebGPU adapter: the background stays.
      });
    return () => {
      listeners.abort();
      wall?.stop();
      setLive(false);
    };
  }, [inView, reduced]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      data-live={live}
      className={cn("pointer-events-none absolute inset-0 size-full", !live && "opacity-0", className)}
    />
  );
}
