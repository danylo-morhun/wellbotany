import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { StockAlertLinkButton } from "@/features/stock-alerts/components/StockAlertLinkButton";
import { variantLabel } from "@/features/stock-alerts/lib/label";
import { isValidAlertToken } from "@/features/stock-alerts/lib/link";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Powiadomienie o dostępności",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ id?: string; t?: string; anuluj?: string }> };

export default async function StockAlertPage({ searchParams }: Props) {
  const { id = "", t = "", anuluj } = await searchParams;
  const alert =
    id && t && isValidAlertToken(id, t)
      ? await prisma.stockAlert.findUnique({
          where: { id },
          select: {
            variant: {
              select: { optionValue: true, product: { select: { namePl: true, slug: true } } },
            },
          },
        })
      : null;
  const cancel = anuluj === "1";

  return (
    <PageContainer width="prose" className="py-12">
      <PageTitle className="mb-4">Powiadomienie o dostępności</PageTitle>
      {alert ? (
        <>
          <p className="mb-6 text-sm text-muted-foreground">
            {cancel
              ? "Nie wyślemy wiadomości o produkcie "
              : "Wyślemy jedną wiadomość, gdy produkt "}
            <Link href={`/produkt/${alert.variant.product.slug}`} className="font-medium underline">
              {variantLabel(alert.variant.product.namePl, alert.variant.optionValue)}
            </Link>
            {cancel ? "." : " wróci do sprzedaży."}
          </p>
          <StockAlertLinkButton id={id} token={t} mode={cancel ? "cancel" : "confirm"} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Link jest nieaktualny — potwierdzenie wygasa po 7 dniach, a po wysłaniu powiadomienia
          usuwamy adres z listy. Zapisz się ponownie na stronie produktu.
        </p>
      )}
    </PageContainer>
  );
}
