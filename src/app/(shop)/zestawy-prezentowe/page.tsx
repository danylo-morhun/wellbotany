import { ArrowRight, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { GiftSetCard, type GiftSetListItem } from "@/features/gift-sets/components/GiftSetCard";
import { GIFT_SET_ITEM_IMAGES, toGiftSetListItem } from "@/features/gift-sets/lib/homepage";
import {
  GIFT_CATEGORY_SLUG,
  getOwnGiftSets,
  getSmallGifts,
} from "@/features/gift-sets/lib/own-sets";
import { prisma } from "@/lib/prisma";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Zestawy prezentowe",
  ...pageSeo("/zestawy-prezentowe"),
};

const GRID = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4";

// Product edits revalidate this path; the hour bounds stock drift from orders
export const revalidate = 3600;

export default async function GiftSetsPage() {
  const [own, curated, smallGifts] = await Promise.all([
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
    getSmallGifts(),
  ]);
  const curatedSets: GiftSetListItem[] = curated.map(toGiftSetListItem);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Zestawy prezentowe", href: "/zestawy-prezentowe" },
        ]}
      />
      <div className="mb-8">
        <PageTitle>Zestawy prezentowe</PageTitle>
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

      {own.length > 0 && (
        <div className={GRID}>
          {own.map((gs) => (
            <GiftSetCard key={gs.href ?? gs.slug} giftSet={gs} />
          ))}
        </div>
      )}

      {smallGifts.length > 0 && (
        <section aria-labelledby="small-gifts-h" className="mt-14 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <h2 id="small-gifts-h" className="text-2xl font-bold tracking-tight">
                Pojedyncze prezenty
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Czekolady, miedziane naczynia i inne upominki: dorzuć do zestawu albo podaruj
                osobno.
              </p>
            </div>
            <Link
              href={`/kategoria/${GIFT_CATEGORY_SLUG}`}
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              Wszystkie pomysły na prezent
              <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 lg:gap-5">
            {smallGifts.map((p) => (
              <div key={p.id} className="contents">
                <ProductCard product={p} headingLevel={3} />
              </div>
            ))}
          </div>
        </section>
      )}

      {curatedSets.length > 0 && (
        <section aria-labelledby="more-sets-h" className="mt-14 space-y-4">
          <h2 id="more-sets-h" className="text-2xl font-bold tracking-tight">
            Więcej zestawów
          </h2>
          <div className={GRID}>
            {curatedSets.map((gs) => (
              <GiftSetCard key={gs.slug} giftSet={gs} headingLevel={3} />
            ))}
          </div>
        </section>
      )}

      {own.length + curatedSets.length + smallGifts.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Brak gotowych zestawów — złóż własny powyżej.
        </p>
      )}
    </div>
  );
}
