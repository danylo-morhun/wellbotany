// Every 30 min in the day (wb-stock-alerts.timer): e-mails everyone waiting
// for a variant that is back in stock, whatever brought it back (Subiekt sync,
// admin edit, a cancelled order). One e-mail per alert, then the row is deleted.
import { NextResponse } from "next/server";
import { UNCONFIRMED_TTL_DAYS } from "@/features/stock-alerts/lib/constants";
import { variantLabel } from "@/features/stock-alerts/lib/label";
import { sendBackInStockEmail } from "@/lib/email/stock-alert-emails";
import { prisma } from "@/lib/prisma";
import { safeCompare } from "@/lib/timing-safe-equal";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;
// Keeps one run well inside the curl timeout; the next run sends the rest
const MAX_PER_RUN = 200;

export async function GET(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeCompare(header, `Bearer ${secret}`)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const expired = await prisma.stockAlert.deleteMany({
    where: {
      confirmedAt: null,
      createdAt: { lt: new Date(Date.now() - UNCONFIRMED_TTL_DAYS * DAY) },
    },
  });

  const due = await prisma.stockAlert.findMany({
    where: {
      confirmedAt: { not: null },
      variant: {
        stock: { gt: 0 },
        isUnavailable: false,
        isActive: true,
        product: { status: "ACTIVE" },
      },
    },
    select: {
      id: true,
      email: true,
      variant: {
        select: { optionValue: true, product: { select: { namePl: true, slug: true } } },
      },
    },
    orderBy: { confirmedAt: "asc" },
    take: MAX_PER_RUN,
  });

  let sent = 0;
  let failed = 0;
  for (const alert of due) {
    const { product, optionValue } = alert.variant;
    try {
      await sendBackInStockEmail({
        id: alert.id,
        email: alert.email,
        product: variantLabel(product.namePl, optionValue),
        slug: product.slug,
      });
      await prisma.stockAlert.delete({ where: { id: alert.id } });
      sent++;
    } catch (e) {
      // Left in place: the next run tries again
      console.error(`[stock-alerts] ${alert.id}:`, e);
      failed++;
    }
  }

  return NextResponse.json({ ok: failed === 0, sent, failed, expired: expired.count });
}
