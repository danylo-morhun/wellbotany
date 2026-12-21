import type { Metadata } from "next";
import { PageTitle } from "@/components/PageTitle";
import { MAIN_IMAGE_FIRST } from "@/features/catalog/lib/main-image";
import { GiftBuilder } from "@/features/gift-sets/components/GiftBuilder";
import { DEFAULT_GIFT_BUILDER_POLICY } from "@/features/gift-sets/lib/pricing";
import { sellableStock } from "@/features/products/lib/availability";
import { prisma } from "@/lib/prisma";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Złóż własny zestaw prezentowy",
  ...pageSeo("/zestawy-prezentowe/stworz"),
};

type CategoryChain = { namePl: string; parent?: CategoryChain | null } | null;

function rootCategoryName(category: CategoryChain): string | null {
  let c = category;
  while (c?.parent) c = c.parent;
  return c?.namePl ?? null;
}

export default async function GiftBuilderPage() {
  const savedSettings = await prisma.giftBuilderSettings.findUnique({ where: { id: 1 } });
  const settings = savedSettings ?? DEFAULT_GIFT_BUILDER_POLICY;

  if (!settings.isActive) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6 lg:px-8">
        <PageTitle>Kreator zestawów jest chwilowo niedostępny</PageTitle>
        <p className="mt-2 text-muted-foreground">Zajrzyj do gotowych zestawów prezentowych.</p>
      </div>
    );
  }

  const [variants, packagings] = await Promise.all([
    prisma.productVariant.findMany({
      where: { isActive: true, product: { isGiftEligible: true, status: "ACTIVE" } },
      select: {
        id: true,
        pricePln: true,
        stock: true,
        isUnavailable: true,
        optionValue: true,
        product: {
          select: {
            namePl: true,
            // Root category names the filter chips (Suplementy, Zdrowa żywność, …)
            category: {
              select: {
                namePl: true,
                parent: { select: { namePl: true, parent: { select: { namePl: true } } } },
              },
            },
            images: {
              select: { url: true },
              take: 1,
              orderBy: MAIN_IMAGE_FIRST,
            },
          },
        },
      },
      orderBy: { product: { namePl: "asc" } },
    }),
    prisma.giftPackaging.findMany({
      where: { isActive: true },
      select: { id: true, namePl: true, extraPricePln: true, imageUrl: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  const pool = variants.map((v) => ({
    variantId: v.id,
    productName: v.product.namePl,
    optionValue: v.optionValue,
    pricePln: v.pricePln,
    stock: sellableStock(v),
    imageUrl: v.product.images[0]?.url ?? null,
    group: rootCategoryName(v.product.category),
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <PageTitle>{settings.namePl}</PageTitle>
        <p className="mt-2 text-muted-foreground">
          Wybierz od {settings.minItems} do {settings.maxItems} produktów i złóż zestaw dokładnie
          dla siebie.
        </p>
      </div>

      <GiftBuilder settings={settings} pool={pool} packagings={packagings} />
    </div>
  );
}
