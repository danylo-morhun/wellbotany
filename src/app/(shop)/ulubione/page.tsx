import { Heart } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ctaClass } from "@/components/ui/cta";
import { WishlistItemCard } from "@/features/wishlist/components/WishlistItemCard";
import { getWishlist, WISHLIST_COOKIE_NAME } from "@/features/wishlist/lib/session";

export const metadata: Metadata = {
  title: "Ulubione",
  robots: { index: false, follow: false },
};

export default async function UlubinonePage() {
  const cookieStore = await cookies();
  const wishlistId = cookieStore.get(WISHLIST_COOKIE_NAME)?.value;
  const wishlist = wishlistId ? await getWishlist(wishlistId) : null;
  const items = wishlist?.items ?? [];

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Heart className="size-12 text-muted-foreground" />
          <h1 className="text-balance text-2xl">Brak ulubionych produktów</h1>
          <p className="text-muted-foreground">
            Dodaj produkty do ulubionych, klikając ikonę serca na stronie produktu.
          </p>
          <Link href="/katalog" className={ctaClass()}>
            Przejdź do katalogu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-balance text-2xl">Ulubione ({items.length})</h1>
      <div className="space-y-3">
        {items.map((item) => (
          <WishlistItemCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
