"use client";

import { useAction } from "next-safe-action/hooks";
import { cancelStockAlert, confirmStockAlert } from "../actions";

type Props = { id: string; token: string; mode: "confirm" | "cancel" };

export function StockAlertLinkButton({ id, token, mode }: Props) {
  const { execute, result, isPending } = useAction(
    mode === "confirm" ? confirmStockAlert : cancelStockAlert,
  );

  if (result.data?.success)
    return (
      <p className="font-medium text-primary" role="status">
        {mode === "confirm"
          ? "✓ Potwierdzone. Napiszemy, gdy produkt wróci do sprzedaży."
          : "✓ Powiadomienie anulowane."}
      </p>
    );

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => execute({ id, token })}
        disabled={isPending}
        className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-deep disabled:opacity-60"
      >
        {isPending ? "Chwileczkę…" : mode === "confirm" ? "Potwierdzam" : "Anuluj powiadomienie"}
      </button>
      {result.serverError && <p className="text-sm text-destructive">{result.serverError}</p>}
    </div>
  );
}
