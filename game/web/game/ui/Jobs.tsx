import type { Role } from "@auto-chaos/game-core";
import type { Look } from "@auto-chaos/shared";
import { JellyIcon } from "./JellyIcon";
import { ROLE_COPY } from "./copy";

/** One verb says what a seat does. */
export const VERB: Record<Role, string> = { driver: "Steer", navigator: "Warn", jelly_master: "Bounce", chaos_manager: "Boost" };

/** The exact controls on a touch screen. The keys are in ROLE_COPY. */
const TOUCH: Record<Role, string> = {
  driver: "Slide to steer, hold Brake for bumps",
  navigator: "Tap a lane to mark it, an arrow to pick the road",
  jelly_master: "Tap a side to lean, Bounce before a bump",
  chaos_manager: "Tap Shield, Turbo or Magnet",
};

const Pothole = () => <span className="absolute bottom-1.5 left-0 h-3 w-9 rounded-[50%] bg-ink" />;
const Bump = () => <span className="absolute bottom-1 left-0 h-3 w-8 rounded-t-full border-2 border-ink bg-marigold" />;

/** A tiny looping picture of the job. It stands still with "Less motion". */
export function JobLoop({ role, look = "none", className = "" }: { role: Role; look?: Look; className?: string }) {
  const jelly = <JellyIcon role={role} look={look} className="size-11" />;
  return (
    <span aria-hidden="true" className={`job-road relative block h-17 w-32 shrink-0 overflow-hidden rounded-xl ${className}`}>
      {role === "driver" && (
        <>
          <span className="absolute inset-0 grid grid-cols-3">
            <span className="border-r-2 border-dashed border-white/60" />
            <span className="border-r-2 border-dashed border-white/60" />
          </span>
          <span className="absolute top-1.5 left-1/2 -ml-4.5 h-3 w-9 rounded-[50%] bg-ink" />
          <span className="job-steer absolute bottom-1 left-11">{jelly}</span>
        </>
      )}
      {role === "navigator" && (
        <>
          <span className="job-pass absolute inset-y-0 left-0 w-9">
            <Pothole />
          </span>
          <span className="job-mark absolute top-1.5 right-2 grid size-9 place-content-center rounded-lg border-3 border-ink bg-marigold font-display text-xl leading-none font-extrabold text-ink">!</span>
          <span className="absolute bottom-2 left-2">{jelly}</span>
        </>
      )}
      {role === "jelly_master" && (
        <>
          <span className="job-pass absolute inset-y-0 left-0 w-9">
            <Bump />
          </span>
          <span className="job-hop absolute bottom-2 left-8">{jelly}</span>
        </>
      )}
      {role === "chaos_manager" && (
        <>
          <span className="job-shield absolute bottom-0 left-9 size-16 rounded-full border-4 border-[#8ff0ff] bg-[#8ff0ff]/35" />
          <span className="absolute bottom-2 left-11">{jelly}</span>
        </>
      )}
    </span>
  );
}

/** What this seat does, the exact controls, and the job in motion. */
export function JobCard({ role, look, className = "" }: { role: Role; look?: Look; className?: string }) {
  const copy = ROLE_COPY[role];
  return (
    <div className={`flex items-center gap-3 rounded-2xl border-4 border-ink bg-white p-2 text-ink ${className}`}>
      <JobLoop role={role} look={look} />
      <p className="min-w-0 text-sm leading-snug">
        <strong className="block font-display text-2xl leading-none font-extrabold">{VERB[role]}</strong>
        <span className="hidden pointer-fine:inline">{copy.keys}</span>
        <span className="pointer-fine:hidden">{TOUCH[role]}</span>
      </p>
    </div>
  );
}
