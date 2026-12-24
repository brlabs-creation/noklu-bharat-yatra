import { cn } from "@/lib/cn";

const tones = {
  live: "bg-rani text-white",
  done: "bg-sky text-ink",
  later: "bg-white text-ink",
  brand: "bg-ink text-white",
} as const;

export type BadgeTone = keyof typeof tones;

/** A state in a word or two. */
export function Badge({ tone = "later", className, children }: { tone?: BadgeTone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-control px-3 py-1.5 text-small font-semibold leading-none", tones[tone], className)}>
      {children}
    </span>
  );
}
