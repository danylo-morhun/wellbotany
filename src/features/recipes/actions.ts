"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { pingIndexNow } from "@/lib/indexnow";
import { prisma } from "@/lib/prisma";
import { adminActionClient } from "@/lib/safe-action";
import { RECIPES_TAG } from "./lib/queries";
import { deleteRecipeSchema, saveRecipeSchema } from "./schema";

export const saveRecipe = adminActionClient
  .schema(saveRecipeSchema)
  .action(async ({ parsedInput: { id, ingredients, ...input } }) => {
    const existing = id
      ? await prisma.recipe.findUnique({ where: { id }, select: { publishedAt: true, slug: true } })
      : null;
    const data = {
      ...input,
      metaTitlePl: input.metaTitlePl || null,
      metaDescPl: input.metaDescPl || null,
      prepMinutes: input.prepMinutes ?? null,
      cookMinutes: input.cookMinutes ?? null,
      servings: input.servings ?? null,
      yieldPl: input.yieldPl || null,
      faqPl: input.faqPl.length ? input.faqPl : Prisma.DbNull,
      // First publication date sticks; "updated" comes from updatedAt
      publishedAt: input.isPublished ? (existing?.publishedAt ?? new Date()) : null,
    };
    const rows = ingredients.map((ing, position) => ({
      position,
      amountPl: ing.amountPl || null,
      namePl: ing.namePl,
      productId: ing.productId || null,
    }));

    const recipe = await prisma.$transaction(async (tx) => {
      if (!id) return tx.recipe.create({ data: { ...data, ingredients: { create: rows } } });
      await tx.recipeIngredient.deleteMany({ where: { recipeId: id } });
      return tx.recipe.update({ where: { id }, data: { ...data, ingredients: { create: rows } } });
    });

    updateTag(RECIPES_TAG);
    revalidatePath("/przepisy");
    revalidatePath(`/przepisy/${recipe.slug}`);
    if (existing && existing.slug !== recipe.slug) revalidatePath(`/przepisy/${existing.slug}`);
    revalidatePath("/admin/przepisy");
    if (recipe.isPublished)
      after(() => pingIndexNow([`/przepisy/${recipe.slug}`]).catch(console.error));
    return { id: recipe.id };
  });

export const deleteRecipe = adminActionClient
  .schema(deleteRecipeSchema)
  .action(async ({ parsedInput: { id } }) => {
    const recipe = await prisma.recipe.delete({ where: { id }, select: { slug: true } });
    updateTag(RECIPES_TAG);
    revalidatePath("/przepisy");
    revalidatePath(`/przepisy/${recipe.slug}`);
    revalidatePath("/admin/przepisy");
    return { success: true };
  });
