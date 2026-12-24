import { Section } from "@/components/layout/section";
import { HalftoneOverlay } from "@/components/primitives/halftone-overlay";
import { cn } from "@/lib/cn";
import { SectionIntro } from "./section-intro";

const textures = [
  { name: "Brand checker", look: "tx-brand-checker", use: "The hero, once a page", span: "md:col-span-2" },
  { name: "Map grid", look: "bg-white tx-grid", use: "Under the route" },
  { name: "Halftone overlay", look: "relative overflow-clip bg-mint", use: "Print dots over a flat colour", inside: <HalftoneOverlay className="text-cobalt" /> },
];

export function TextureSection() {
  return (
    <Section id="texture" surface="sky">
      <SectionIntro title="Textures">One a screen at most. Everything else is flat colour.</SectionIntro>
      <ul className="grid gap-x-4 gap-y-8 md:grid-cols-4">
        {textures.map(({ name, look, use, span, inside }) => (
          <li key={name} className={span}>
            <div aria-hidden className={cn("h-64 rounded-cell", look)}>{inside}</div>
            <p className="mt-3 text-heading font-bold">{name}</p>
            <p>{use}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
