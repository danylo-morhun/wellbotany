"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { rankBySearchRelevance } from "@/features/catalog/lib/search-relevance";
import { ActionError } from "@/lib/action-error";
import { pingIndexNow } from "@/lib/indexnow";
import { pushOffersToMerchant, syncProductsToMerchant } from "@/lib/merchant";
import { prisma } from "@/lib/prisma";
import { adminActionClient } from "@/lib/safe-action";
import { categoryLinkIds } from "./lib/category-links";
import { buildProductWhere } from "./lib/where";
import {
  brandSchema,
  bulkAssignBrandSchema,
  bulkAssignCategorySchema,
  bulkDeleteProductsSchema,
  bulkSetGiftEligibleSchema,
  bulkSetUnavailableSchema,
  bulkUpdateProductStatusSchema,
  bulkUpdateStockSchema,
  categorySchema,
  deleteByIdSchema,
  deleteImageSchema,
  moveImageSchema,
  type ProductSelectionInput,
  productImageSchema,
  productSchema,
  quickUpdateVariantSchema,
  setImageAltSchema,
  setImageVariantSchema,
  setMainImageSchema,
  tagSchema,
  variantSchema,
} from "./schema";

/** Resolves a selection ("ids" or "all matching filters") to a concrete list of product ids. */
async function resolveProductIds(selection: ProductSelectionInput): Promise<string[]> {
  if (selection.mode === "ids") return selection.ids ?? [];
  const filters = selection.filters ?? {};
  const where = buildProductWhere(filters);
  const excluded = new Set(selection.excludedIds ?? []);

  if (filters.search) {
    const candidates = await prisma.product.findMany({
      where,
      select: {
        id: true,
        namePl: true,
        slug: true,
        brand: { select: { name: true } },
        category: { select: { namePl: true } },
      },
    });
    const ranked = rankBySearchRelevance(candidates, filters.search);
    return ranked.map((p) => p.id).filter((id) => !excluded.has(id));
  }

  const matching = await prisma.product.findMany({ where, select: { id: true } });
  return matching.map((p) => p.id).filter((id) => !excluded.has(id));
}

// ─── Categories ───────────────────────────────────────────────────────────────

export const saveCategory = adminActionClient
  .schema(categorySchema)
  .action(async ({ parsedInput: input }) => {
    const {
      id,
      image,
      icon,
      nameEn,
      nameUk,
      headingPl,
      descriptionPl,
      metaTitlePl,
      metaDescPl,
      contentPl,
      faqPl,
      parentId,
      ...data
    } = input;
    const payload = {
      ...data,
      headingPl: headingPl || null,
      metaTitlePl: metaTitlePl || null,
      metaDescPl: metaDescPl || null,
      contentPl: contentPl || null,
      faqPl: faqPl?.length ? faqPl : Prisma.DbNull,
      image: image || null,
      icon: icon || null,
      nameEn: nameEn || null,
      nameUk: nameUk || null,
      descriptionPl: descriptionPl || null,
      parentId: parentId || null,
    };
    let savedId: string;
    if (id) {
      await prisma.category.update({ where: { id }, data: payload });
      savedId = id;
    } else {
      const created = await prisma.category.create({ data: payload });
      savedId = created.id;
    }
    revalidatePath("/admin/kategorie");
    revalidatePath("/katalog", "layout");
    revalidatePath("/kategoria/[slug]", "page");
    updateTag("categories");
    updateTag("products");
    after(() => pingIndexNow([`/kategoria/${payload.slug}`]).catch(console.error));
    return { success: true, id: savedId };
  });

export const deleteCategory = adminActionClient
  .schema(deleteByIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    await prisma.category.delete({ where: { id } });
    revalidatePath("/admin/kategorie");
    revalidatePath("/katalog", "layout");
    revalidatePath("/kategoria/[slug]", "page");
    updateTag("categories");
    updateTag("products");
    return { success: true };
  });

// ─── Brands ───────────────────────────────────────────────────────────────────

