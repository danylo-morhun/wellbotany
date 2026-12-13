import { Heart } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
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
          <PageTitle>Brak ulubionych produktów</PageTitle>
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
    <PageContainer width="2xl" className="py-8">
      <PageTitle className="mb-8">Ulubione ({items.length})</PageTitle>
      <div className="space-y-3">
        {items.map((item) => (
          <WishlistItemCard key={item.id} item={item} />
        ))}
      </div>
    </PageContainer>
  );
}
