import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { AddCuratedGiftSetButton } from "@/features/gift-sets/components/AddCuratedGiftSetButton";
import { sellableStock } from "@/features/products/lib/availability";
import { formatPrice } from "@/lib/format";
import { publicImageUrl } from "@/lib/image-loader";
import { omnibusNote, referencePrice } from "@/lib/omnibus";
import { prisma } from "@/lib/prisma";
import { pageSeo } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

// Rendered on first request, then cached until a gift set or product edit
// revalidates /zestawy-prezentowe (ISR) — same as product pages
export async function generateStaticParams() {
  return [];
}

// generateMetadata and the page read the same set — one query per render
const getGiftSet = cache(async (slug: string) => {
  return prisma.giftSet.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      items: {
        include: {
          variant: {
            select: {
              id: true,
              optionValue: true,
              pricePln: true,
              stock: true,
              isUnavailable: true,
              product: { select: { namePl: true } },
            },
          },
        },
      },
    },
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const giftSet = await getGiftSet(slug);
  if (!giftSet) return { title: "Zestaw prezentowy" };
  return {
    title: `${giftSet.namePl} – zestaw prezentowy`,
    ...pageSeo(`/zestawy-prezentowe/${giftSet.slug}`, {
      ...(giftSet.imageUrl && { images: [{ url: publicImageUrl(giftSet.imageUrl) }] }),
    }),
  };
}

export default async function GiftSetDetailPage({ params }: Props) {
  const { slug } = await params;
  const giftSet = await getGiftSet(slug);
  if (!giftSet) notFound();

  const isAvailable = giftSet.items.every((i) => sellableStock(i.variant) >= i.quantity);
  const lowestNote = omnibusNote(giftSet);
  const struckPrice = referencePrice(giftSet);

  return (
    <PageContainer className="py-8">
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Zestawy prezentowe", href: "/zestawy-prezentowe" },
          { name: giftSet.namePl, href: `/zestawy-prezentowe/${giftSet.slug}` },
        ]}
      />
      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-card shadow-card">
          {giftSet.imageUrl ? (
            <Image
              src={giftSet.imageUrl}
              alt={giftSet.namePl}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-8"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              Brak zdjęcia
            </div>
          )}
        </div>

        <div>
          <PageTitle size="compact">{giftSet.namePl}</PageTitle>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <span className="text-2xl font-bold text-foreground">
              {formatPrice(giftSet.pricePln)}
            </span>
            {struckPrice != null && (
              <span className="text-base text-muted-foreground line-through">
                {formatPrice(struckPrice)}
              </span>
            )}
          </div>
          {lowestNote && <p className="mt-1 text-sm text-muted-foreground">{lowestNote}</p>}

          {giftSet.descriptionPl && (
            <p className="mt-4 text-sm text-muted-foreground">{giftSet.descriptionPl}</p>
          )}

          <div className="mt-6 rounded-2xl bg-secondary/60 p-4">
            <p className="mb-2 text-sm font-semibold">W zestawie:</p>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {giftSet.items.map((item) => (
                <li key={item.id} className="flex justify-between">
                  <span>
                    {item.quantity}× {item.variant.product.namePl}
                    {item.variant.optionValue ? ` — ${item.variant.optionValue}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6">
            <AddCuratedGiftSetButton giftSetId={giftSet.id} disabled={!isAvailable} />
            {!isAvailable && (
              <p className="mt-2 text-center text-sm text-destructive">
                Jeden z produktów w zestawie jest chwilowo niedostępny
              </p>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
