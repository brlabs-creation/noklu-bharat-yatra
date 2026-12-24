export type RouteState = "visited" | "current" | "upcoming";

export const routeStateLabel: Record<RouteState, string> = {
  visited: "Visited",
  current: "The auto is here",
  upcoming: "Coming up",
};

/** A stop, drawn around 0,0 for use inside an SVG. Each state has its own shape as well as its own colour. */
export function RouteMarker({ state }: { state: RouteState }) {
  return (
    <g strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {state === "visited" && (
        <>
          <circle r={15} fill="var(--color-cobalt)" />
          <path d="M-6 0l4 5 8-10" stroke="var(--color-white)" />
        </>
      )}
      {state === "current" && <circle r={18} fill="var(--color-white)" stroke="var(--color-rani)" strokeWidth={9} />}
      {state === "upcoming" && <circle r={11} fill="var(--color-white)" stroke="var(--color-ink)" />}
    </g>
  );
}
