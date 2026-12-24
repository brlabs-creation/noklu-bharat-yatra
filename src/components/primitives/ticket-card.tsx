import { cn } from "@/lib/cn";

type TicketCardProps = { stub: React.ReactNode; children: React.ReactNode; className?: string };

/** Two tiles torn from the same strip. The stub holds a word or two; the message goes in the main part. */
export function TicketCard({ stub, children, className }: TicketCardProps) {
  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 text-ink", className)}>
      <div className="rounded-cell bg-white p-6">{children}</div>
      <div className="grid min-w-28 place-items-center rounded-cell bg-ink p-5 text-center font-bold leading-tight text-white">{stub}</div>
    </div>
  );
}
