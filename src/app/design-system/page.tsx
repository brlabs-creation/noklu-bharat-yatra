import type { Metadata } from "next";
import { Container } from "@/components/layout/section";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Sticker } from "@/components/primitives/sticker";
import { ColourSection } from "./_sections/colour";
import { ControlsSection } from "./_sections/controls";
import { JellySection } from "./_sections/jelly";
import { MotionSection } from "./_sections/motion";
import { PaperSection } from "./_sections/paper";
import { RoadsideSection } from "./_sections/roadside";
import { route } from "@/content/campaign";
import { RouteSection } from "./_sections/route";
import { StickersSection } from "./_sections/stickers";
import { TextureSection } from "./_sections/texture";
import { TypeSection } from "./_sections/type";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const links = [
  { href: "#colour", label: "Colour" },
  { href: "#type", label: "Type" },
  { href: "#controls", label: "Controls" },
  { href: "#paper", label: "Paper" },
  { href: "#roadside", label: "Roadside" },
  { href: "#route", label: "Route" },
];

export default function DesignSystemPage() {
  return (
    <>
      <SiteHeader links={links} />
      <main id="main">
        <div className="tx-brand-checker overflow-clip">
          <Container className="grid items-end gap-x-8 pt-14 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:h-[calc(100svh-4.5rem)] lg:max-h-[52rem]">
            <h1 className="font-display text-poster text-cobalt md:self-center">Paint, pouches, tarmac</h1>
            <Sticker name="auto" className="mx-auto -mb-16 mt-8 w-full max-w-lg lg:mt-0" />
          </Container>
        </div>
        <ColourSection />
        <TypeSection />
        <ControlsSection />
        <PaperSection />
        <RoadsideSection />
        <StickersSection />
        <RouteSection stops={route.stops.slice(0, 5).map((stop) => stop.city)} />
        <TextureSection />
        <MotionSection />
        <JellySection />
      </main>
      <SiteFooter />
    </>
  );
}
