import { ArrowRight, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import { GiftSetCard, type GiftSetListItem } from "@/features/gift-sets/components/GiftSetCard";
import { GIFT_SET_ITEM_IMAGES, toGiftSetListItem } from "@/features/gift-sets/lib/homepage";
import { getOwnGiftSets } from "@/features/gift-sets/lib/own-sets";
import { prisma } from "@/lib/prisma";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Zestawy prezentowe",
  ...pageSeo("/zestawy-prezentowe"),
};

export default async function GiftSetsPage() {
  const [own, curated] = await Promise.all([
    getOwnGiftSets(),
    prisma.giftSet.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      select: {
        slug: true,
        namePl: true,
        imageUrl: true,
        pricePln: true,
        comparePricePln: true,
        lowestPrice30dPln: true,
        ...GIFT_SET_ITEM_IMAGES,
      },
    }),
  ]);
  const giftSets: GiftSetListItem[] = [...own, ...curated.map(toGiftSetListItem)];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Zestawy prezentowe", href: "/zestawy-prezentowe" },
        ]}
      />
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Zestawy prezentowe</h1>
        <p className="mt-2 text-muted-foreground">
          Gotowe zestawy dobrane przez nas albo złóż własny, dokładnie taki, jaki chcesz podarować.
        </p>
      </div>

      <Link
        href="/zestawy-prezentowe/stworz"
        className="mb-10 flex flex-col items-start justify-between gap-5 rounded-2xl bg-primary p-6 text-primary-foreground shadow-card sm:flex-row sm:items-center sm:p-8"
      >
        <div className="flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
            <Sparkles className="size-6" />
          </div>
          <div>
            <p className="text-xl font-extrabold tracking-tight">Złóż własny zestaw</p>
            <p className="mt-1 text-sm text-primary-foreground/85">
              Wybierz produkty samodzielnie i stwórz spersonalizowany prezent
            </p>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-2 rounded-full bg-primary-foreground px-5 py-3 text-sm font-semibold text-primary">
          Stwórz zestaw
          <ArrowRight className="size-4" />
        </span>
      </Link>

      {giftSets.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {giftSets.map((gs) => (
            <GiftSetCard key={gs.href ?? gs.slug} giftSet={gs} />
          ))}
        </div>
      ) : (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Brak gotowych zestawów — złóż własny powyżej.
        </p>
      )}
    </div>
  );
}
