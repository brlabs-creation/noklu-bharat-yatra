import Image from "next/image";
import { Section } from "@/components/layout/section";
import { PaperPanel } from "@/components/primitives/paper-panel";
import { PostageStamp } from "@/components/primitives/postage-stamp";
import { PostcardFrame } from "@/components/primitives/postcard-frame";
import { Sticker } from "@/components/primitives/sticker";
import { TicketCard } from "@/components/primitives/ticket-card";
import paint from "../../../../../public/assets/auto/real-auto-paint.webp";
import { SectionIntro } from "./section-intro";

export function PaperSection() {
  return (
    <Section id="paper" surface="sky">
      <SectionIntro title="Paper">Flat panels with the round corners of the checker tiles. No outlines, no shadows.</SectionIntro>
      <div className="grid gap-4 md:grid-cols-2">
        <PaperPanel>
          <h3 className="text-heading font-bold">Diary panel</h3>
          <p className="mt-1">For updates and questions.</p>
        </PaperPanel>
        <PaperPanel stock="poster">
          <h3 className="text-heading font-bold">Poster panel</h3>
          <p className="mt-1">For something you can act on.</p>
        </PaperPanel>
        <PaperPanel stock="map">
          <h3 className="text-heading font-bold">Map panel</h3>
          <p className="mt-1">For the route.</p>
        </PaperPanel>
        <TicketCard stub="Stub">
          <h3 className="text-heading font-bold">Ticket card</h3>
          <p className="mt-1">One short message.</p>
        </TicketCard>
      </div>
      <div className="mt-14 flex flex-wrap items-end gap-8">
        <PostageStamp caption="Pulp Fiction" ground="bg-pulp"><Sticker name="pulp-fiction" className="w-24" /></PostageStamp>
        <PostageStamp caption="Electric Currant" ground="bg-currant"><Sticker name="electric-currant" className="w-24" /></PostageStamp>
        <PostageStamp caption="Cheeky Lychee" ground="bg-lychee-soft"><Sticker name="cheeky-lychee" className="w-24" /></PostageStamp>
        <PostcardFrame caption="Postcard frame" className="w-full max-w-md md:ml-auto">
          <Image src={paint} alt="Painted side panel and mudguard of the auto" fill sizes="28rem" className="object-cover" />
        </PostcardFrame>
      </div>
    </Section>
  );
}
