import { ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { ctaClass } from "@/components/ui/cta";
import { CartList } from "@/features/cart/components/CartList";
import { CartSummary } from "@/features/cart/components/CartSummary";
import { effectiveUnitPricePln, saleSubtotalPln } from "@/features/cart/lib/pricing";
import { CART_COOKIE_NAME, getCart, getCartByCustomerId } from "@/features/cart/lib/session";
import { cheapestPaidRate } from "@/features/checkout/lib/shipping";
import { getShippingRates } from "@/features/checkout/lib/shipping-rates";
import { isTierPromoLive } from "@/features/promotions/lib/tiered";
import { getShopSettings } from "@/features/settings/lib/shop-settings";
import { auth } from "@/lib/auth";
import { pluralPl } from "@/lib/format";

export const metadata: Metadata = {
  title: "Koszyk",
  robots: { index: false, follow: false },
};

export default async function KoszykPage() {
  const session = await auth();
  let cart = null;

  if (session?.user?.id) {
    cart = await getCartByCustomerId(session.user.id);
  } else {
    const cookieStore = await cookies();
    const cartId = cookieStore.get(CART_COOKIE_NAME)?.value;
    cart = cartId ? await getCart(cartId) : null;
  }

  const items = cart?.items ?? [];
  const [{ freeShippingThresholdPln, tierPromo }, shippingRates] = await Promise.all([
    getShopSettings(),
    getShippingRates(),
  ]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex size-20 items-center justify-center rounded-full bg-muted">
            <ShoppingCart className="size-9 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <PageTitle>Twój koszyk jest pusty</PageTitle>
            <p className="text-muted-foreground">Przejrzyj katalog i dodaj produkty do koszyka.</p>
          </div>
          <Link href="/katalog" className={ctaClass()}>
            Przejdź do katalogu
          </Link>
        </div>
      </div>
    );
  }

  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + effectiveUnitPricePln(item) * item.quantity,
    0,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <PageTitle>
          Koszyk{" "}
          <span className="text-lg font-normal text-muted-foreground">
            ({itemCount} {pluralPl(itemCount, "produkt", "produkty", "produktów")})
          </span>
        </PageTitle>
        <Link
          href="/katalog"
          className="group flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <span className="transition-transform spring-snappy group-hover:-translate-x-0.5">←</span>
          Kontynuuj zakupy
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 rounded-xl bg-card shadow-card lg:self-start">
          <CartList items={items} />
        </div>

        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <CartSummary
            subtotal={subtotal}
            saleSubtotal={saleSubtotalPln(items)}
            promo={isTierPromoLive(tierPromo) ? tierPromo : null}
            freeShippingThresholdPln={freeShippingThresholdPln}
            cheapestShippingPln={cheapestPaidRate(shippingRates)}
          />
        </div>
      </div>
    </div>
  );
}
