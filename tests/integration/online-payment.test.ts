import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placeOrder } from "@/features/checkout/actions";
import { orderAccessUrl } from "@/features/checkout/lib/order-access";
import { sendOrderConfirmationEmail } from "@/lib/email/order-emails";
import { prisma } from "@/lib/prisma";
import { baseCheckoutInput, makeCart, makeVariant, RUN_ID } from "../helpers/seed";

const productIds: string[] = [];
const cartIds: string[] = [];
const email = `online-${RUN_ID}@example.com`;

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "test-secret");
  vi.stubEnv("P24_ENABLED", "true");
  vi.stubEnv("P24_SANDBOX_BYPASS", "");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ data: { token: "test-token" } })),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await prisma.order.deleteMany({ where: { customerEmail: email } });
  await prisma.cart.deleteMany({ where: { id: { in: cartIds } } });
  await prisma.product.deleteMany({ where: { id: { in: productIds } } });
});

async function placeBlikOrder() {
  const { product, variant } = await makeVariant(10);
  productIds.push(product.id);
  const cart = await makeCart(variant.id, 1);
  cartIds.push(cart.id);
  const error = await placeOrder({
    ...baseCheckoutInput,
    email,
    paymentMethod: "BLIK",
    cartId: cart.id,
  }).then(
    () => null,
    (e: { digest?: string }) => e,
  );
  const order = await prisma.order.findFirstOrThrow({
    where: { customerEmail: email },
    orderBy: { createdAt: "desc" },
  });
  return { error, order };
}

async function confirmationHtml(orderNumber: string): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), "wb-email-"));
  vi.stubEnv("EMAIL_PREVIEW_DIR", dir);
  await sendOrderConfirmationEmail(orderNumber);
  const file = readdirSync(dir).find((f) => f.endsWith(".html"));
  return readFileSync(join(dir, file ?? ""), "utf8");
}

describe("online payment", () => {
  it("the action itself redirects to P24, so the emptied cart can't win the race", async () => {
    const { error, order } = await placeBlikOrder();
    expect(error?.digest).toMatch(/^NEXT_REDIRECT;.*przelewy24\.pl\/trnRequest\/test-token/);
    expect(order.status).toBe("PAYMENT_PENDING");
  });

  it("the confirmation e-mail links to the payment only while the order is unpaid", async () => {
    const { order } = await placeBlikOrder();
    const link = orderAccessUrl(order.orderNumber);

    const unpaid = await confirmationHtml(order.orderNumber);
    expect(unpaid).toContain(link);
    expect(unpaid).toContain("Zapłać teraz");

    await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: "CAPTURED" } });
    expect(await confirmationHtml(order.orderNumber)).not.toContain("Zapłać teraz");

    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: "PENDING", paymentMethod: "BANK_TRANSFER" },
    });
    expect(await confirmationHtml(order.orderNumber)).not.toContain("Zapłać teraz");
  });
});
