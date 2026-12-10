// Default listing order ("Polecane"): one score per product, higher first.
// Pure: the cron route loads the signals, this decides the order.

export type RankInput = {
  id: string;
  brandId: string | null;
  createdAt: Date;
  hasImage: boolean;
  /** Real stock on the shop shelf (Subiekt), not the nominal stock of on-demand items */
  inShop: boolean;
  onPromo: boolean;
  /** Product page views, last 28 days (GA4) */
  views: number;
  /** The shop's own gift set (SKU ZESTAW-…) */
  ownSet: boolean;
};

export const RANK = {
  ownSet: 100,
  inShop: 40,
  promo: 15,
  viewsMax: 30,
  freshMax: 10,
  freshDays: 14,
  noImage: -100,
  /** Each further product of the same brand loses this much, up to brandMax */
  brandStep: 2,
  brandMax: 30,
} as const;

const DAY = 86_400_000;

export function baseScore(p: RankInput, now: Date): number {
  const ageDays = (now.getTime() - p.createdAt.getTime()) / DAY;
  const fresh = ageDays < RANK.freshDays ? RANK.freshMax * (1 - ageDays / RANK.freshDays) : 0;
  const views = Math.min(RANK.viewsMax, 10 * Math.log2(1 + p.views));
  return Math.round(
    (p.ownSet ? RANK.ownSet : 0) +
      (p.inShop ? RANK.inShop : 0) +
      (p.onPromo ? RANK.promo : 0) +
      (p.hasImage ? 0 : RANK.noImage) +
      views +
      fresh,
  );
}

/**
 * Scores with a brand spread: within a brand, products are ranked by base
 * score and each next one loses a little, so a brand with 100 products
 * does not fill the first page of every listing.
 */
export function rankScores(products: RankInput[], now: Date): Map<string, number> {
  const base = new Map(products.map((p) => [p.id, baseScore(p, now)]));
  const byBrand = new Map<string, RankInput[]>();
  for (const p of products) {
    if (!p.brandId) continue;
    const list = byBrand.get(p.brandId) ?? [];
    list.push(p);
    byBrand.set(p.brandId, list);
  }
  const scores = new Map(base);
  for (const list of byBrand.values()) {
    list
      .sort(
        (a, b) =>
          (base.get(b.id) ?? 0) - (base.get(a.id) ?? 0) ||
          b.createdAt.getTime() - a.createdAt.getTime() ||
          a.id.localeCompare(b.id),
      )
      .forEach((p, i) => {
        const penalty = Math.min(RANK.brandMax, i * RANK.brandStep);
        scores.set(p.id, (base.get(p.id) ?? 0) - penalty);
      });
  }
  return scores;
}
