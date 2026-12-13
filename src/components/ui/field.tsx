import { cn } from "@/lib/utils";

/**
 * The shop's one text field look (docs/ui-rules.md rule 20) for input, textarea and select:
 * 44 px tall, border-input keeps the outline at 3:1, one focus ring (the Cta's), 16 px text on
 * phones so iOS does not zoom in.
 */
export const inputClass =
  "min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive sm:text-sm";

/** Per-field message; `id` must match fieldA11y(...).errorId. Renders nothing without a message. */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-xs text-destructive">
      {message}
    </p>
  );
}

/** Form-level error, announced when it appears. */
export function FormError({ message, className }: { message?: string | null; className?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className={cn(
        "rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive-ink",
        className,
      )}
    >
      {message}
    </p>
  );
}
