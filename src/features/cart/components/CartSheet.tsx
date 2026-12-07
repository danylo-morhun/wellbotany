"use client";

import { ShoppingCart, X } from "lucide-react";
import Link from "next/link";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useStorefrontSession } from "@/features/session/components/StorefrontSessionProvider";
import { formatPrice } from "@/lib/format";
import { groupCartItems } from "../lib/grouping";
import { effectiveUnitPricePln } from "../lib/pricing";
import { CartItemRow } from "./CartItemRow";
import { GiftSetCartRow } from "./GiftSetCartRow";

/** The cart drawer. Loaded on first open by CartIconClient, so the dialog
 * library and the cart rows stay out of every page's first-load JS. */
export function CartSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { cartItems: items } = useStorefrontSession();
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const setOpen = onOpenChange;
  const subtotal = items.reduce(
    (sum, item) => sum + effectiveUnitPricePln(item) * item.quantity,
    0,
  );
  const rows = groupCartItems(items);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="text-base font-semibold">
            Koszyk {itemCount > 0 && `(${itemCount})`}
          </SheetTitle>
          <SheetClose
            className="-mr-2 flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="Zamknij koszyk"
          >
            <X className="size-5" />
          </SheetClose>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
              <ShoppingCart className="size-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Twój koszyk jest pusty</p>
              <Link
                href="/katalog"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center rounded-full bg-secondary px-5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
              >
                Przeglądaj katalog
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {rows.map((row) =>
                row.kind === "single" ? (
                  <CartItemRow key={row.item.id} item={row.item} />
                ) : (
                  <GiftSetCartRow
                    key={row.groupId}
                    groupId={row.groupId}
                    label={row.label}
                    items={row.items}
                    totalPln={row.totalPln}
                    packagingLabel={row.packagingLabel}
                    giftMessage={row.giftMessage}
                  />
                ),
              )}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <SheetFooter>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>Razem</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <Link
                href="/koszyk"
                onClick={() => setOpen(false)}
                className="block w-full rounded-full bg-primary px-4 py-3 text-center text-sm font-medium text-primary-foreground transition-colors duration-200 hover:bg-primary-deep motion-reduce:transition-none"
              >
                Przejdź do koszyka
              </Link>
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
