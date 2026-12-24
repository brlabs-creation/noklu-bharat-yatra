import Link from "next/link";
import { cn } from "@/lib/cn";

const variants = {
  /** Pink acts. One per view. */
  primary: "bg-rani text-white hover:bg-rani-deep",
  /** Everything else you can press. */
  secondary: "bg-white text-ink hover:bg-ink hover:text-white",
  /** On cobalt grounds. */
  signal: "bg-mint text-ink hover:bg-white",
} as const;

const sizes = {
  regular: "min-h-13 px-6 text-lead",
  compact: "min-h-11 px-4",
} as const;

type Look = { variant?: keyof typeof variants; size?: keyof typeof sizes; className?: string; children: React.ReactNode };
type ButtonProps = Look & { href?: undefined; busy?: boolean } & Omit<React.ComponentProps<"button">, keyof Look>;
type LinkProps = Look & Omit<React.ComponentProps<typeof Link>, keyof Look>;

/** Give it an `href` and it is a link. Leave it out and it is a button. */
export function CampaignButton(props: ButtonProps | LinkProps) {
  const { variant = "primary", size = "regular", className, children, ...rest } = props;
  const look = cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control py-2 text-center font-bold leading-none",
    "transition-[background-color,color,scale] duration-150 ease-road active:scale-[0.97]",
    "disabled:pointer-events-none disabled:bg-white/60 disabled:text-ink/75",
    variants[variant],
    sizes[size],
    className,
  );

  if (rest.href !== undefined) {
    return <Link {...rest} className={look}>{children}</Link>;
  }
  const { busy = false, disabled, ...button } = rest;
  return (
    <button type="button" {...button} disabled={disabled || busy} aria-busy={busy || undefined} className={look}>
      {children}
    </button>
  );
}
