import { cn } from "@/lib/cn";

/** Print dots over the nearest `relative` parent. Colour and strength come from text classes, e.g. `text-cobalt/20`. */
export function HalftoneOverlay({ className }: { className?: string }) {
  return <span aria-hidden className={cn("tx-halftone-fade pointer-events-none absolute inset-0", className)} />;
}
