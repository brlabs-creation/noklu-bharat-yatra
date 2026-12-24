import { MapPin } from "lucide-react";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/primitives/badge";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { TextField } from "@/components/primitives/text-field";
import { SectionIntro } from "./section-intro";

export function ControlsSection() {
  return (
    <Section id="controls">
      <SectionIntro title="Buttons, badges and fields">One pink button a screen. These are samples, so they press but do nothing.</SectionIntro>
      <div className="flex flex-wrap items-center gap-3">
        <CampaignButton>Main action</CampaignButton>
        <CampaignButton variant="secondary">Second action</CampaignButton>
        <CampaignButton variant="secondary"><MapPin aria-hidden className="size-5" />With an icon</CampaignButton>
        <CampaignButton size="compact">Compact</CampaignButton>
        <CampaignButton disabled>Not available</CampaignButton>
        <CampaignButton busy>Working on it</CampaignButton>
      </div>
      <div className="mt-8 flex flex-wrap gap-2">
        <Badge tone="live">Live now</Badge>
        <Badge tone="done">Reached</Badge>
        <Badge>Up ahead</Badge>
        <Badge tone="brand">New</Badge>
      </div>
      <div className="mt-14 grid gap-8 md:grid-cols-2">
        <TextField label="Your dare" name="sample-dare" placeholder="Honk in every city" hint="80 characters or fewer." />
        <TextField label="Your city" name="sample-city" defaultValue="Pun" error="We do not know this city. Check the spelling." />
      </div>
    </Section>
  );
}
