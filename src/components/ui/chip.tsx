import { cn } from "@/lib/utils";

/**
 * A choice chip (filters, variants, categories). Selected is outlined teal on mint, never a
 * filled teal pill, so the one filled button on screen stays the buy action (docs/decisions.md D10).
 */
export function chipClass(selected: boolean, className?: string) {
  return cn(
    "inline-flex h-10 items-center gap-1 rounded-full border px-4 text-sm transition-press active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
    selected
      ? "border-primary bg-secondary font-semibold text-primary-ink"
      : "border-input bg-card text-foreground hover:border-primary hover:bg-muted",
    className,
  );
}
