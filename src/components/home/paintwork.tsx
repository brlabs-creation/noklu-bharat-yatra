import Image from "next/image";
import { Section } from "@/components/layout/section";
import { LookCloser } from "./look-closer";
import paint from "../../../public/assets/auto/real-auto-paint.webp";

/** The real auto, close up. */
export function Paintwork() {
  return (
    <Section surface="sky">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2 lg:items-center">
        <LookCloser><Image
          src={paint}
          alt="The front corner of the auto: a pink panel painted with paisley and flowers, and red and pink flames on the mudguard"
          sizes="(min-width: 1024px) 45vw, 92vw"
          className="h-auto w-full"
        /></LookCloser>
        <div>
          <h2 className="font-display text-poster text-cobalt">Flowers on the side, flames up front</h2>
          <p className="mt-6 max-w-copy text-lead">This is the real auto, paisley and all.</p>
        </div>
      </div>
    </Section>
  );
}
