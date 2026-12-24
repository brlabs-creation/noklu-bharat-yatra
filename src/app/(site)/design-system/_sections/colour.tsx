import { Section } from "@/components/layout/section";
import { cn } from "@/lib/cn";
import { SectionIntro } from "./section-intro";

// Column spans follow how much of a page each paint should cover.
const paints = [
  { name: "Mint", paint: "bg-mint text-ink", use: "The ground you start on", span: "lg:col-span-5 lg:min-h-64" },
  { name: "Sky", paint: "bg-sky text-ink", use: "The second ground", span: "lg:col-span-4 lg:min-h-64" },
  { name: "Cobalt", paint: "bg-cobalt text-white", use: "The logo, headlines, the road", span: "lg:col-span-3 lg:min-h-64" },
  { name: "Rani pink", paint: "bg-rani text-white", use: "The auto and the main button", span: "lg:col-span-4" },
  { name: "Ink", paint: "bg-ink text-white", use: "Reading text", span: "lg:col-span-4" },
  { name: "White", paint: "bg-white text-ink", use: "Panels and road markings", span: "lg:col-span-4" },
  { name: "Pulp", paint: "bg-pulp text-pulp-deep", use: "Pulp Fiction only", span: "lg:col-span-4" },
  { name: "Currant", paint: "bg-currant text-currant-deep", use: "Electric Currant only", span: "lg:col-span-4" },
  { name: "Lychee", paint: "bg-lychee-soft text-lychee", use: "Cheeky Lychee only", span: "lg:col-span-4" },
];

export function ColourSection() {
  return (
    <Section id="colour" surface="white">
      <SectionIntro title="Colour">Mint, sky and cobalt come from the logo and own the page. Pink is the auto and the button.</SectionIntro>
      <ul className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-12">
        {paints.map(({ name, paint, use, span }) => (
          <li key={name} className={cn("flex min-h-36 flex-col justify-end rounded-cell p-6", paint, name === "White" && "border-2 border-ink", span)}>
            <span className="text-heading font-bold">{name}</span>
            <span>{use}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
