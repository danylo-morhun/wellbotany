/**
 * Renders every transactional e-mail to HTML files for review — nothing is sent.
 *
 *   pnpm tsx --env-file=.env --env-file=.env.local scripts/email-preview.ts [outDir]
 *
 * Runs on the local dev DB only: it adds a preview order (and a withdrawal) and
 * deletes them at the end. Open <outDir>/index.html.
 */
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const outDir = resolve(process.argv[2] ?? "tmp/email-preview");
process.env.EMAIL_PREVIEW_DIR = outDir;
// Payment links are signed; a throwaway secret is enough for a preview
process.env.AUTH_SECRET ??= "email-preview";
// Sample bank details so the preview shows real-looking data, not the [UZUPEŁNIJ] placeholder
process.env.SHOP_BANK_RECIPIENT ??= "Przykładowy Odbiorca sp. z o.o.";
process.env.SHOP_BANK_ACCOUNT ??= "00 0000 0000 0000 0000 0000 0000";

const url = process.env.DATABASE_URL ?? "";
if (!/localhost|127\.0\.0\.1|\/tmp/.test(url) && !url.includes("wellbotany_dev")) {
  throw new Error("email-preview runs only against the local dev database");
}

async function main() {
  const { prisma } = await import("@/lib/prisma");
  const orders = await import("@/lib/email/order-emails");
  const payments = await import("@/lib/email/payment-reminder-emails");
  const newsletter = await import("@/lib/email/newsletter-emails");
  const stock = await import("@/lib/email/stock-alert-emails");
  const withdrawal = await import("@/lib/email/withdrawal-emails");
  const auth = await import("@/features/auth/lib/email-code");

  const PREVIEW_NUMBER = "TZ-2026-99999";

  async function as<T>(name: string, run: () => Promise<T>): Promise<T> {
    process.env.EMAIL_PREVIEW_NAME = name;
    return run();
  }

  const source = await prisma.order.findFirstOrThrow({
    where: { items: { some: {} } },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  await prisma.order.deleteMany({ where: { orderNumber: PREVIEW_NUMBER } });

  const { id: _id, items, createdAt: _c, updatedAt: _u, couponId: _cp, ...rest } = source;
  const order = await prisma.order.create({
    data: {
      ...rest,
      orderNumber: PREVIEW_NUMBER,
      customerName: "Anna Kowalska",
      customerEmail: "anna@example.com",
      customerPhone: "600 100 200",
      paymentMethod: "BANK_TRANSFER",
      paymentStatus: "PENDING",
      couponCode: "WITAJ-ABC123",
      discountPln: 1299,
      trackingNumber: "620000012345678",
      trackingUrl: "https://inpost.pl/sledzenie-przesylek?number=620000012345678",
      reviewToken: "preview-token",
      wantsFaktura: true,
      billCompany: "Przykładowa Firma sp. z o.o.",
      billNip: "6180000000",
      billStreet: "ul. Kwiatowa 1",
      billPostalCode: "62-800",
      billCity: "Kalisz",
      items: {
        create: items.slice(0, 3).map(({ id: _i, orderId: _o, ...item }) => item),
      },
    },
  });

  try {
    await as("01-potwierdzenie-przelew", () => orders.sendOrderConfirmationEmail(PREVIEW_NUMBER));
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentMethod: "CASH_ON_DELIVERY",
        pickupLocation: "KALISZ_POLNA",
        shippingMethod: "PICKUP",
      },
    });
    await as("02-potwierdzenie-odbior", () => orders.sendOrderConfirmationEmail(PREVIEW_NUMBER));
    await as("03-gotowe-do-odbioru", () => orders.sendPickupReadyEmail(order.id));
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentMethod: "BLIK",
        paymentStatus: "CAPTURED",
        pickupLocation: null,
        shippingMethod: "INPOST_KURIER",
      },
    });
    await as("04-wyslane", () => orders.sendTrackingEmail(order.id));
    await as("05-opinia", () => orders.sendReviewRequestEmail(order.id));
    await as("06-sklep-nowe-zamowienie", () => orders.sendShopOrderNotification(PREVIEW_NUMBER));
    await as("07-sklep-problem-z-przesylka", () =>
      orders.sendShipmentAlertEmail(order.id, "Przesyłka nie została nadana"),
    );
    await as("08-anulowane-zwrot", () => payments.sendOrderCancelledEmail(order.id));

    const reminder = {
      orderNumber: PREVIEW_NUMBER,
      customerEmail: "anna@example.com",
      customerName: "Anna Kowalska",
      totalPln: 12_990,
      paymentMethod: "BANK_TRANSFER",
    };
    await as("09-przypomnienie-przelew", () =>
      payments.sendPaymentReminderEmail(reminder, new Date()),
    );
    await as("10-przypomnienie-online", () =>
      payments.sendPaymentReminderEmail({ ...reminder, paymentMethod: "BLIK" }, new Date()),
    );
    await as("11-sklep-nieoplacone", () =>
      payments.sendPaymentReminderSummary(
        [{ orderNumber: PREVIEW_NUMBER, totalPln: 12_990, due: "2026-12-23" }],
        [{ orderNumber: "TZ-2026-99998", totalPln: 5_490 }],
      ),
    );

    const validUntil = new Date(Date.now() + 28 * 86_400_000);
    await as("12-newsletter-kod", () =>
      newsletter.sendWelcomeCouponEmail({
        email: "anna@example.com",
        code: "WITAJ-ABC123",
        percent: 10,
        validUntil,
      }),
    );
    await as("13-newsletter-juz-zapisany", () =>
      newsletter.sendAlreadySubscribedEmail({ email: "anna@example.com" }),
    );

    const alert = {
      id: "preview",
      email: "anna@example.com",
      product: "Magnez + B6 Dr. Jacob's 120 kaps.",
    };
    await as("14-powiadomienie-potwierdz", () => stock.sendStockAlertConfirmEmail(alert));
    await as("15-powiadomienie-dostepny", () =>
      stock.sendBackInStockEmail({ ...alert, slug: "magnez-b6" }),
    );

    const w = await prisma.withdrawal.create({
      data: { orderId: order.id, name: "Anna Kowalska", email: "anna@example.com", items: "" },
    });
    await as("16-odstapienie", () => withdrawal.sendWithdrawalEmails(w.id));

    const admin = await prisma.customer.findFirst({
      where: { isAdmin: true },
      select: {
        id: true,
        email: true,
        emailCodeHash: true,
        emailCodeSentAt: true,
        emailCodeExpiresAt: true,
        emailCodeAttempts: true,
      },
    });
    if (admin) {
      const { id, email, ...saved } = admin;
      await prisma.customer.update({ where: { id }, data: { emailCodeSentAt: null } });
      await as("17-kod-logowania", () => auth.sendEmailCode({ id, email }));
      await prisma.customer.update({ where: { id }, data: saved });
    }
  } finally {
    await prisma.order.delete({ where: { id: order.id } });
    await prisma.$disconnect();
  }

  const { readdirSync, readFileSync } = await import("node:fs");
  // The logo is served by the live site; point previews at the local copy
  const logo = `file://${resolve("public/branding/logo-email.png")}`;
  for (const f of readdirSync(outDir).filter((n) => n.endsWith(".html"))) {
    const html = readFileSync(join(outDir, f), "utf8");
    writeFileSync(
      join(outDir, f),
      html.replace(/https?:\/\/[^"]+\/branding\/logo-email\.png/g, logo),
    );
  }
  const files = readdirSync(outDir)
    .filter((f) => f.endsWith(".html") && f !== "index.html")
    .sort();
  const links = files
    .map((f) => {
      const meta = JSON.parse(readFileSync(join(outDir, f.replace(/\.html$/, ".json")), "utf8"));
      return `<li><a href="${f}" target="view">${f.replace(/\.html$/, "")}</a><br><small>${meta.subject}</small></li>`;
    })
    .join("");
  writeFileSync(
    join(outDir, "index.html"),
    `<!DOCTYPE html><meta charset="utf-8"><title>E-maile Well Botany</title>
  <body style="margin:0;display:flex;height:100vh;font-family:system-ui">
  <ul style="width:300px;overflow:auto;margin:0;padding:16px 16px 16px 32px;line-height:1.4;border-right:1px solid #ddd">${links}</ul>
  <iframe name="view" src="${files[0]}" style="flex:1;border:0"></iframe></body>`,
  );
  console.log(`${files.length} e-mails → ${join(outDir, "index.html")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
