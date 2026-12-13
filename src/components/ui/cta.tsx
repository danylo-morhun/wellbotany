import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The shop's one button look (docs/ui-rules.md rule 7, DESIGN.md §5): a pill with spring
 * press feedback. `primary` is the one main action of a view; `secondary` (mint) and
 * `outline` are the rest. For a link styled as a button use `ctaClass()` on <Link>.
 */
export const ctaClass = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-press active:scale-[0.97] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-deep",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground",
        outline: "border border-border bg-card text-foreground hover:bg-muted",
      },
      size: {
        sm: "h-10 px-4",
        md: "h-11 px-6",
        lg: "h-12 px-6",
      },
      wide: { true: "w-full" },
    },
    defaultVariants: { tone: "primary", size: "md" },
  },
);

type Props = ComponentProps<"button"> & VariantProps<typeof ctaClass>;

export function Cta({ className, tone, size, wide, type = "button", ...props }: Props) {
  return (
    <button type={type} className={cn(ctaClass({ tone, size, wide }), className)} {...props} />
  );
}
