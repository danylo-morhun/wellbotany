import { unstable_cache } from "next/cache";
import { PRODUCT_LIST_SELECT } from "@/features/catalog/actions";
import { prisma } from "@/lib/prisma";

export const RECIPES_TAG = "recipes";

// unstable_cache stores results as JSON — Dates come back as strings
const toDate = (value: Date | string) => new Date(value);

const LIST_SELECT = {
  slug: true,
  titlePl: true,
  excerptPl: true,
  images: true,
  tags: true,
  prepMinutes: true,
  cookMinutes: true,
  publishedAt: true,
} as const;

const cachedPublishedRecipes = unstable_cache(
  async () =>
    prisma.recipe.findMany({
      where: { isPublished: true },
      orderBy: { publishedAt: "desc" },
      select: LIST_SELECT,
    }),
  ["published-recipes"],
  { tags: [RECIPES_TAG] },
);

export async function getPublishedRecipes() {
  return (await cachedPublishedRecipes()).map((r) => ({
    ...r,
    publishedAt: r.publishedAt && toDate(r.publishedAt),
  }));
}

export type RecipeListItem = Awaited<ReturnType<typeof getPublishedRecipes>>[number];

const cachedPublishedRecipe = unstable_cache(
  async (slug: string) =>
    prisma.recipe.findFirst({
      where: { slug, isPublished: true },
      include: {
        ingredients: {
          orderBy: { position: "asc" },
          include: {
            product: { select: { slug: true, namePl: true, status: true } },
          },
        },
      },
    }),
  ["published-recipe"],
  { tags: [RECIPES_TAG, "products"] },
);

export async function getPublishedRecipe(slug: string) {
  const recipe = await cachedPublishedRecipe(slug);
  return (
    recipe && {
      ...recipe,
      publishedAt: recipe.publishedAt && toDate(recipe.publishedAt),
      createdAt: toDate(recipe.createdAt),
      updatedAt: toDate(recipe.updatedAt),
    }
  );
}

/** Published recipes that use this product — "Przepisy z tym produktem". */
export const getRecipesForProduct = unstable_cache(
  async (productId: string) =>
    prisma.recipe.findMany({
      where: { isPublished: true, ingredients: { some: { productId } } },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: LIST_SELECT,
    }),
  ["recipes-for-product"],
  { tags: [RECIPES_TAG] },
);

/** Shop cards for the products a recipe uses, in ingredient order. */
export const getRecipeProducts = unstable_cache(
  async (productIds: string[]) => {
    const items = await prisma.product.findMany({
      where: { id: { in: productIds }, status: "ACTIVE" },
      select: PRODUCT_LIST_SELECT,
    });
    return productIds.flatMap((id) => items.filter((p) => p.id === id));
  },
  ["recipe-products"],
  { tags: [RECIPES_TAG, "products"] },
);
