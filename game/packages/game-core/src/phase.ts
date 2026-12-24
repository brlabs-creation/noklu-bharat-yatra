export const PHASES = ["boot", "loading", "role_select", "countdown", "playing", "paused", "results"] as const;
export type Phase = (typeof PHASES)[number];

const NEXT: Record<Phase, readonly Phase[]> = {
  boot: ["loading"],
  loading: ["role_select"],
  // An online player can come back in the middle of a match, or lose it.
  role_select: ["countdown", "playing"],
  countdown: ["playing", "paused", "role_select"],
  playing: ["paused", "results", "role_select"],
  paused: ["countdown", "role_select"],
  results: ["countdown", "role_select"],
};

export const canTransition = (from: Phase, to: Phase): boolean => NEXT[from].includes(to);

export class PhaseMachine {
  private current: Phase = "boot";

  constructor(private readonly onChange?: (phase: Phase, previous: Phase) => void) {}

  get phase(): Phase {
    return this.current;
  }

  /** Moves to `to` if the rules allow it. An illegal move changes nothing and returns false. */
  go(to: Phase): boolean {
    if (!canTransition(this.current, to)) return false;
    const previous = this.current;
    this.current = to;
    this.onChange?.(to, previous);
    return true;
  }
}
