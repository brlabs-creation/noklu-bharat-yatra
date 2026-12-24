import { cn } from "@/lib/cn";

const kinds = {
  /** Directions. */
  highway: "bg-ink text-white text-heading font-bold",
  /** Heads-ups. */
  warning: "bg-pulp text-ink text-heading font-bold",
  /** A name or shout-out, three short words at most. */
  painted: "bg-mint text-cobalt-deep font-display text-[2rem] leading-none",
} as const;

type RoadSignProps = { kind?: keyof typeof kinds; children: React.ReactNode; className?: string };

/** Signs stand on posts, so nobody takes one for a button. Set `--posts` to change how tall they are. */
export function RoadSign({ kind = "highway", children, className }: RoadSignProps) {
  return (
    <div className={cn("w-fit text-center", className)}>
      <div className={cn("rounded-control p-1.5", kinds[kind])}>
        <div className="rounded-[0.6rem] border-3 border-current px-5 py-5">{children}</div>
      </div>
      <div aria-hidden className="mx-auto flex h-(--posts,4rem) w-1/2 justify-between">
        <span className="w-3 bg-white" />
        <span className="w-3 bg-white" />
      </div>
    </div>
  );
}