export const saveBrand = adminActionClient
  .schema(brandSchema)
  .action(async ({ parsedInput: input }) => {
    const {
      id,
      logo,
      website,
      description,
      countryCode,
      parentBrandId,
      manufacturerName,
      manufacturerAddress,
      manufacturerContact,
      euResponsiblePerson,
      ...data
    } = input;
    const payload = {
      ...data,
      logo: logo || null,
      website: website || null,
      description: description || null,
      countryCode: countryCode || null,
      parentBrandId: parentBrandId || null,
      manufacturerName: manufacturerName || null,
      manufacturerAddress: manufacturerAddress || null,
      manufacturerContact: manufacturerContact || null,
      euResponsiblePerson: euResponsiblePerson || null,
    };
    let savedId: string;
    if (id) {
      await prisma.brand.update({ where: { id }, data: payload });
      savedId = id;
    } else {
      const created = await prisma.brand.create({ data: payload });
      savedId = created.id;
    }
    revalidatePath("/admin/marki");
    revalidatePath("/marki", "layout");
    revalidatePath("/marki/[slug]", "page");
    updateTag("brands");
    updateTag("products");
    return { success: true, id: savedId };
  });

export const deleteBrand = adminActionClient
  .schema(deleteByIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    await prisma.brand.delete({ where: { id } });
    revalidatePath("/admin/marki");
    revalidatePath("/marki", "layout");
    revalidatePath("/marki/[slug]", "page");
    updateTag("brands");
    updateTag("products");
    return { success: true };
  });

// ─── Tags ─────────────────────────────────────────────────────────────────────

export const saveTag = adminActionClient
  .schema(tagSchema)
  .action(async ({ parsedInput: input }) => {
    const { id, iconUrl, nameEn, ...data } = input;
    const payload = {
      ...data,
      iconUrl: iconUrl || null,
      nameEn: nameEn || null,
    };
    if (id) {
      await prisma.tag.update({ where: { id }, data: payload });
    } else {
      await prisma.tag.create({ data: payload });
    }
    revalidatePath("/admin/tagi");
    updateTag("tags");
    updateTag("products");
    return { success: true };
  });

export const deleteTag = adminActionClient
  .schema(deleteByIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    // ProductTag → Tag has no cascade, so unlink the products first
    await prisma.$transaction([
      prisma.productTag.deleteMany({ where: { tagId: id } }),
      prisma.tag.delete({ where: { id } }),
    ]);
    revalidatePath("/admin/tagi");
    updateTag("tags");
    updateTag("products");
    return { success: true };
  });

// ─── Products ─────────────────────────────────────────────────────────────────

export const saveProduct = adminActionClient
  .schema(productSchema)
  .action(async ({ parsedInput: input }) => {
    const {
      id,
      tagIds,
      extraCategoryIds,
      categoryId,
      brandId,
      countryOfOrigin,
      nameEn,
      nameUk,
      shortDescPl,
      shortDescEn,
      shortDescUk,
      descriptionPl,
      descriptionEn,
      descriptionUk,
      netWeight,
      servingSize,
      servingsPerContainer,
      storageInfo,
      usageInstructionsPl,
      contraindicationsPl,
      ageRestriction,
      responsibleEntity,
      metaTitlePl,
      metaTitleEn,
      metaDescPl,
      metaDescEn,
      ...data
    } = input;
    const payload = {
      ...data,
      categoryId: categoryId || null,
      brandId: brandId || null,
      countryOfOrigin: countryOfOrigin || null,
      nameEn: nameEn || null,
      nameUk: nameUk || null,
      shortDescPl: shortDescPl || null,
      shortDescEn: shortDescEn || null,
      shortDescUk: shortDescUk || null,
      descriptionPl: descriptionPl || null,
      descriptionEn: descriptionEn || null,
      descriptionUk: descriptionUk || null,
      netWeight: netWeight || null,
      servingSize: servingSize || null,
      servingsPerContainer: servingsPerContainer ?? null,
      storageInfo: storageInfo || null,
      usageInstructionsPl: usageInstructionsPl || null,
      contraindicationsPl: contraindicationsPl || null,
      ageRestriction: ageRestriction ?? null,
      responsibleEntity: responsibleEntity || null,
      metaTitlePl: metaTitlePl || null,
      metaTitleEn: metaTitleEn || null,
      metaDescPl: metaDescPl || null,
      metaDescEn: metaDescEn || null,
    };

    let savedId: string | undefined;
    await prisma.$transaction(async (tx) => {
      let resolvedId = id;
      if (resolvedId) {
        await tx.product.update({ where: { id: resolvedId }, data: payload });
      } else {
        const created = await tx.product.create({ data: payload });
        resolvedId = created.id;
      }
      savedId = resolvedId;
      // Sync tags
      await tx.productTag.deleteMany({ where: { productId: resolvedId } });
      if (tagIds.length > 0) {
        await tx.productTag.createMany({
          data: tagIds.map((tagId) => ({ productId: resolvedId as string, tagId })),
        });
      }
      // Sync category links (primary + extras)
      await tx.productCategory.deleteMany({ where: { productId: resolvedId } });
      const linkIds = categoryLinkIds(payload.categoryId, extraCategoryIds);
      if (linkIds.length > 0) {
        await tx.productCategory.createMany({
          data: linkIds.map((categoryId) => ({ productId: resolvedId as string, categoryId })),
        });
      }
    });

    revalidatePath("/admin/produkty");
    if (savedId) revalidatePath(`/admin/produkty/${savedId}`);
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    if (savedId) after(() => syncProductsToMerchant([savedId as string]).catch(console.error));
    if (payload.status === "ACTIVE") {
      after(() => pingIndexNow([`/produkt/${payload.slug}`]).catch(console.error));
    }
    return { success: true, id: savedId };
  });

