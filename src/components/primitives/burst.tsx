import { cn } from "@/lib/cn";

/** A shout: big painted letters, slightly off level. For the horn, and for nothing that has to be read twice. */
export function Burst({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-block -rotate-3 whitespace-nowrap font-display text-title text-rani-deep", className)}>{children}</span>
  );
}
