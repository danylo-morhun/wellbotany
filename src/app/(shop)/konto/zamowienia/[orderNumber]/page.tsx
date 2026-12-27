import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageTitle } from "@/components/PageTitle";
import { BankTransferDetails } from "@/features/checkout/components/BankTransferDetails";
import { isOfflinePayment, PAYMENT_LABELS } from "@/features/checkout/lib/payment";
import { shippingLabel } from "@/features/checkout/lib/shipping";
import { orderStatusLabel } from "@/features/orders/lib/status-labels";
import { RetryPaymentButton } from "@/features/przelewy24/components/RetryPaymentButton";
import { isP24Enabled } from "@/features/przelewy24/lib/config";
import { auth } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { PICKUP_HOLD_DAYS, pickupLocation } from "@/lib/pickup-locations";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Szczegóły zamówienia", robots: { index: false, follow: false } };

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/logowanie");

  const { orderNumber } = await params;

  const order = await prisma.order.findFirst({
    where: { orderNumber, customerId: session.user.id },
    select: {
      orderNumber: true,
      status: true,
      createdAt: true,
      shippingMethod: true,
      shippingCostPln: true,
      inpostMachineName: true,
      pickupLocation: true,
      shipFirstName: true,
      shipLastName: true,
      shipStreet: true,
      shipApartment: true,
      shipCity: true,
      shipPostalCode: true,
      shipPhone: true,
      subtotalPln: true,
      discountPln: true,
      shippingPln: true,
      taxPln: true,
      totalPln: true,
      paymentMethod: true,
      paymentStatus: true,
      couponCode: true,
      promotionName: true,
      trackingNumber: true,
      trackingUrl: true,
      items: {
        select: {
          id: true,
          productName: true,
          variantOpt: true,
          sku: true,
          quantity: true,
          unitPricePln: true,
          totalPln: true,
        },
      },
    },
  });

  if (!order) notFound();

  const pickup = pickupLocation(order.pickupLocation);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <PageTitle size="compact">{order.orderNumber}</PageTitle>
          <p className="text-sm text-muted-foreground">
            {order.createdAt.toLocaleDateString("pl-PL", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
          {orderStatusLabel(order.status, order.shippingMethod)}
        </span>
      </div>

      {order.paymentMethod === "BANK_TRANSFER" &&
        order.paymentStatus !== "CAPTURED" &&
        order.status !== "CANCELLED" && (
          <BankTransferDetails orderNumber={order.orderNumber} totalPln={order.totalPln} />
        )}

      {order.status === "PAYMENT_PENDING" &&
        order.paymentStatus !== "CAPTURED" &&
        !isOfflinePayment(order.paymentMethod) &&
        isP24Enabled() && (
          <div className="rounded-xl bg-warning/15 px-4 py-3 text-sm text-warning-foreground">
            Czekamy na płatność. Jeśli właśnie zapłaciłeś, odśwież stronę za chwilę.
            <RetryPaymentButton orderNumber={order.orderNumber} />
          </div>
        )}

      {order.trackingNumber && (
        <div className="rounded-2xl bg-card p-5 text-sm shadow-card">
          <p className="font-medium">Śledzenie przesyłki</p>
          <p className="text-muted-foreground">
            {order.trackingNumber}
            {order.trackingUrl && (
              <>
                {" — "}
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  Śledź
                </a>
              </>
            )}
          </p>
        </div>
      )}

      {/* Items */}
      <div>
        <h2 className="mb-3 font-medium">Produkty</h2>
        <div className="divide-y divide-border rounded-2xl bg-card shadow-card">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{item.productName}</p>
                {item.variantOpt && (
                  <p className="text-xs text-muted-foreground">{item.variantOpt}</p>
                )}
                <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
              </div>
              <div className="text-right">
                <p>
                  {formatPrice(item.unitPricePln)} × {item.quantity}
                </p>
                <p className="font-medium">{formatPrice(item.totalPln)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Shipping */}
        <div>
          <h2 className="mb-2 font-medium">Dostawa</h2>
          <p className="text-sm text-muted-foreground">{shippingLabel(order.shippingMethod)}</p>
          {order.inpostMachineName && (
            <p className="text-sm text-muted-foreground">{order.inpostMachineName}</p>
          )}
          {pickup && (
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground">{pickup.address}</p>
              <p>{pickup.hours.join(", ")}</p>
              <p>Zamówienie czeka na odbiór {PICKUP_HOLD_DAYS} dni od powiadomienia.</p>
            </div>
          )}
          <p className="mt-2 text-sm">
            {order.shipFirstName} {order.shipLastName}
          </p>
          {order.shipStreet && (
            <>
              <p className="text-sm text-muted-foreground">
                {order.shipStreet}
                {order.shipApartment ? ` / ${order.shipApartment}` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {order.shipPostalCode} {order.shipCity}
              </p>
            </>
          )}
          {order.shipPhone && <p className="text-sm text-muted-foreground">{order.shipPhone}</p>}
        </div>

        {/* Summary */}
        <div>
          <h2 className="mb-2 font-medium">Podsumowanie</h2>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Produkty</span>
              <span>{formatPrice(order.subtotalPln)}</span>
            </div>
            {order.discountPln > 0 && (
              <div className="flex justify-between text-success">
                <span>
                  Rabat {order.promotionName ?? (order.couponCode ? `(${order.couponCode})` : "")}
                </span>
                <span>−{formatPrice(order.discountPln)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Dostawa</span>
              <span>{formatPrice(order.shippingPln)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 font-medium">
              <span>Razem</span>
              <span>{formatPrice(order.totalPln)}</span>
            </div>
            <p className="pt-2 text-muted-foreground">
              Płatność: {PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod} ·{" "}
              {order.paymentStatus === "CAPTURED" ? "opłacone" : "nieopłacone"}
            </p>
          </div>
          <Link
            href={`/odstapienie?zamowienie=${encodeURIComponent(order.orderNumber)}`}
            className="mt-4 inline-block text-sm text-primary underline-offset-4 hover:underline"
          >
            Odstąp od umowy tutaj
          </Link>
        </div>
      </div>
    </div>
  );
}
