"use client";

import { Check, ShoppingCart } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { Cta } from "@/components/ui/cta";
import { useRefreshStorefront } from "@/features/session/components/StorefrontSessionProvider";
import { trackItems } from "@/lib/analytics";
import { toast } from "@/lib/toast";
import { addToCart } from "../actions";

type Props = {
  variantId: string;
  disabled?: boolean;
};

export function QuickAddButton({ variantId, disabled = false }: Props) {
  const refresh = useRefreshStorefront();
  const [succeeded, setSucceeded] = useState(false);

  const { execute, isExecuting } = useAction(addToCart, {
    onSuccess: ({ data, input }) => {
      if (data?.item) trackItems("add_to_cart", [{ ...data.item, quantity: input.quantity }]);
      void refresh();
      setSucceeded(true);
      setTimeout(() => setSucceeded(false), 1500);
      toast.success("Dodano do koszyka", {
        duration: 4000,
        action: {
          label: "Otwórz koszyk →",
          onClick: () => window.dispatchEvent(new Event("cart:open")),
        },
      });
    },
    onError: ({ error }) => {
      toast.error("Błąd", { description: error.serverError ?? "Nie udało się dodać do koszyka" });
    },
  });

  return (
    <Cta
      tone="secondary"
      size="sm"
      wide
      disabled={disabled || isExecuting}
      onClick={(e) => {
        e.preventDefault();
        execute({ variantId, quantity: 1 });
      }}
      className="px-2"
    >
      {succeeded && !isExecuting ? (
        <Check className="size-4" strokeWidth={2} aria-hidden />
      ) : (
        <ShoppingCart className="size-4" strokeWidth={1.75} aria-hidden />
      )}
      <span
        key={isExecuting ? "loading" : succeeded ? "success" : "idle"}
        className="animate-text-in motion-reduce:animate-none"
      >
        {isExecuting ? "Dodawanie…" : succeeded ? "Dodano" : "Do koszyka"}
      </span>
    </Cta>
  );
}
