import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The shop's one text field look (docs/ui-rules.md rule 20): 44 px tall, rounded-xl,
 * one focus ring. Use `inputClass` on a <textarea> or <select>, `Input` for <input>.
 */
export const inputClass =
  "h-11 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive sm:text-sm";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}
