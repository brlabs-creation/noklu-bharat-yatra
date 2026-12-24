import { cn } from "@/lib/cn";

const surfaces = {
  mint: "bg-mint",
  sky: "bg-sky",
  white: "bg-white",
  cobalt: "bg-cobalt text-white",
} as const;

type SectionProps = React.ComponentProps<"section"> & { surface?: keyof typeof surfaces };

/** Full-bleed band with the site's one shared gutter and max width. */
export function Section({ surface = "mint", className, children, ...rest }: SectionProps) {
  return (
    <section {...rest} className={cn("relative py-band", surfaces[surface], className)}>
      <Container>{children}</Container>
    </section>
  );
}

export function Container({ className, ...rest }: React.ComponentProps<"div">) {
  return <div {...rest} className={cn("mx-auto w-full max-w-page px-gutter", className)} />;
}
