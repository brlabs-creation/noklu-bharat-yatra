"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Auto } from "@/components/auto/auto";
import { Container } from "@/components/layout/section";
import { Badge } from "@/components/primitives/badge";
import { SampleTag } from "@/components/primitives/sample-tag";
import type { Milestone } from "@/content/campaign";
import { cn } from "@/lib/cn";
import { inIst } from "@/lib/in-ist";
import { milestoneState, roadLength, roadPosition } from "./road";

const inIndia = (n: number) => n.toLocaleString("en-IN");

const paint = { reached: "bg-sky text-ink", next: "bg-rani text-white", ahead: "bg-white text-ink" } as const;
const badge = { reached: "done", next: "live", ahead: "later" } as const;

type PreorderProgressProps = {
  /** Null until NoKlu shares a real number. */
  count: number | null;
  milestones: readonly Milestone[];
  sample?: boolean;
  /** When the count last changed, as an ISO time. */
  updatedAt?: string | null;
  /** Holds the "just crossed" moment open for this goal. Without it, the moment plays when `count` rises past a goal. */
  celebrate?: number;
};

const grid = "mx-auto grid h-19 max-w-page grid-cols-[minmax(0,1fr)_auto] grid-rows-[1.75rem_minmax(0,1fr)] gap-x-2 px-gutter text-small font-semibold lg:h-14 lg:grid-cols-[15rem_minmax(0,1fr)_16.5rem] lg:grid-rows-1 lg:gap-x-4 xl:gap-x-6 xl:grid-cols-[18rem_minmax(0,1fr)_19rem] xl:text-body";

export function PreorderProgress({ count, milestones, ...rest }: PreorderProgressProps) {
  if (count === null || !milestones.length) return <NothingYet count={count} />;
  return <Stones count={count} milestones={milestones} {...rest} />;
}

/** The same road with no stones on it. It never shows a number or a goal NoKlu has not published. */
function NothingYet({ count }: { count: number | null }) {
  return (
    <div className="bg-cobalt text-white">
      <div className={grid}>
        <p className="col-span-full mt-1.5 leading-6 lg:col-span-1 lg:my-auto lg:whitespace-nowrap">
          {count === null ? "Pre-order progress is coming soon" : `${inIndia(count)} ${count === 1 ? "pre-order" : "pre-orders"} in`}
        </p>
        <span aria-hidden className="relative -mx-gutter col-span-full lg:col-span-2 lg:mx-0">
          <svg className="absolute bottom-7 left-0 h-0.75 w-full">
            <line x2="100%" y1="1.5" y2="1.5" stroke="var(--color-white)" strokeWidth="3" strokeDasharray="16 14" />
          </svg>
          <span className="absolute bottom-2.5 left-gutter block w-7.5 lg:left-10 lg:w-9"><Auto decorative sizes="48px" /></span>
        </span>
      </div>
    </div>
  );
}

