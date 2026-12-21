"use server";

import { after } from "next/server";
import { sellableStock } from "@/features/products/lib/availability";
import { ActionError } from "@/lib/action-error";
import { auth } from "@/lib/auth";
import { sendStockAlertConfirmEmail } from "@/lib/email/stock-alert-emails";
import { prisma } from "@/lib/prisma";
import { assertNotRateLimited, getClientIp, stockAlertLimiter } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";
import { actionClient } from "@/lib/safe-action";
import { CONFIRM_EMAILS_PER_DAY } from "./lib/constants";
import { variantLabel } from "./lib/label";
import { isValidAlertToken } from "./lib/link";
import { linkSchema, subscribeSchema } from "./schema";

const BAD_LINK = "Link jest nieaktualny. Zapisz się ponownie na stronie produktu.";

export const subscribeToStockAlert = actionClient
  .schema(subscribeSchema)
  .action(async ({ parsedInput: { variantId, email } }) => {
    await assertNotRateLimited(stockAlertLimiter, await getClientIp());
    const normalized = email.toLowerCase();

    const variant = await prisma.productVariant.findFirst({
      where: { id: variantId, isActive: true, product: { status: "ACTIVE" } },
      select: {
        stock: true,
        isUnavailable: true,
        optionValue: true,
        product: { select: { namePl: true } },
      },
    });
    if (!variant) throw new ActionError("Nie znaleziono produktu.");
    if (sellableStock(variant) > 0)
      throw new ActionError("Produkt jest dostępny — możesz go zamówić.");

    // A signed-in customer's own address needs no confirmation e-mail
    const session = await auth();
    const own = session?.user?.email?.toLowerCase() === normalized;
    const alert = await prisma.stockAlert.upsert({
      where: { email_variantId: { email: normalized, variantId } },
      update: own ? { confirmedAt: new Date() } : {},
      create: { email: normalized, variantId, confirmedAt: own ? new Date() : null },
      select: { id: true, confirmedAt: true },
    });

    if (!alert.confirmedAt && (await claimConfirmSlot(normalized))) {
      const product = variantLabel(variant.product.namePl, variant.optionValue);
      after(() =>
        sendStockAlertConfirmEmail({ id: alert.id, email: normalized, product }).catch((err) => {
          console.error("[email] stock alert confirmation failed:", err);
        }),
      );
    }
    // Same answer for new and known addresses — never reveal who is waiting
    return { confirmed: own };
  });

export const confirmStockAlert = actionClient
  .schema(linkSchema)
  .action(async ({ parsedInput: { id, token } }) => {
    if (!isValidAlertToken(id, token)) throw new ActionError(BAD_LINK);
    const { count } = await prisma.stockAlert.updateMany({
      where: { id },
      data: { confirmedAt: new Date() },
    });
    if (count === 0) throw new ActionError(BAD_LINK);
    return { success: true };
  });

export const cancelStockAlert = actionClient
  .schema(linkSchema)
  .action(async ({ parsedInput: { id, token } }) => {
    if (!isValidAlertToken(id, token)) throw new ActionError(BAD_LINK);
    await prisma.stockAlert.deleteMany({ where: { id } });
    return { success: true };
  });

const DAY_MS = 24 * 60 * 60 * 1000;

/** Without Redis (dev, tests) it sends; if Redis errors it stays quiet. */
async function claimConfirmSlot(email: string): Promise<boolean> {
  if (!redis) return true;
  try {
    return (
      (await redis.incrWindow(`stock-alert:confirm:${email}`, DAY_MS)) <= CONFIRM_EMAILS_PER_DAY
    );
  } catch {
    return false;
  }
}
