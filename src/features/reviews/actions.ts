"use server";

import { revalidatePath, updateTag } from "next/cache";
import { ActionError } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import { assertNotRateLimited, getClientIp, reviewLimiter } from "@/lib/rate-limit";
import { actionClient, adminActionClient } from "@/lib/safe-action";
import { getReviewableOrder, REVIEWS_TAG } from "./lib/queries";
import { requestOrderReview } from "./lib/request";
import { moderateReviewSchema, requestReviewSchema, submitReviewsSchema } from "./schema";

/** Public: the review link token is the credential (sent only to the buyer's email). */
export const submitReviews = actionClient
  .schema(submitReviewsSchema)
  .action(async ({ parsedInput: input }) => {
    await assertNotRateLimited(reviewLimiter, await getClientIp());
    const order = await getReviewableOrder(input.token);
    if (!order) throw new ActionError("Link do opinii wygasł lub jest nieprawidłowy");

    const allowed = new Set(order.products.map((p) => p.id));
    const locked = new Set(
      order.reviews.filter((r) => r.status !== "PENDING").map((r) => r.productId),
    );
    const toSave = input.reviews.filter(
      (r) => allowed.has(r.productId) && !locked.has(r.productId),
    );
    // A store review can be changed only until it is moderated, like a product review
    const store =
      input.store && (!order.storeReview || order.storeReview.status === "PENDING")
        ? { ...input.store, content: input.store.content || null }
        : null;
    if (toSave.length === 0 && !store) throw new ActionError("Te zakupy zostały już ocenione");

    await prisma.$transaction([
      ...(store
        ? [
            prisma.storeReview.upsert({
              where: { orderId: order.id },
              create: { orderId: order.id, authorName: input.authorName, ...store },
              update: { authorName: input.authorName, ...store },
            }),
          ]
        : []),
      ...toSave.map((r) =>
        prisma.review.upsert({
          where: { orderId_productId: { orderId: order.id, productId: r.productId } },
          create: {
            orderId: order.id,
            productId: r.productId,
            authorName: input.authorName,
            rating: r.rating,
            content: r.content,
          },
          update: { authorName: input.authorName, rating: r.rating, content: r.content },
        }),
      ),
    ]);
    revalidatePath("/admin/opinie");
    return { saved: toSave.length + (store ? 1 : 0) };
  });

export const moderateReview = adminActionClient
  .schema(moderateReviewSchema)
  .action(async ({ parsedInput: { id, kind, status } }) => {
    if (kind === "store") {
      await prisma.storeReview.update({ where: { id }, data: { status } });
      updateTag(REVIEWS_TAG);
      revalidatePath("/");
      revalidatePath("/admin/opinie");
      return { success: true };
    }
    const review = await prisma.review.update({
      where: { id },
      data: { status },
      select: { product: { select: { slug: true } } },
    });
    updateTag(REVIEWS_TAG);
    revalidatePath(`/produkt/${review.product.slug}`);
    revalidatePath("/");
    revalidatePath("/admin/opinie");
    return { success: true };
  });

export const requestReviewForOrder = adminActionClient
  .schema(requestReviewSchema)
  .action(async ({ parsedInput: { orderId } }) => {
    const sent = await requestOrderReview(orderId, { force: true });
    if (!sent)
      throw new ActionError(
        "Prośbę o opinię można wysłać dla zamówień wysłanych lub dostarczonych",
      );
    revalidatePath(`/admin/zamowienia/${orderId}`);
    return { success: true };
  });
