import { Section } from "@/components/layout/section";
import { RoadSign } from "@/components/primitives/road-sign";
import { cn } from "@/lib/cn";

/** Stands in for the route map until NoKlu publishes the cities. */
export function Journey() {
  return (
    <Section id="journey" surface="cobalt" className="overflow-y-clip pt-0">
      <Lane className="mx-auto h-60 lg:absolute lg:inset-y-0 lg:left-1/2 lg:h-full lg:-translate-x-1/2" />
      <div className="mt-7 grid gap-6 lg:mt-0 lg:grid-cols-2 lg:items-end lg:gap-x-64 lg:pt-52">
        <h2 className="font-display text-poster lg:whitespace-nowrap">One city <br />at a time</h2>
        <div>
          <p className="max-w-copy text-lead">
            Every time the auto rolls into a new city, you will see it here. The city list goes up once the route is final.
          </p>
          <RoadSign kind="painted" className="-mb-(--spacing-band) mt-10 [--posts:calc(var(--spacing-band)+1.5rem)]">Route coming soon</RoadSign>
        </div>
      </div>
    </Section>
  );
}

/** Centre-line dashes in the same perspective as the hero: they widen from a point 18rem above this section. */
const dashes = [[70, 120], [165, 240], [300, 415], [500, 680]];
const half = (y: number) => (y + 288) * 0.034;

function Lane({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 80 640" preserveAspectRatio="xMidYMin slice" className={cn("w-20 fill-white", className)}>
      {dashes.map(([top, bottom]) => (
        <path key={top} d={`M${40 - half(top)} ${top}H${40 + half(top)}L${40 + half(bottom)} ${bottom}H${40 - half(bottom)}z`} />
      ))}
    </svg>
  );
}
