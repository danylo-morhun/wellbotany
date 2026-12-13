"use client";

import { Check, Gift } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { Cta } from "@/components/ui/cta";
import { useRefreshStorefront } from "@/features/session/components/StorefrontSessionProvider";
import { toast } from "@/lib/toast";
import { addCuratedGiftSetToCart } from "../actions";

type Props = { giftSetId: string; disabled?: boolean };

export function AddCuratedGiftSetButton({ giftSetId, disabled = false }: Props) {
  const refresh = useRefreshStorefront();
  const [succeeded, setSucceeded] = useState(false);

  const { execute, isExecuting } = useAction(addCuratedGiftSetToCart, {
    onSuccess: () => {
      void refresh();
      setSucceeded(true);
      setTimeout(() => setSucceeded(false), 1500);
      toast.success("Zestaw dodany do koszyka", {
        duration: 4000,
        action: {
          label: "Otwórz koszyk →",
          onClick: () => window.dispatchEvent(new Event("cart:open")),
        },
      });
    },
    onError: ({ error }) => {
      toast.error("Błąd", { description: error.serverError ?? "Nie udało się dodać zestawu" });
    },
  });

  return (
    <Cta size="lg" wide disabled={disabled || isExecuting} onClick={() => execute({ giftSetId })}>
      {succeeded ? (
        <Check className="size-4" strokeWidth={2} />
      ) : (
        <Gift className="size-4" strokeWidth={1.75} />
      )}
      {isExecuting ? "Dodawanie…" : succeeded ? "Dodano" : "Dodaj zestaw do koszyka"}
    </Cta>
  );
}
