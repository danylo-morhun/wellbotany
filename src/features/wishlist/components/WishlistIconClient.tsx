"use client";

import { Heart } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { headerBadgeClass, headerIconClass } from "@/components/layout/header-icon";
import { useCountBump } from "@/components/layout/useCountBump";
import { useStorefrontSession } from "@/features/session/components/StorefrontSessionProvider";

// The drawer loads on first use (warmed on hover/focus), not with every page
const loadWishlistSheet = () => import("./WishlistSheet");
const WishlistSheet = dynamic(() => loadWishlistSheet().then((m) => m.WishlistSheet), {
  ssr: false,
});

export function WishlistIconClient() {
  const { wishlistItems: items } = useStorefrontSession();
  const itemCount = items.length;
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const bump = useCountBump(itemCount);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
        onPointerEnter={loadWishlistSheet}
        onFocus={loadWishlistSheet}
        aria-label={`Ulubione${itemCount > 0 ? ` (${itemCount})` : ""}`}
        className={headerIconClass}
      >
        <Heart className="size-5" aria-hidden />
        {itemCount > 0 && (
          <span
            aria-hidden
            key={bump}
            className={`${headerBadgeClass} bg-destructive text-destructive-foreground ${bump ? "animate-badge-bump motion-reduce:animate-none" : ""}`}
          >
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
      </button>

      {used && <WishlistSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}
