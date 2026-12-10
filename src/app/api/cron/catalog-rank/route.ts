// Nightly (wb-catalog-rank.timer): recomputes Product.rankScore, the default
// "Polecane" order of every listing. Signals: shelf stock in Subiekt, promo,
// GA4 product views (28 days), freshness, own gift sets, brand spread.
// Listings read the score live, so no cache to revalidate.
import { NextResponse } from "next/server";
import { productPageViews } from "@/features/analytics/lib/google-reports";
import { rankScores } from "@/features/catalog/lib/rank";
import { OWN_SET_SKU_PREFIX } from "@/features/gift-sets/lib/own-sets";
import { prisma } from "@/lib/prisma";
import { safeCompare } from "@/lib/timing-safe-equal";

export const dynamic = "force-dynamic";

const VIEW_DAYS = 28;

export async function GET(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeCompare(header, `Bearer ${secret}`)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  // Without GA4 the rank still works on the other signals
  const views = await productPageViews(VIEW_DAYS).catch((e) => {
    console.error("[catalog-rank] GA4:", e);
    return null;
  });

  const products = await prisma.product.findMany({
    select: {
      id: true,
      slug: true,
      brandId: true,
      createdAt: true,
      rankScore: true,
      images: { select: { id: true }, take: 1 },
      variants: {
        where: { isActive: true },
        select: {
          sku: true,
          pricePln: true,
          comparePricePln: true,
          stockLevels: { where: { quantity: { gt: 0 } }, select: { quantity: true }, take: 1 },
        },
      },
    },
  });

  const scores = rankScores(
    products.map((p) => ({
      id: p.id,
      brandId: p.brandId,
      createdAt: p.createdAt,
      hasImage: p.images.length > 0,
      inShop: p.variants.some((v) => v.stockLevels.length > 0),
      onPromo: p.variants.some((v) => (v.comparePricePln ?? 0) > v.pricePln),
      views: views?.get(p.slug) ?? 0,
      ownSet: p.variants.some((v) => v.sku.startsWith(OWN_SET_SKU_PREFIX)),
    })),
    new Date(),
  );

  // One updateMany per score value: a few hundred queries instead of thousands
  const changed = new Map<number, string[]>();
  for (const p of products) {
    const score = scores.get(p.id) ?? 0;
    if (score === p.rankScore) continue;
    changed.set(score, [...(changed.get(score) ?? []), p.id]);
  }
  for (const [rankScore, ids] of changed) {
    await prisma.product.updateMany({ where: { id: { in: ids } }, data: { rankScore } });
  }

  const updated = [...changed.values()].reduce((n, ids) => n + ids.length, 0);
  return NextResponse.json({ ok: true, products: products.length, updated, ga4: views !== null });
}
