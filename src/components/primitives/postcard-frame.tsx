import { cn } from "@/lib/cn";

type PostcardFrameProps = { caption: string; children: React.ReactNode; className?: string };

/** White-bordered postcard for journey photos. Put the image, with its own alt text, inside. */
export function PostcardFrame({ caption, children, className }: PostcardFrameProps) {
  return (
    <figure className={cn("bg-white p-3 pb-4 text-ink", className)}>
      <div className="relative grid aspect-[3/2] place-items-center overflow-hidden bg-sky">{children}</div>
      <figcaption className="mt-3 text-heading font-bold">{caption}</figcaption>
    </figure>
  );
}
