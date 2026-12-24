import { Section } from "@/components/layout/section";
import { SectionIntro } from "./section-intro";

const scale = [
  { size: "Poster", look: "font-display text-poster", sample: "Chalo, India" },
  { size: "Title", look: "font-display text-title", sample: "Where is the auto?" },
  { size: "Heading", look: "text-heading font-bold", sample: "Dare the crew" },
  { size: "Lead", look: "text-lead", sample: "The auto moves one city at a time." },
  { size: "Body", look: "text-body", sample: "Keep one dare to 80 characters or fewer." },
  { size: "Small", look: "text-small", sample: "Notes and hints" },
];

export function TypeSection() {
  return (
    <Section id="type" surface="sky">
      <SectionIntro title="Type">Modak does the shouting, in Hindi too. Anek Latin does the talking. Both are from Ek Type in Mumbai.</SectionIntro>
      <p lang="hi" className="mb-10 font-display text-poster leading-none text-cobalt">हॉर्न ओके प्लीज़</p>
      <dl>
        {scale.map(({ size, look, sample }) => (
          <div key={size} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[9rem_minmax(0,1fr)] md:items-baseline">
            <dt className="font-bold">{size}</dt>
            <dd className={look}>{sample}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
