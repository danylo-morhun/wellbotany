import { revalidateTag } from "next/cache";
import { after, type NextRequest, NextResponse } from "next/server";
import { CRC, verifyTransaction } from "@/features/przelewy24/lib/client";
import { orderNumberFromSession } from "@/features/przelewy24/lib/session";
import { p24Sign } from "@/features/przelewy24/lib/sign";
import { noteOrdersChanged } from "@/features/stock-sync/lib/levels-cache";
import { SUBIEKT_ORDERS_TAG } from "@/features/stock-sync/lib/orders-tag";
import { sendShopOrderNotification } from "@/lib/email/order-emails";
import { prisma } from "@/lib/prisma";
import { safeCompare } from "@/lib/timing-safe-equal";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const {
    merchantId,
    posId,
    sessionId,
    amount,
    originAmount,
    currency,
    orderId,
    methodId,
    statement,
    sign,
  } = body as Record<string, unknown>;

  // Verify P24 signature
  const expected = p24Sign({
    merchantId,
    posId,
    sessionId,
    amount,
    originAmount,
    currency,
    orderId,
    methodId,
    statement,
    crc: CRC,
  });

  if (typeof sign !== "string" || !safeCompare(sign, expected)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  if (typeof sessionId !== "string" || typeof orderId !== "number" || typeof amount !== "number") {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber: orderNumberFromSession(sessionId) },
    select: { id: true, orderNumber: true, totalPln: true, paymentStatus: true },
  });

  if (!order) {
    return NextResponse.json({ error: "order not found" }, { status: 404 });
  }

  // Idempotent — already confirmed. A second paid attempt is left unverified,
  // so P24 returns that money to the payer.
  if (order.paymentStatus === "CAPTURED") {
    return NextResponse.json({ status: 200 });
  }

  if (order.totalPln !== amount) {
    return NextResponse.json({ error: "amount mismatch" }, { status: 400 });
  }

  await verifyTransaction({ sessionId, orderId, amount });

  await prisma.order.update({
    where: { id: order.id },
    data: {
      paymentStatus: "CAPTURED",
      paidAt: new Date(),
      paymentRef: String(orderId),
      status: "PAID",
    },
  });
  revalidateTag(SUBIEKT_ORDERS_TAG, { expire: 0 });
  await noteOrdersChanged();
  // Online orders reach the shop only now, already marked as paid
  after(() =>
    sendShopOrderNotification(order.orderNumber).catch((err) => {
      console.error(`[email] shop notification failed for ${order.orderNumber}:`, err);
    }),
  );

  return NextResponse.json({ status: 200 });
}
