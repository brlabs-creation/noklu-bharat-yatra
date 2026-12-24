import { cn } from "@/lib/cn";
import { Badge, type BadgeTone } from "./badge";

export type MilestoneState = "reached" | "next" | "ahead";

const states: Record<MilestoneState, { label: string; tone: BadgeTone; cap: string }> = {
  reached: { label: "Reached", tone: "done", cap: "bg-sky" },
  next: { label: "Next up", tone: "live", cap: "bg-rani" },
  ahead: { label: "Up ahead", tone: "later", cap: "bg-mint" },
};

type MilestoneMarkerProps = { goal: number; unit: string; state: MilestoneState; className?: string };

/** Highway kilometre stone: painted cap, white face. The state is always written out, never carried by colour alone. */
export function MilestoneMarker({ goal, unit, state, className }: MilestoneMarkerProps) {
  const { label, tone, cap } = states[state];
  return (
    <div className={cn("w-40 text-center", className)}>
      <div className="overflow-clip rounded-t-full bg-white text-ink">
        <div className={cn("h-16", cap)} />
        <p className="px-3 pb-6 pt-4">
          <span className="block font-display text-[2.25rem] leading-none tabular-nums">{goal.toLocaleString("en-IN")}</span>
          <span className="block font-semibold">{unit}</span>
        </p>
      </div>
      <Badge tone={tone} className="mt-3">{label}</Badge>
    </div>
  );
}
