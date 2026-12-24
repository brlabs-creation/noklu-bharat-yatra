import Image from "next/image";
import { cn } from "@/lib/cn";

/** Cut-outs from the client's photos, with their real sizes so nothing shifts while they load. */
const art = {
  auto: ["/assets/auto/real-auto-rear.webp", 1256, 1500],
  "pulp-fiction": ["/assets/products/pulp-fiction.webp", 700, 1153],
  "electric-currant": ["/assets/products/electric-currant.webp", 703, 1166],
  "cheeky-lychee": ["/assets/products/cheeky-lychee.webp", 690, 1133],
} as const;

export type StickerName = keyof typeof art;

/** A real thing, cut out. Decorative: the words beside it carry the meaning. */
export function Sticker({ name, className }: { name: StickerName; className?: string }) {
  const [src, width, height] = art[name];
  return <Image src={src} alt="" width={width} height={height} sizes="240px" className={cn("h-auto select-none", className)} />;
}
