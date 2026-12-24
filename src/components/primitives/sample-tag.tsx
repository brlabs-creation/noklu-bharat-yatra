import { cn } from "@/lib/cn";

/** Says out loud that what is beside it is placeholder content. Not a button, so it is flat text with a rule under it. */
export function SampleTag({ children = "Sample data", className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cn("inline-block border-b-2 border-dashed border-current text-small font-semibold leading-snug", className)}>{children}</span>;
}
