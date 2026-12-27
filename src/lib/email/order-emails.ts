import { orderAccessUrl } from "@/features/checkout/lib/order-access";
import { isOfflinePayment, PAYMENT_LABELS } from "@/features/checkout/lib/payment";
import { shippingLabel } from "@/features/checkout/lib/shipping";
import { isP24Enabled } from "@/features/przelewy24/lib/config";
import { formatPrice } from "@/lib/format";
import { emailThumbUrl } from "@/lib/image-loader";
import { PICKUP_HOLD_DAYS, pickupLocation } from "@/lib/pickup-locations";
import { prisma } from "@/lib/prisma";
import { BANK_TRANSFER_DETAILS } from "@/lib/shop-config";
import { EMAIL_FROM, resendClient, sendEmail, shopInbox } from "./client";
import { contractInfoAttachment } from "./contract-info";
import {
  button,
  details,
  EMAIL_COLORS,
  escapeHtml,
  layout,
  note,
  panel,
  priceRow,
  priceTable,
  progress,
  steps,
} from "./layout";

// „Rabat Black Week” / „Rabat (KOD10)” — which discount the customer got
function discountLabel(order: { couponCode: string | null; promotionName: string | null }): string {
  if (order.promotionName) return `Rabat ${escapeHtml(order.promotionName)}`;
  return order.couponCode ? `Rabat (${escapeHtml(order.couponCode)})` : "Rabat";
}

function pickupBlock(key: string | null): string {
  const location = pickupLocation(key);
  if (!location) return "";
  return `<h2>Odbiór osobisty</h2>
    ${panel(`<p style="margin:0"><strong>${location.name}</strong><br>${location.address}<br>${location.hours.join(", ")}</p>`)}
    <p>Napiszemy, gdy zamówienie będzie gotowe do odbioru. Będzie na Ciebie czekać ${PICKUP_HOLD_DAYS} dni.</p>`;
}

/** Product line with a small photo: name and option on the left, price on the right. */
function itemRow(
  item: { productName: string; variantOpt: string | null; quantity: number; totalPln: number },
  image: string | undefined,
): string {
  const thumb = image
    ? `<img src="${escapeHtml(emailThumbUrl(image))}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:12px;border:1px solid ${EMAIL_COLORS.border};object-fit:contain;background:#ffffff">`
    : `<div style="width:56px;height:56px;border-radius:12px;background:${EMAIL_COLORS.panel}"></div>`;
  const detail = [item.variantOpt ? escapeHtml(item.variantOpt) : null, `${item.quantity} szt.`]
    .filter(Boolean)
    .join(" · ");
  return `<tr>
    <td width="68" style="padding:8px 12px 8px 0;vertical-align:middle">${thumb}</td>
    <td style="padding:8px 12px 8px 0;vertical-align:middle">${escapeHtml(item.productName)}<br><span style="font-size:13px;color:${EMAIL_COLORS.muted}">${detail}</span></td>
    <td style="padding:8px 0;vertical-align:middle;text-align:right;white-space:nowrap">${formatPrice(item.totalPln)}</td>
  </tr>`;
}

