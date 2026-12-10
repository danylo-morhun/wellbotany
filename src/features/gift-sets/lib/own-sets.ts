import { PRODUCT_LIST_SELECT, type ProductListItem } from "@/features/catalog/actions";
import type { GiftSetListItem } from "@/features/gift-sets/components/GiftSetCard";
import { prisma } from "@/lib/prisma";

/**
 * Gift sets the shop packs itself are ordinary products (packaging is a variant:
 * foil or box), not GiftSet rows. Their variants' SKUs start with this prefix,
 * which keeps single gift ideas in the same category (chocolates) out of the list.
 */
export const OWN_SET_SKU_PREFIX = "ZESTAW-";

/** Number of items in the set: the first list of the description ("W zestawie znajdziesz"). */
export function countSetItems(descriptionPl: string | null): number | null {
  const list = descriptionPl?.match(/<ul[^>]*>([\s\S]*?)<\/ul>/i)?.[1];
  const count = list?.match(/<li[\s>]/gi)?.length ?? 0;
  return count > 0 ? count : null;
}

export async function getOwnGiftSets(take?: number): Promise<GiftSetListItem[]> {
  const products = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      variants: { some: { sku: { startsWith: OWN_SET_SKU_PREFIX } } },
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      slug: true,
      namePl: true,
      descriptionPl: true,
      images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
      variants: {
        where: { isActive: true },
        orderBy: { pricePln: "asc" },
        take: 1,
        select: { pricePln: true, comparePricePln: true, lowestPrice30dPln: true },
      },
    },
  });
  return products.flatMap((p) => {
    const v = p.variants[0];
    if (!v) return [];
    return [
      {
        slug: p.slug,
        href: `/produkt/${p.slug}`,
        namePl: p.namePl,
        imageUrl: p.images[0]?.url ?? null,
        pricePln: v.pricePln,
        comparePricePln: v.comparePricePln,
        lowestPrice30dPln: v.lowestPrice30dPln,
        itemCount: countSetItems(p.descriptionPl),
        priceFrom: true,
      },
    ];
  });
}

/** Catalog category that holds the shop's own sets and single gifts (shown as "Pomysły na prezent"). */
export const GIFT_CATEGORY_SLUG = "prezenty-swiateczne";

/**
 * Single gifts (chocolates and the like) from the gift category: every active product
 * there except the own sets, which the gift page already lists as sets.
 */
export async function getSmallGifts(take = 8): Promise<ProductListItem[]> {
  return prisma.product.findMany({
    where: {
      status: "ACTIVE",
      categoryLinks: { some: { category: { slug: GIFT_CATEGORY_SLUG } } },
      NOT: { variants: { some: { sku: { startsWith: OWN_SET_SKU_PREFIX } } } },
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take,
    select: PRODUCT_LIST_SELECT,
  });
}
