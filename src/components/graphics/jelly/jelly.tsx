"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import type { ProductId } from "@/content/campaign";
import { cn } from "@/lib/cn";
import type { JellyHandle, Rgb } from "./start-jelly";

// The shader needs numbers, so these repeat the product colours in tokens.css.
const flavours: Record<ProductId, { body: Rgb; deep: Rgb; fill: string; shade: string }> = {
  "pulp-fiction": { body: [1, 0.478, 0], deep: [0.82, 0.24, 0.04], fill: "fill-pulp", shade: "fill-pulp-deep/35" },
  "electric-currant": { body: [0.13, 0.36, 0.98], deep: [0, 0.16, 0.62], fill: "fill-cobalt", shade: "fill-ink/30" },
  "cheeky-lychee": { body: [1, 0.18, 0.55], deep: [0.78, 0, 0.36], fill: "fill-rani", shade: "fill-lychee" },
};

/**
 * Wobbling jelly. The SVG is always there; the WebGPU version (vgpu) replaces it only when it is on
 * screen, the browser supports it and the visitor has not asked for less motion.
 */
export function Jelly({ flavour, className }: { flavour: ProductId; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<JellyHandle | null>(null);
  const [live, setLive] = useState(false);
  const inView = useInView(box, { margin: "100px" });
  const reduced = useReducedMotion();
  const look = flavours[flavour];

  useEffect(() => {
    const node = canvas.current;
    if (!inView || reduced || !node || !("gpu" in navigator)) return;
    let cancelled = false;
    import("./start-jelly")
      .then(({ startJelly }) => startJelly(node, look.body, look.deep))
      .then((started) => {
        if (cancelled) return started.stop();
        handle.current = started;
        setLive(true);
      })
      .catch(() => {
        // No WebGPU adapter: the SVG stays.
      });
    return () => {
      cancelled = true;
      handle.current?.stop();
      handle.current = null;
      setLive(false);
    };
  }, [inView, reduced, look]);

  return (
    <div
      ref={box}
      aria-hidden
      data-live={live}
      className={cn("relative aspect-square", className)}
      onPointerMove={(event) => {
        const area = event.currentTarget.getBoundingClientRect();
        handle.current?.poke(
          ((event.clientX - area.left) / area.width - 0.5) * 2.2,
          (0.5 - (event.clientY - area.top) / area.height) * 2.2,
        );
      }}
      onPointerLeave={() => handle.current?.poke(0, 0)}
    >
      <svg viewBox="0 0 200 200" className={cn("absolute inset-0 size-full", live && "invisible")}>
        <path className={look.fill} d="M62 42c20-10 36 0 52-4 34-8 62 12 62 46 0 28-20 38-30 56-12 22-34 34-56 26-20-7-24-24-40-38C34 114 22 100 24 80c2-19 20-29 38-38z" />
        <path className={look.shade} d="M173 98c-5 20-19 28-27 42-12 22-34 34-56 26-20-7-24-24-40-38 40 20 92 14 123-30z" />
        <path d="M48 80c4-11 13-17 25-20" className="stroke-white" fill="none" strokeWidth={9} strokeLinecap="round" />
      </svg>
      <canvas ref={canvas} className={cn("absolute inset-0 size-full", !live && "invisible")} />
    </div>
  );
}
