"use client";

import { ShoppingCart } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { headerBadgeClass, headerIconClass } from "@/components/layout/header-icon";
import { useCountBump } from "@/components/layout/useCountBump";
import { useStorefrontSession } from "@/features/session/components/StorefrontSessionProvider";
import { toast } from "@/lib/toast";

// The drawer loads on first use (warmed on hover/focus), not with every page
const loadCartSheet = () => import("./CartSheet");
const CartSheet = dynamic(() => loadCartSheet().then((m) => m.CartSheet), { ssr: false });

export function CartIconClient() {
  const { cartItems: items } = useStorefrontSession();
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const bump = useCountBump(itemCount);

  useEffect(() => {
    const handleOpen = () => {
      toast.dismiss();
      setUsed(true);
      setOpen(true);
    };
    window.addEventListener("cart:open", handleOpen);
    return () => window.removeEventListener("cart:open", handleOpen);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
        onPointerEnter={loadCartSheet}
        onFocus={loadCartSheet}
        aria-label={`Koszyk${itemCount > 0 ? ` (${itemCount})` : ""}`}
        className={headerIconClass}
      >
        <ShoppingCart className="size-5" aria-hidden />
        {itemCount > 0 && (
          <span
            key={bump}
            aria-hidden
            className={`${headerBadgeClass} bg-primary text-primary-foreground ${bump ? "animate-badge-bump motion-reduce:animate-none" : ""}`}
          >
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
      </button>

      {used && <CartSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}
