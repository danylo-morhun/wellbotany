import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const SIZES = {
  /** Most pages: 30 px, 36 px from md. */
  default: "text-3xl md:text-4xl",
  /** A title in a buy column or next to a side nav (product, gift set, account): 24/30 px. */
  compact: "text-2xl md:text-3xl",
} as const;

type Props = ComponentProps<"h1"> & { size?: keyof typeof SIZES };

/**
 * The page's one H1 look (docs/ui-rules.md rule 4): Onest 700, always bigger than the page's
 * section titles. Pass only spacing and alignment classes; size, weight and colour stay here.
 */
export function PageTitle({ className, size = "default", ...props }: Props) {
  return (
    <h1
      className={cn(
        "text-balance font-heading font-bold tracking-tight text-foreground",
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}
