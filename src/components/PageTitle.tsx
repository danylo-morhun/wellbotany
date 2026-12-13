import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The page's one H1 look (docs/ui-rules.md rule 4): Onest 700, 24 px, 30 px from md.
 * Pass only spacing and alignment classes; size, weight and colour stay here.
 */
export function PageTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "text-balance font-heading text-2xl font-bold tracking-tight text-foreground md:text-3xl",
        className,
      )}
      {...props}
    />
  );
}
