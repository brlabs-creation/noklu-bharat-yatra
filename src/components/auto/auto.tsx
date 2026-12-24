import Image from "next/image";
import { cn } from "@/lib/cn";
import rear from "../../../public/assets/auto/real-auto-rear.webp";

type AutoProps = {
  sizes: string;
  /** Tail lights flash and the body jumps. */
  honking?: boolean;
  preload?: boolean;
  decorative?: boolean;
  className?: string;
};

/** The real auto from behind, cut out of the client's photo. The photo stops at the bumper, so the tyres are flat shapes. */
export function Auto({ sizes, honking = false, preload, decorative, className }: AutoProps) {
  const alt = decorative
    ? ""
    : "The back of the NoKlu auto: a red roof painted with roses, the NoKlu logo across the window, and Horn OK Please above a pink engine cover";
  return (
    <span className={cn("block", className)}>
      <span className="relative isolate block">
        <span aria-hidden className="absolute inset-x-[1%] -bottom-[7%] -z-10 h-[9%] rounded-[50%] bg-cobalt-deep" />
        <span aria-hidden className="absolute -bottom-[4.5%] left-[9%] -z-10 h-[12%] w-[15%] rounded-b-[28%] bg-ink" />
        <span aria-hidden className="absolute -bottom-[4.5%] right-[9%] -z-10 h-[12%] w-[15%] rounded-b-[28%] bg-ink" />
        <span className={cn("relative block origin-bottom", honking && "animate-honk")}>
          <Image src={rear} alt={alt} sizes={sizes} preload={preload} loading={preload ? "eager" : "lazy"} className="h-auto w-full" />
          {honking && (
            <span aria-hidden className="absolute inset-0 block animate-flash">
              <TailLight className="left-[1%] top-[62%]" />
              <TailLight className="right-[1%] top-[61%]" />
            </span>
          )}
        </span>
      </span>
    </span>
  );
}

function TailLight({ className }: { className: string }) {
  return (
    <span
      className={cn(
        "absolute h-[22%] w-[20%] bg-[radial-gradient(closest-side,var(--color-white)_30%,var(--color-pulp)_62%,transparent)]",
        className,
      )}
    />
  );
}