export async function sendOrderConfirmationEmail(orderNumber: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: {
      orderNumber: true,
      customerEmail: true,
      customerName: true,
      shippingMethod: true,
      paymentMethod: true,
      paymentStatus: true,
      pickupLocation: true,
      subtotalPln: true,
      shippingPln: true,
      discountPln: true,
      couponCode: true,
      promotionName: true,
      totalPln: true,
      createdAt: true,
      items: {
        select: {
          productName: true,
          variantOpt: true,
          quantity: true,
          totalPln: true,
          variant: {
            select: {
              product: {
                select: {
                  images: {
                    select: { url: true },
                    orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }],
                    take: 1,
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!order) return;

  const paid = order.paymentStatus === "CAPTURED";
  const pickup = !!order.pickupLocation;
  const unpaidTransfer = order.paymentMethod === "BANK_TRANSFER" && !paid;
  const unpaidCash = order.paymentMethod === "CASH_ON_DELIVERY" && !paid;
  // Guests have no account: this link is their only way back to the payment
  const unpaidOnline =
    !paid && order.totalPln > 0 && !isOfflinePayment(order.paymentMethod) && isP24Enabled();

  const itemRows = order.items
    .map((item) => itemRow(item, item.variant?.product.images[0]?.url))
    .join("");

  const next = pickup
    ? [
        "Przygotujemy zamówienie do odbioru w sklepie.",
        `Napiszemy, gdy będzie gotowe — poczeka na Ciebie ${PICKUP_HOLD_DAYS} dni.`,
      ]
    : [
        unpaidTransfer
          ? "Opłać zamówienie przelewem — dane znajdziesz poniżej."
          : unpaidCash
            ? "Zapłacisz przy odbiorze paczki."
            : paid
              ? "Płatność otrzymaliśmy — dziękujemy."
              : "Czekamy na potwierdzenie płatności.",
        "Spakujemy zamówienie w ciągu 2 dni roboczych od zaksięgowania płatności.",
        "Gdy paczka wyruszy, wyślemy Ci numer przesyłki do śledzenia.",
      ];

  const contractInfo = await contractInfoAttachment(order.orderNumber, order.createdAt);
  const body = `
    <p>Dziękujemy za zamówienie, ${escapeHtml(order.customerName)}! Numer zamówienia: <strong style="white-space:nowrap">${order.orderNumber}</strong>.</p>
    ${progress(
      paid ? "Opłacone" : "Przyjęte",
      pickup ? ["Przyjęte", "Opłacone", "Gotowe do odbioru", "Odebrane"] : undefined,
    )}
    <h2>Co dalej?</h2>
    ${steps(next)}
    ${
      unpaidOnline
        ? `<p>Płatność się nie udała lub została przerwana? Dokończ ją tutaj, bez logowania. Jeśli zamówienie jest już opłacone, nie musisz nic robić.</p>
    ${button(orderAccessUrl(order.orderNumber), "Zapłać teraz")}`
        : ""
    }
    <h2>Twoje zamówienie</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0">${itemRows}</table>
    ${priceTable(`
      ${priceRow(`Dostawa (${shippingLabel(order.shippingMethod)})`, formatPrice(order.shippingPln), { topBorder: true })}
      ${order.discountPln > 0 ? priceRow(discountLabel(order), `-${formatPrice(order.discountPln)}`) : ""}
      ${priceRow("Łącznie", formatPrice(order.totalPln), { strong: true, topBorder: true })}
    `)}
    ${pickupBlock(order.pickupLocation)}
    ${
      order.paymentMethod === "BANK_TRANSFER" && order.paymentStatus !== "CAPTURED"
        ? `<h2>Dane do przelewu</h2>
    ${details([
      ["Odbiorca", BANK_TRANSFER_DETAILS.recipient],
      ["Numer rachunku", BANK_TRANSFER_DETAILS.account],
      ["Kwota", formatPrice(order.totalPln)],
      ["Tytuł przelewu", order.orderNumber],
    ])}`
        : ""
    }
    ${
      order.paymentMethod === "CASH_ON_DELIVERY" && order.paymentStatus !== "CAPTURED"
        ? panel(
            `<p style="margin:0">Do zapłaty przy odbiorze: <strong>${formatPrice(order.totalPln)}</strong></p>`,
          )
        : ""
    }
    ${contractInfo.html}
  `;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: order.customerEmail,
    subject: `Potwierdzenie zamówienia ${order.orderNumber}`,
    attachments: contractInfo.attachments,
    html: layout("Zamówienie przyjęte", body, {
      preheader: `Zamówienie ${order.orderNumber} na ${formatPrice(order.totalPln)} — dziękujemy!`,
    }),
  });
}

export async function sendTrackingEmail(orderId: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      orderNumber: true,
      customerEmail: true,
      customerName: true,
      shippingMethod: true,
      trackingNumber: true,
      trackingUrl: true,
    },
  });
  if (!order?.trackingNumber) return;

  const body = `
    <p>Cześć ${escapeHtml(order.customerName)}, Twoje zamówienie <strong style="white-space:nowrap">${order.orderNumber}</strong> zostało nadane.</p>
    ${progress("Wysłane")}
    ${details([
      ["Przewoźnik", shippingLabel(order.shippingMethod)],
      ["Numer przesyłki", escapeHtml(order.trackingNumber)],
    ])}
    ${order.trackingUrl ? button(escapeHtml(order.trackingUrl), "Śledź przesyłkę") : ""}
  `;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: order.customerEmail,
    subject: `Wysłaliśmy Twoje zamówienie ${order.orderNumber}`,
    html: layout("Zamówienie w drodze", body, {
      preheader: `Paczka z zamówieniem ${order.orderNumber} jest już u przewoźnika.`,
    }),
  });
}

