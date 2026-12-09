import { unstable_cache } from "next/cache";
import type { GiftSetListItem } from "@/features/gift-sets/components/GiftSetCard";
import { getOwnGiftSets } from "@/features/gift-sets/lib/own-sets";
import { DEFAULT_GIFT_BUILDER_POLICY } from "@/features/gift-sets/lib/pricing";
import { prisma } from "@/lib/prisma";

export const GIFT_SETS_TAG = "gift-sets";

/** Item count + the first items' main packshots, for the card fallback image. */
export const GIFT_SET_ITEM_IMAGES = {
  _count: { select: { items: true } },
  items: {
    take: 3,
    select: {
      variant: {
        select: {
          product: {
            select: { images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } } },
          },
        },
      },
    },
  },
} as const;

type WithItemImages = {
  _count: { items: number };
  items: { variant: { product: { images: { url: string }[] } } }[];
};

export function toGiftSetListItem<T extends WithItemImages>({ _count, items, ...gs }: T) {
  return {
    ...gs,
    itemCount: _count.items,
    itemImages: items.flatMap((i) => i.variant.product.images.map((im) => im.url)),
  };
}

// One row of sets on desktop, 2×2 on phones; the builder gets a strip below
const HOME_GIFT_SETS_LIMIT = 4;

export const getHomeGiftSets = unstable_cache(
  async (): Promise<{ giftSets: GiftSetListItem[]; builderActive: boolean }> => {
    const [own, sets, settings] = await Promise.all([
      getOwnGiftSets(HOME_GIFT_SETS_LIMIT),
      prisma.giftSet.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        take: HOME_GIFT_SETS_LIMIT,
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
      prisma.giftBuilderSettings.findUnique({ where: { id: 1 }, select: { isActive: true } }),
    ]);
    return {
      // The shop's own sets first, GiftSet rows fill the rest of the row
      giftSets: [...own, ...sets.map(toGiftSetListItem)].slice(0, HOME_GIFT_SETS_LIMIT),
      builderActive: (settings ?? DEFAULT_GIFT_BUILDER_POLICY).isActive,
    };
  },
  ["home-gift-sets-v4"],
  { tags: [GIFT_SETS_TAG, "products"] },
);

/** What the gift category page says about the gift-set page: how many ready sets
 * there are, from what price, and whether the builder is on. */
export const getGiftHubTeaser = unstable_cache(
  async (): Promise<{ setCount: number; fromPln: number | null; builderActive: boolean }> => {
    const [agg, settings] = await Promise.all([
      prisma.giftSet.aggregate({
        where: { status: "ACTIVE" },
        _count: true,
        _min: { pricePln: true },
      }),
      prisma.giftBuilderSettings.findUnique({ where: { id: 1 }, select: { isActive: true } }),
    ]);
    return {
      setCount: agg._count,
      fromPln: agg._min.pricePln,
      builderActive: (settings ?? DEFAULT_GIFT_BUILDER_POLICY).isActive,
    };
  },
  ["gift-hub-teaser-v1"],
  { tags: [GIFT_SETS_TAG] },
);