export const deleteProduct = adminActionClient
  .schema(deleteByIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    const hasOrders = await prisma.orderItem.findFirst({
      where: { variant: { productId: id } },
    });
    if (hasOrders) {
      throw new ActionError("Nie można usunąć produktu z przypisanymi zamówieniami");
    }
    const variants = await prisma.productVariant.findMany({
      where: { productId: id },
      select: { id: true, pricePln: true },
    });
    await prisma.product.delete({ where: { id } });
    // Stays in Merchant Center until the next feed fetch — not buyable meanwhile
    after(() =>
      pushOffersToMerchant(
        variants.map((v) => ({ variantId: v.id, pricePln: v.pricePln, inStock: false })),
      ).catch(console.error),
    );
    revalidatePath("/admin/produkty");
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true };
  });

// ─── Variants ─────────────────────────────────────────────────────────────────

export const saveVariant = adminActionClient
  .schema(variantSchema)
  .action(async ({ parsedInput: input }) => {
    const {
      id,
      ean,
      optionLabel,
      optionValue,
      comparePricePln,
      costPricePln,
      weightGrams,
      ...data
    } = input;
    const payload = {
      ...data,
      ean: ean || null,
      optionLabel: optionLabel || null,
      optionValue: optionValue || null,
      comparePricePln: comparePricePln ?? null,
      costPricePln: costPricePln ?? null,
      weightGrams: weightGrams ?? null,
    };
    if (id) {
      await prisma.productVariant.update({ where: { id }, data: payload });
    } else {
      // A product's first variant becomes its default — listings and the price filter read it
      const hasDefault = await prisma.productVariant.count({
        where: { productId: input.productId, isDefault: true },
      });
      await prisma.productVariant.create({
        data: { ...payload, isDefault: payload.isDefault || hasDefault === 0 },
      });
    }
    revalidatePath("/admin/produkty");
    revalidatePath(`/admin/produkty/${input.productId}`);
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    after(() => syncProductsToMerchant([input.productId]).catch(console.error));
    return { success: true };
  });

export const deleteVariant = adminActionClient
  .schema(deleteByIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    const hasOrders = await prisma.orderItem.findFirst({ where: { variantId: id } });
    if (hasOrders) {
      throw new ActionError("Nie można usunąć wariantu z przypisanymi zamówieniami");
    }
    const deleted = await prisma.productVariant.delete({
      where: { id },
      select: { pricePln: true, isDefault: true, productId: true },
    });
    if (deleted.isDefault) {
      // Keep one default: promote the cheapest remaining variant
      const next = await prisma.productVariant.findFirst({
        where: { productId: deleted.productId },
        orderBy: [{ isActive: "desc" }, { pricePln: "asc" }],
        select: { id: true },
      });
      if (next) {
        await prisma.productVariant.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    }
    after(() =>
      pushOffersToMerchant([{ variantId: id, pricePln: deleted.pricePln, inStock: false }]).catch(
        console.error,
      ),
    );
    revalidatePath("/admin/produkty");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true };
  });

