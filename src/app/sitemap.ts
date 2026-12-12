import type { MetadataRoute } from "next";
import { getCategories } from "@/features/catalog/actions";
import { MAIN_IMAGE_FIRST } from "@/features/catalog/lib/main-image";
import { MIN_LISTED_PRODUCTS } from "@/features/catalog/lib/nav";
import { publicImageUrl } from "@/lib/image-loader";
import { prisma } from "@/lib/prisma";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";

const STATIC_ROUTES = [
  "",
  "/katalog",
  "/kategorie",
  "/marki",
  "/zestawy-prezentowe",
  "/o-nas",
  "/kontakt",
  "/faq",
  "/dostawa",
  "/zwroty",
  "/odstapienie",
  "/regulamin",
  "/polityka-prywatnosci",
  "/cookies",
];

// New products/categories show up without a redeploy. Daily: each sitemap file
// queries the DB directly, and hourly refreshes kept waking Neon for crawlers
export const revalidate = 86400;

// One file per page type so Search Console reports indexing per type;
// served at /sitemap/<id>.xml, listed by the index in sitemap_index.xml/route.ts
export const SITEMAP_IDS = [
  "static",
  "products",
  "categories",
  "brands",
  "gift-sets",
  "ingredients",
  "posts",
  "recipes",
] as const;
type SitemapId = (typeof SITEMAP_IDS)[number];

export async function generateSitemaps() {
  return SITEMAP_IDS.map((id) => ({ id }));
}

export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const id = (await props.id) as SitemapId;

  switch (id) {
    case "static":
      return STATIC_ROUTES.map((path) => ({ url: `${SITE_URL}${path}` }));

    case "products": {
      const products = await prisma.product.findMany({
        where: { status: "ACTIVE" },
        select: {
          slug: true,
          updatedAt: true,
          images: { select: { url: true }, orderBy: MAIN_IMAGE_FIRST },
        },
      });
      return products.map((p) => ({
        url: `${SITE_URL}/produkt/${p.slug}`,
        lastModified: p.updatedAt,
        images: p.images.map((i) => publicImageUrl(i.url)),
      }));
    }

    case "categories": {
      const [categories, rows] = await Promise.all([
        getCategories(),
        prisma.category.findMany({ select: { id: true, updatedAt: true } }),
      ]);
      const updatedAt = new Map(rows.map((r) => [r.id, r.updatedAt]));
      // Near-empty categories are noindex (see kategoria/[slug]) — keep them out
      return categories
        .filter((c) => c.productCount >= MIN_LISTED_PRODUCTS)
        .map((c) => ({
          url: `${SITE_URL}/kategoria/${c.slug}`,
          lastModified: updatedAt.get(c.id),
        }));
    }

    case "brands": {
      const brands = await prisma.brand.findMany({
        where: { products: { some: { status: "ACTIVE" } } },
        select: { slug: true, updatedAt: true },
      });
      return brands.map((b) => ({
        url: `${SITE_URL}/marki/${b.slug}`,
        lastModified: b.updatedAt,
      }));
    }

    case "gift-sets": {
      const giftSets = await prisma.giftSet.findMany({
        where: { status: "ACTIVE" },
        select: { slug: true, updatedAt: true },
      });
      return giftSets.map((g) => ({
        url: `${SITE_URL}/zestawy-prezentowe/${g.slug}`,
        lastModified: g.updatedAt,
      }));
    }

    case "ingredients": {
      const ingredients = await prisma.ingredient.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true },
      });
      return [
        { url: `${SITE_URL}/skladniki` },
        ...ingredients.map((i) => ({
          url: `${SITE_URL}/skladniki/${i.slug}`,
          lastModified: i.updatedAt,
        })),
      ];
    }

    case "posts": {
      const posts = await prisma.post.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true, coverImage: true },
      });
      return [
        { url: `${SITE_URL}/poradnik` },
        ...posts.map((p) => ({
          url: `${SITE_URL}/poradnik/${p.slug}`,
          lastModified: p.updatedAt,
          ...(p.coverImage && { images: [publicImageUrl(p.coverImage)] }),
        })),
      ];
    }

    case "recipes": {
      const recipes = await prisma.recipe.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true, images: true },
      });
      // An empty listing stays out of the sitemap until the first recipe is live
      if (recipes.length === 0) return [];
      return [
        { url: `${SITE_URL}/przepisy` },
        ...recipes.map((r) => ({
          url: `${SITE_URL}/przepisy/${r.slug}`,
          lastModified: r.updatedAt,
          ...(r.images[0] && { images: [publicImageUrl(r.images[0])] }),
        })),
      ];
    }

    default:
      return [];
  }
}
