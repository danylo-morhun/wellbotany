"use client";

import { useAction } from "next-safe-action/hooks";
import { Cta } from "@/components/ui/cta";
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
      <Cta onClick={() => execute({ id, token })} disabled={isPending}>
        {isPending ? "Chwileczkę…" : mode === "confirm" ? "Potwierdzam" : "Anuluj powiadomienie"}
      </Cta>
      {result.serverError && <p className="text-sm text-destructive">{result.serverError}</p>}
    </div>
  );
}
