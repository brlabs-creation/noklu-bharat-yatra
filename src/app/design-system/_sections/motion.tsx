import { Section } from "@/components/layout/section";
import { SectionIntro } from "./section-intro";

const rules = [
  { name: "Catch up", detail: "Once, on load. You pull up behind the auto." },
  { name: "Honk", detail: "Two quick jumps and a flash of the tail lights." },
  { name: "Press", detail: "Buttons give a little, so the click lands." },
];

export function MotionSection() {
  return (
    <Section id="motion" surface="cobalt">
      <SectionIntro title="Motion">Nothing loops. If a visitor asks for less motion, everything is simply in place.</SectionIntro>
      <dl className="grid gap-x-8 gap-y-10 md:grid-cols-3">
        {rules.map(({ name, detail }) => (
          <div key={name}>
            <dt className="font-display text-title text-mint">{name}</dt>
            <dd className="mt-2 max-w-md text-lead">{detail}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