/** Inline price/stock edit from the admin products list, without opening the full form. */
export const quickUpdateVariant = adminActionClient
  .schema(quickUpdateVariantSchema)
  .action(async ({ parsedInput: { variantId, pricePln, stock } }) => {
    const variant = await prisma.productVariant.update({
      where: { id: variantId },
      data: { pricePln, stock },
      select: { productId: true },
    });
    revalidatePath("/admin/produkty");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    after(() => syncProductsToMerchant([variant.productId]).catch(console.error));
    return { success: true };
  });

// ─── Bulk stock ───────────────────────────────────────────────────────────────

export const bulkUpdateStock = adminActionClient
  .schema(bulkUpdateStockSchema)
  .action(async ({ parsedInput: { updates } }) => {
    await prisma.$transaction(
      updates.map(({ variantId, stock }) =>
        prisma.productVariant.update({ where: { id: variantId }, data: { stock } }),
      ),
    );

    const variantIds = updates.map((u) => u.variantId);
    const productIds = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: { productId: true },
      distinct: ["productId"],
    });
    after(() => syncProductsToMerchant(productIds.map((v) => v.productId)).catch(console.error));

    revalidatePath("/admin/magazyn");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true };
  });

// ─── Product bulk operations ───────────────────────────────────────────────────

export const bulkUpdateProductStatus = adminActionClient
  .schema(bulkUpdateProductStatusSchema)
  .action(async ({ parsedInput: { status, ...selection } }) => {
    const ids = await resolveProductIds(selection);
    const { count } = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { status },
    });
    after(() => syncProductsToMerchant(ids).catch(console.error));
    revalidatePath("/admin/produkty");
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true, count };
  });

export const bulkAssignBrand = adminActionClient
  .schema(bulkAssignBrandSchema)
  .action(async ({ parsedInput: { brandId, ...selection } }) => {
    const ids = await resolveProductIds(selection);
    const { count } = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { brandId },
    });
    revalidatePath("/admin/produkty");
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true, count };
  });

export const bulkSetGiftEligible = adminActionClient
  .schema(bulkSetGiftEligibleSchema)
  .action(async ({ parsedInput: { isGiftEligible, ...selection } }) => {
    const ids = await resolveProductIds(selection);
    const { count } = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { isGiftEligible },
    });
    revalidatePath("/admin/produkty");
    revalidatePath("/zestawy-prezentowe", "layout");
    return { success: true, count };
  });

/** «Niedostępny» for every variant of the selected products — the shop stops selling them at once. */
export const bulkSetUnavailable = adminActionClient
  .schema(bulkSetUnavailableSchema)
  .action(async ({ parsedInput: { isUnavailable, ...selection } }) => {
    const ids = await resolveProductIds(selection);
    await prisma.productVariant.updateMany({
      where: { productId: { in: ids } },
      data: { isUnavailable },
    });
    after(() => syncProductsToMerchant(ids).catch(console.error));
    revalidatePath("/admin/produkty");
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true, count: ids.length };
  });

export const bulkAssignCategory = adminActionClient
  .schema(bulkAssignCategorySchema)
  .action(async ({ parsedInput: { categoryId, ...selection } }) => {
    const ids = await resolveProductIds(selection);
    // Moves the primary category: the old primary's link goes, the new one's
    // is added; extra (need/audience) links stay.
    const products = await prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, categoryId: true },
    });
    const { count } = await prisma.$transaction(async (tx) => {
      await tx.productCategory.deleteMany({
        where: {
          OR: products.flatMap((p) =>
            p.categoryId ? [{ productId: p.id, categoryId: p.categoryId }] : [],
          ),
        },
      });
      if (categoryId) {
        await tx.productCategory.createMany({
          data: ids.map((productId) => ({ productId, categoryId })),
          skipDuplicates: true,
        });
      }
      return tx.product.updateMany({ where: { id: { in: ids } }, data: { categoryId } });
    });
    revalidatePath("/admin/produkty");
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true, count };
  });

