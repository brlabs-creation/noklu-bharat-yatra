import { cn } from "@/lib/cn";

/** A line above a title. The site does not use it at the moment: every title says where you are by itself. */
export function SectionEyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mb-3 text-lead font-semibold text-cobalt-deep", className)}>{children}</p>;
}
