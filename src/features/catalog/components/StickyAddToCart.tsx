"use client";

import { Check } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import { PAGE_EDGE } from "@/components/PageContainer";
import { Cta } from "@/components/ui/cta";
import { addToCart } from "@/features/cart/actions";
import { useRefreshStorefront } from "@/features/session/components/StorefrontSessionProvider";
import { trackItems } from "@/lib/analytics";
import { formatPrice } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Props = {
  productName: string;
  selectedVariantId: string;
  price: number;
  stock: number;
  anchorRef: RefObject<HTMLElement | null>;
};

export function StickyAddToCart({
  productName,
  selectedVariantId,
  price,
  stock,
  anchorRef,
}: Props) {
  const [anchorGone, setAnchorGone] = useState(false);
  const [footerShown, setFooterShown] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = useRefreshStorefront();

  const { execute, isExecuting } = useAction(addToCart, {
    onSuccess: ({ data, input }) => {
      if (data?.item) trackItems("add_to_cart", [{ ...data.item, quantity: input.quantity }]);
      void refresh();
      if (successTimer.current) clearTimeout(successTimer.current);
      setSucceeded(true);
      successTimer.current = setTimeout(() => setSucceeded(false), 1500);
      toast.success("Dodano do koszyka", {
        description: productName,
        duration: 4000,
        action: {
          label: "Otwórz koszyk →",
          onClick: () => window.dispatchEvent(new Event("cart:open")),
        },
      });
    },
    onError: ({ error }) => toast.error(error.serverError ?? "Błąd dodawania"),
  });

  useEffect(() => {
    const el = anchorRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setAnchorGone(!entry.isIntersecting), {
      threshold: 0,
    });
    observer.observe(el);
    // Steps aside at the page end so it never covers the footer's legal lines
    const footer = document.querySelector("footer");
    const footerObserver = new IntersectionObserver(([entry]) =>
      setFooterShown(entry.isIntersecting),
    );
    if (footer) footerObserver.observe(footer);
    return () => {
      observer.disconnect();
      footerObserver.disconnect();
    };
  }, [anchorRef]);

  if (!anchorGone || footerShown) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 py-3 shadow-lg backdrop-blur-sm">
      <div className={cn(PAGE_EDGE, "flex items-center justify-between gap-4")}>
        <div>
          <p className="line-clamp-1 text-sm font-semibold">{productName}</p>
          <p className="text-lg font-bold text-primary">{formatPrice(price)}</p>
        </div>
        <Cta
          onClick={() => execute({ variantId: selectedVariantId, quantity: 1 })}
          disabled={isExecuting || stock <= 0}
        >
          <span
            key={stock <= 0 ? "brak" : isExecuting ? "loading" : succeeded ? "success" : "idle"}
            className="inline-flex items-center gap-1.5 animate-text-in motion-reduce:animate-none"
          >
            {stock <= 0 ? (
              "Brak"
            ) : isExecuting ? (
              "…"
            ) : succeeded ? (
              <>
                <Check className="size-4" aria-hidden />
                Dodano
              </>
            ) : (
              "Dodaj do koszyka"
            )}
          </span>
        </Cta>
      </div>
    </div>
  );
}