export const bulkDeleteProducts = adminActionClient
  .schema(bulkDeleteProductsSchema)
  .action(async ({ parsedInput: { skipConflicts, ...selection } }) => {
    const ids = await resolveProductIds(selection);

    const withOrders = await prisma.orderItem.findMany({
      where: { variant: { productId: { in: ids } } },
      select: { variant: { select: { productId: true } } },
      distinct: ["variantId"],
    });
    const conflictIds = new Set(
      withOrders.flatMap((o) => (o.variant ? [o.variant.productId] : [])),
    );
    const deletableIds = ids.filter((id) => !conflictIds.has(id));

    if (conflictIds.size > 0 && !skipConflicts) {
      return {
        success: true,
        requiresConfirmation: true,
        conflictCount: conflictIds.size,
        deletableCount: deletableIds.length,
      };
    }

    await prisma.product.deleteMany({ where: { id: { in: deletableIds } } });
    revalidatePath("/admin/produkty");
    revalidatePath("/katalog", "layout");
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return {
      success: true,
      requiresConfirmation: false,
      deletedCount: deletableIds.length,
      skippedCount: conflictIds.size,
    };
  });

// ─── Product images ───────────────────────────────────────────────────────────

export const addProductImage = adminActionClient
  .schema(productImageSchema)
  .action(async ({ parsedInput: input }) => {
    const { altPl, ...data } = input;
    // The server decides isMain: the client's image list can be stale (e.g.
    // right after deleting the old main), which used to leave no main image.
    const [hasMain, last] = await Promise.all([
      prisma.productImage.count({ where: { productId: input.productId, isMain: true } }),
      prisma.productImage.findFirst({
        where: { productId: input.productId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      }),
    ]);
    await prisma.productImage.create({
      data: {
        ...data,
        altPl: altPl || null,
        isMain: hasMain === 0,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
    revalidatePath("/admin/produkty");
    revalidatePath(`/admin/produkty/${input.productId}`);
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true };
  });

export const deleteProductImage = adminActionClient
  .schema(deleteImageSchema)
  .action(async ({ parsedInput: { imageId, productId } }) => {
    const deleted = await prisma.productImage.delete({ where: { id: imageId } });
    if (deleted.isMain) {
      const next = await prisma.productImage.findFirst({
        where: { productId },
        orderBy: { sortOrder: "asc" },
        select: { id: true },
      });
      if (next)
        await prisma.productImage.update({ where: { id: next.id }, data: { isMain: true } });
    }
    revalidatePath("/admin/produkty");
    revalidatePath(`/admin/produkty/${productId}`);
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true };
  });

function revalidateProductImages(productId: string) {
  revalidatePath("/admin/produkty");
  revalidatePath(`/admin/produkty/${productId}`);
  revalidatePath("/produkt/[slug]", "page");
  revalidatePath("/zestawy-prezentowe", "layout");
  updateTag("products");
}

export const setMainImage = adminActionClient
  .schema(setMainImageSchema)
  .action(async ({ parsedInput: { imageId, productId } }) => {
    await prisma.$transaction([
      prisma.productImage.updateMany({ where: { productId }, data: { isMain: false } }),
      prisma.productImage.update({ where: { id: imageId, productId }, data: { isMain: true } }),
    ]);
    revalidateProductImages(productId);
    return { success: true };
  });

/** Swaps an image with its neighbour; renumbers first so legacy duplicate sortOrders still move */
export const moveImage = adminActionClient
  .schema(moveImageSchema)
  .action(async ({ parsedInput: { imageId, productId, direction } }) => {
    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const from = images.findIndex((i) => i.id === imageId);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= images.length) return { success: true };
    [images[from], images[to]] = [images[to], images[from]];
    await prisma.$transaction(
      images.map((img, sortOrder) =>
        prisma.productImage.update({ where: { id: img.id }, data: { sortOrder } }),
      ),
    );
    revalidateProductImages(productId);
    return { success: true };
  });

export const setImageAlt = adminActionClient
  .schema(setImageAltSchema)
  .action(async ({ parsedInput: { imageId, productId, altPl } }) => {
    await prisma.productImage.update({
      where: { id: imageId, productId },
      data: { altPl: altPl || null },
    });
    revalidateProductImages(productId);
    return { success: true };
  });

export const setImageVariant = adminActionClient
  .schema(setImageVariantSchema)
  .action(async ({ parsedInput: { imageId, productId, variantId } }) => {
    // Scoped by productId so an image can't be tied to another product's variant
    await prisma.productImage.update({
      where: { id: imageId, productId },
      data: { variantId },
    });
    revalidatePath(`/admin/produkty/${productId}`);
    revalidatePath("/produkt/[slug]", "page");
    revalidatePath("/zestawy-prezentowe", "layout");
    updateTag("products");
    return { success: true };
  });