export async function sendPickupReadyEmail(orderId: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      orderNumber: true,
      customerEmail: true,
      customerName: true,
      pickupLocation: true,
      paymentStatus: true,
      totalPln: true,
    },
  });
  const location = pickupLocation(order?.pickupLocation);
  if (!order || !location) return;

  const body = `
    <p>Cześć ${escapeHtml(order.customerName)}, Twoje zamówienie <strong style="white-space:nowrap">${order.orderNumber}</strong> czeka na odbiór.</p>
    ${progress("Wysłane", ["Przyjęte", "Opłacone", "Gotowe do odbioru", "Odebrane"])}
    ${panel(`<p style="margin:0"><strong>${location.name}</strong><br>${location.address}<br>${location.hours.join(", ")}</p>`)}
    ${order.paymentStatus !== "CAPTURED" ? `<p>Do zapłaty przy odbiorze: <strong>${formatPrice(order.totalPln)}</strong></p>` : ""}
    <p>Zamówienie będzie czekać ${PICKUP_HOLD_DAYS} dni. Podaj przy odbiorze numer zamówienia.</p>
  `;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: order.customerEmail,
    subject: `Zamówienie ${order.orderNumber} czeka na odbiór`,
    html: layout("Gotowe do odbioru", body),
  });
}

/** "Jak oceniasz zamówienie?" — link to /opinia/[token]: shop + product reviews (verified buyers). */
export async function sendReviewRequestEmail(orderId: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      orderNumber: true,
      customerEmail: true,
      customerName: true,
      reviewToken: true,
      items: { select: { productName: true }, take: 10 },
    },
  });
  if (!order?.reviewToken) return;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  const link = `${siteUrl}/opinia/${order.reviewToken}`;
  const products = [...new Set(order.items.map((i) => i.productName))]
    .map((name) => `<li>${escapeHtml(name)}</li>`)
    .join("");
  const body = `
    <p>Cześć ${escapeHtml(order.customerName)}, dziękujemy za zakupy w Well Botany!</p>
    <p>Jak oceniasz zakupy w naszym sklepie i produkty z zamówienia <strong>${escapeHtml(order.orderNumber)}</strong>? Twoja opinia pomoże innym klientom w wyborze.</p>
    <ul>${products}</ul>
    ${button(link, "Wystaw opinię")}
    ${note("Opinie publikujemy po weryfikacji. Link jest ważny przez 120 dni.")}
  `;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: order.customerEmail,
    subject: `Jak oceniasz zamówienie ${order.orderNumber}?`,
    html: layout("Podziel się opinią", body),
  });
}

