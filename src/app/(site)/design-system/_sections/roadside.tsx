import { Section } from "@/components/layout/section";
import { MilestoneMarker } from "@/components/primitives/milestone-marker";
import { RoadSign } from "@/components/primitives/road-sign";
import { SectionIntro } from "./section-intro";

export function RoadsideSection() {
  return (
    <Section id="roadside" surface="cobalt">
      <SectionIntro title="Roadside signs">Signs give directions. Stones count pre-orders, and say their state in words.</SectionIntro>
      <div className="grid gap-x-8 gap-y-14 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end">
        <div className="flex flex-wrap items-end gap-4">
          <RoadSign kind="painted"><span lang="hi-Latn">Horn OK Please</span></RoadSign>
          <RoadSign>Jellies ahead</RoadSign>
          <RoadSign kind="warning">Jelly crossing</RoadSign>
        </div>
        <div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-8 lg:justify-end">
            <MilestoneMarker goal={500} unit="pre-orders" state="reached" />
            <MilestoneMarker goal={1000} unit="pre-orders" state="next" />
            <MilestoneMarker goal={2500} unit="pre-orders" state="ahead" />
          </div>
          <p className="mt-6 lg:text-right">Sample states, not real pre-order numbers.</p>
        </div>
      </div>
    </Section>
  );
}
