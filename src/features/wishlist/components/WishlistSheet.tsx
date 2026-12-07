"use client";

import { Heart, X } from "lucide-react";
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
import { WishlistItemCard } from "./WishlistItemCard";

/** The wishlist drawer. Loaded on first open by WishlistIconClient, so the
 * dialog library stays out of every page's first-load JS. */
export function WishlistSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { wishlistItems: items } = useStorefrontSession();
  const itemCount = items.length;
  const setOpen = onOpenChange;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="text-base font-semibold">
            Ulubione {itemCount > 0 && `(${itemCount})`}
          </SheetTitle>
          <SheetClose
            className="-mr-2 flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="Zamknij ulubione"
          >
            <X className="size-5" />
          </SheetClose>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
              <Heart className="size-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Brak ulubionych produktów</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-primary hover:underline"
              >
                Przeglądaj katalog
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {items.map((item) => (
                <WishlistItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <SheetFooter>
            <Link
              href="/ulubione"
              onClick={() => setOpen(false)}
              className="block w-full rounded-lg border border-border px-4 py-3 text-center text-sm font-medium text-foreground hover:bg-muted"
            >
              Zobacz wszystkie ulubione
            </Link>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