/** The strip is a road: a kilometre stone for each goal, and the auto as far along as the orders have taken it. Pressing it opens the rewards. */
function Stones({ count, milestones, sample, updatedAt, celebrate }: PreorderProgressProps & { count: number }) {
  const goals = milestones.map(({ goal }) => goal);
  const day = updatedAt && inIst(updatedAt, { day: "numeric", month: "short" });
  const [seen, setSeen] = useState(count);
  /** undefined until the count first passes a goal, so nothing animates on arrival. */
  const [crossed, setCrossed] = useState<number | null>();

  if (count !== seen) {
    setSeen(count);
    const passed = milestones.findLast(({ goal }) => goal > seen && goal <= count);
    // A count corrected downwards ends the moment too, or the strip would cheer for a goal nobody has met.
    if (passed || count < seen) setCrossed(passed?.goal ?? null);
  }

  useEffect(() => {
    if (!crossed) return;
    const settle = setTimeout(() => setCrossed(null), 6000);
    return () => clearTimeout(settle);
  }, [crossed]);

  const next = milestones.find(({ goal }) => goal > count);
  const hit = milestones.find(({ goal }) => goal === (celebrate ?? crossed));
  const story = next ? `${inIndia(next.goal - count)} more: ${next.reward}` : "All done. Shukriya.";

  // On a phone "640 pre-orders in" shortens to "640 orders", or "640 in" beside a long reward: the reward is the part nobody can guess.
  const roomy = count > 0 && story.length <= 27;
  return (
    <div className="relative overflow-x-clip bg-cobalt text-white">
      {hit && <span key={hit.goal} aria-hidden className="preorder-sag absolute inset-x-0 -bottom-3 h-6 rounded-[50%] bg-cobalt" />}

      <button
        type="button"
        popoverTarget="preorder-stones"
        aria-label={`${inIndia(count)} ${count === 1 ? "pre-order" : "pre-orders"} in${sample ? ", sample data" : day ? `, as of ${day}` : ""}. ${hit ? `${inIndia(hit.goal)} reached: ${hit.reward}` : story}. See every reward`}
        className="group relative block w-full text-left focus-visible:-outline-offset-3"
      >
        <span className={grid}>
          {/* The tag is the last thing in a one-line box: on a phone too narrow for it, it wraps out of sight and stays in the panel. */}
          <span className="mt-1.5 flex h-6 flex-wrap items-baseline gap-x-1.5 overflow-hidden whitespace-nowrap leading-6 lg:my-auto lg:gap-x-3">
            {hit ? (
              <span>{inIndia(hit.goal)}<span className="max-[389px]:hidden"> reached</span></span>
            ) : (
              <span>
                {inIndia(count)}
                <span className={roomy ? "max-[389px]:hidden" : "max-sm:hidden"}> <span className="max-sm:hidden">pre-</span>order{count !== 1 && "s"}</span>
                <span className={cn(count > 0 && "max-[359px]:hidden", roomy && "min-[390px]:max-sm:hidden")}> in</span>
                {count === 0 && <>, be <span className="max-[374px]:hidden">the </span>first</>}
              </span>
            )}
            {sample && <SampleTag className="leading-3.5 lg:leading-5 xl:text-body xl:leading-5">Sample</SampleTag>}
            {!sample && day && <span className="font-normal">as of {day}</span>}
          </span>

          <span className="mt-1.5 flex h-6 items-center justify-end gap-1 whitespace-nowrap leading-6 lg:order-last lg:my-auto">
            <span key={hit ? hit.goal : story} className={cn("underline-offset-4 group-hover:underline", hit && "preorder-reward font-display text-lead font-normal leading-6", (hit || crossed !== undefined) && "preorder-words")}>
              {hit ? hit.reward : story}
            </span>
            <ChevronDown aria-hidden className="preorder-chevron size-4 shrink-0 max-[359px]:hidden" strokeWidth={3} />
          </span>

          <span aria-hidden className="relative -mx-gutter col-span-full lg:col-span-1 lg:mx-0">
            <svg className="absolute bottom-7 left-0 h-0.75 w-full">
              <line x2="100%" y1="1.5" y2="1.5" stroke="var(--color-white)" strokeWidth="3" strokeDasharray="16 14" />
            </svg>
            {/* As wide as the auto's whole journey, so moving it by a percentage of itself moves the auto along the road.
                It stops at the stone it has just reached, and drives on to its real place when the moment is over. */}
            <span className="absolute inset-x-4 inset-y-0 min-[375px]:inset-x-5.5 lg:inset-x-5">
              <span
                className="preorder-drive absolute inset-0"
                style={{ transform: `translateX(${(roadPosition(hit?.goal ?? count, goals) / roadLength(goals)) * 100}%)` }}
              >
                <span key={hit?.goal} className={cn("absolute bottom-2.5 left-0 -ml-3.75 block w-7.5 lg:-ml-4.5 lg:w-9", hit && "preorder-hop")}>
                  <Auto decorative sizes="48px" honking={Boolean(hit)} />
                </span>
              </span>
              {milestones.map(({ goal }, i) => {
                // The next stone lights up only when the moment is over.
                const state = hit ? (goal > hit.goal ? "ahead" : "reached") : milestoneState(goal, count, goals);
                return (
                  <span
                    key={goal}
                    style={{ left: `${((i + 1) / roadLength(goals)) * 100}%` }}
                    className={cn(
                      "absolute bottom-0 flex w-9.75 -translate-x-1/2 items-center justify-center rounded-t-[0.7rem] text-small font-bold leading-none max-[349px]:tracking-tight min-[350px]:w-10.5 min-[375px]:w-11 xl:w-12",
                      state === "next" ? "h-6 pb-0.5" : "h-5",
                      paint[state],
                    )}
                  >
                    {inIndia(goal)}
                  </span>
                );
              })}
            </span>
          </span>
        </span>
      </button>

      <p role="status" className="sr-only">{hit && `${inIndia(hit.goal)} pre-orders reached. ${hit.reward}.`}</p>

      <div id="preorder-stones" popover="auto" className="preorder-panel w-full max-w-none overflow-y-auto bg-cobalt text-white">
        <Container className="pb-8 pt-5 lg:pb-12 lg:pt-8">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <h2 className="font-display text-heading lg:text-title">What the crew owes you</h2>
            {sample && <SampleTag>Sample data</SampleTag>}
            {!sample && updatedAt && <p>Last updated {inIst(updatedAt, { day: "numeric", month: "long" })}, {inIst(updatedAt, { hour: "2-digit", minute: "2-digit" })}</p>}
          </div>
          <ol className="mt-5 grid gap-y-3 lg:mt-10 lg:grid-cols-6 lg:gap-x-5">
            {milestones.map(({ goal, reward }) => {
              const state = milestoneState(goal, count, goals);
              return (
                <li key={goal} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-4 lg:grid-cols-1 lg:content-start lg:gap-y-4">
                  <span className="block overflow-clip rounded-t-[1.75rem] bg-white pb-1.5 text-center text-ink lg:w-32 lg:rounded-t-full lg:pb-6">
                    <span aria-hidden className={cn("block h-4 lg:h-12", state === "ahead" ? "bg-mint" : paint[state])} />
                    <span className="block pt-2 font-display text-heading leading-none lg:pt-4 lg:text-[2.25rem] lg:leading-none">{inIndia(goal)}</span>
                    <span className="sr-only lg:not-sr-only lg:font-semibold"> orders</span>
                  </span>
                  <span className="flex flex-col items-start justify-between gap-1 sm:flex-row sm:items-center lg:flex-col lg:items-start lg:gap-2">
                    <span className="text-lead font-bold leading-tight">{reward}</span>
                    <Badge tone={badge[state]} className="lg:order-first">
                      {state === "reached" ? "Reached" : state === "next" ? `Next, ${inIndia(goal - count)} to go` : "Up ahead"}
                    </Badge>
                  </span>
                </li>
              );
            })}
          </ol>
        </Container>
      </div>
    </div>
  );
}
