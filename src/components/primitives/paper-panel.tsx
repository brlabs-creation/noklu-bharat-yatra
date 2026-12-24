import { cn } from "@/lib/cn";

const stocks = {
  /** Stories, updates, FAQs. */
  diary: "bg-white text-ink",
  /** Something to act on. */
  poster: "bg-cobalt text-white",
  /** Anything about the route. */
  map: "bg-white tx-grid text-ink",
} as const;

type PaperPanelProps = React.ComponentProps<"div"> & { stock?: keyof typeof stocks };

export function PaperPanel({ stock = "diary", className, ...rest }: PaperPanelProps) {
  return <div {...rest} className={cn("relative rounded-cell p-6 sm:p-8", stocks[stock], className)} />;
}