/** "Nowe zamówienie" for the shop inbox (SHOP_NOTIFY_EMAIL) — everything needed to pack and ship. */
export async function sendShopOrderNotification(orderNumber: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: {
      id: true,
      orderNumber: true,
      customerEmail: true,
      customerName: true,
      customerPhone: true,
      shippingMethod: true,
      inpostMachineId: true,
      inpostMachineName: true,
      pickupLocation: true,
      shipFirstName: true,
      shipLastName: true,
      shipStreet: true,
      shipApartment: true,
      shipPostalCode: true,
      shipCity: true,
      wantsFaktura: true,
      billCompany: true,
      billNip: true,
      billStreet: true,
      billPostalCode: true,
      billCity: true,
      paymentMethod: true,
      paymentStatus: true,
      shippingPln: true,
      discountPln: true,
      couponCode: true,
      promotionName: true,
      totalPln: true,
      items: {
        select: { productName: true, variantOpt: true, quantity: true, totalPln: true },
      },
    },
  });
  if (!order) return;

  const e = (value: string | null | undefined) => escapeHtml(value ?? "");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";

  let destination: string;
  if (order.inpostMachineId) {
    destination = `Punkt: <strong>${e(order.inpostMachineId)}</strong>${
      order.inpostMachineName ? `<br>${e(order.inpostMachineName)}` : ""
    }`;
  } else if (order.pickupLocation) {
    const location = pickupLocation(order.pickupLocation);
    destination = `Odbiór osobisty: <strong>${e(location?.address ?? order.pickupLocation)}</strong>`;
  } else {
    destination = `${e(order.shipFirstName)} ${e(order.shipLastName)}<br>${e(order.shipStreet)}${
      order.shipApartment ? ` / ${e(order.shipApartment)}` : ""
    }<br>${e(order.shipPostalCode)} ${e(order.shipCity)}`;
  }

  const itemRows = order.items
    .map((item) =>
      priceRow(
        `<strong>${item.quantity} ×</strong> ${e(item.productName)}${item.variantOpt ? ` (${e(item.variantOpt)})` : ""}`,
        formatPrice(item.totalPln),
      ),
    )
    .join("");

  const body = `
    <p><strong>${formatPrice(order.totalPln)}</strong> · ${e(PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod)} (${order.paymentStatus === "CAPTURED" ? "opłacone" : "nieopłacone"})</p>
    <h2>Dostawa: ${e(shippingLabel(order.shippingMethod))} (${formatPrice(order.shippingPln)})</h2>
    ${panel(`<p style="margin:0">${destination}</p>`)}
    <h2>Klient</h2>
    <p>${e(order.customerName)}<br>${e(order.customerEmail)}${order.customerPhone ? `<br>${e(order.customerPhone)}` : ""}</p>
    ${
      order.wantsFaktura
        ? `<h2>Faktura VAT</h2>
    <p>${e(order.billCompany)}<br>NIP: <strong>${e(order.billNip)}</strong><br>${e(order.billStreet)}<br>${e(order.billPostalCode)} ${e(order.billCity)}</p>`
        : ""
    }
    <h2>Produkty</h2>
    ${priceTable(`
      ${itemRows}
      ${order.discountPln > 0 ? priceRow(discountLabel(order), `-${formatPrice(order.discountPln)}`, { topBorder: true }) : ""}
    `)}
    ${button(`${siteUrl}/admin/zamowienia/${order.id}`, "Otwórz zamówienie w panelu")}
  `;

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: shopInbox(),
    replyTo: order.customerEmail,
    subject: `Nowe zamówienie ${order.orderNumber} — ${formatPrice(order.totalPln)}`,
    html: layout(`Nowe zamówienie ${e(order.orderNumber)}`, body, { internal: true }),
  });
}

/** Delivery problem or a parcel not handed over — to the shop inbox, once per problem. */
export async function sendShipmentAlertEmail(orderId: string, problem: string): Promise<void> {
  const resend = resendClient();
  if (!resend) return;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      trackingNumber: true,
      trackingUrl: true,
    },
  });
  if (!order) return;
  const e = (value: string | null | undefined) => escapeHtml(value ?? "");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  const tracking = order.trackingNumber
    ? order.trackingUrl
      ? `<a href="${e(order.trackingUrl)}">${e(order.trackingNumber)}</a>`
      : e(order.trackingNumber)
    : "—";

  await sendEmail(resend, {
    from: EMAIL_FROM,
    to: shopInbox(),
    replyTo: order.customerEmail,
    subject: `Problem z przesyłką ${order.orderNumber}: ${problem}`,
    html: layout(
      `Problem z przesyłką ${e(order.orderNumber)}`,
      `<p><strong>${e(problem)}</strong></p>
       <p>Przesyłka: ${tracking}</p>
       <p>${e(order.customerName)}<br>${e(order.customerEmail)}${order.customerPhone ? `<br>${e(order.customerPhone)}` : ""}</p>
       ${button(`${siteUrl}/admin/zamowienia/${order.id}`, "Otwórz zamówienie w panelu")}`,
      { internal: true },
    ),
  });
}
