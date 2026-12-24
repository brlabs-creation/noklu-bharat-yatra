import { cn } from "@/lib/cn";

type PostageStampProps = { caption: string; children: React.ReactNode; ground?: string; className?: string };

/** Perforated stamp. `ground` is the background class behind the picture. */
export function PostageStamp({ caption, children, ground = "bg-sky", className }: PostageStampProps) {
  return (
    <figure className={cn("w-44 text-ink", className)}>
      <div className="perforated bg-white p-3.5">
        <div className={cn("relative grid aspect-[4/5] place-items-center overflow-hidden", ground)}>{children}</div>
        <figcaption className="pt-2 text-center font-bold leading-tight">{caption}</figcaption>
      </div>
    </figure>
  );
}
