import { useId } from "react";
import { cn } from "@/lib/cn";

type TextFieldProps = { label: string; hint?: string; error?: string } & Omit<React.ComponentProps<"input">, "id">;

export function TextField({ label, hint, error, className, ...input }: TextFieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-lead font-bold">{label}</label>
      <input
        {...input}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className={cn(
          "mt-2 min-h-13 w-full rounded-control border-2 border-cobalt-deep bg-white px-4 text-ink placeholder:text-ink/70",
          error && "border-rani-deep",
        )}
      />
      {note && (
        <p id={`${id}-note`} className={cn("mt-2 text-small", error && "font-bold text-rani-deep")}>{note}</p>
      )}
    </div>
  );
}
