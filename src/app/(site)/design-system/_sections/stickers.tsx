import { Section } from "@/components/layout/section";
import { Burst } from "@/components/primitives/burst";
import { Sticker } from "@/components/primitives/sticker";
import { SectionIntro } from "./section-intro";

export function StickersSection() {
  return (
    <Section id="stickers" surface="white">
      <SectionIntro title="Stickers">The auto and the three packs, cut out. Nothing drawn.</SectionIntro>
      <div className="grid grid-cols-2 items-end gap-x-6 gap-y-10 sm:grid-cols-4 lg:gap-x-12">
        <Sticker name="auto" className="w-full" />
        <Sticker name="pulp-fiction" className="mx-auto w-3/4" />
        <Sticker name="electric-currant" className="mx-auto w-3/4" />
        <Sticker name="cheeky-lychee" className="mx-auto w-3/4" />
      </div>
      <p className="mt-12"><Burst>Peep peep!</Burst></p>
    </Section>
  );
}
