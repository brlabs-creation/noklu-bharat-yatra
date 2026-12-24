/** One length from the start to the first stone, one between stones, and room to park past the last. */
export const roadLength = (goals: readonly number[]) => goals.length + 0.75;

/** How many stone-lengths along the road the auto is. Stones are evenly spaced, whatever their numbers. */
export function roadPosition(count: number, goals: readonly number[]) {
  const ahead = goals.findIndex((goal) => goal > count);
  if (ahead === -1) return roadLength(goals);
  const from = goals[ahead - 1] ?? 0;
  return ahead + (count - from) / (goals[ahead] - from);
}

export function milestoneState(goal: number, count: number, goals: readonly number[]) {
  if (goal <= count) return "reached";
  return goal === goals.find((g) => g > count) ? "next" : "ahead";
}
