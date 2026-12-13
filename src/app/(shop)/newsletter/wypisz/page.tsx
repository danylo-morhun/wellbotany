import type { Metadata } from "next";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { UnsubscribeButton } from "@/features/newsletter/components/UnsubscribeButton";

export const metadata: Metadata = {
  title: "Wypisz się z newslettera",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ e?: string; t?: string }> };

export default async function UnsubscribePage({ searchParams }: Props) {
  const { e = "", t = "" } = await searchParams;
  return (
    <PageContainer width="prose" className="py-12">
      <PageTitle className="mb-4">Wypisz się z newslettera</PageTitle>
      {e && t ? (
        <>
          <p className="mb-6 text-sm text-muted-foreground">
            Po wypisaniu nie będziemy wysyłać na adres <strong>{e}</strong> promocji ani porad.
            Wiadomości o Twoich zamówieniach dostaniesz jak dotąd.
          </p>
          <UnsubscribeButton email={e} token={t} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Link jest niepełny. Napisz na kontakt@wellbotany.pl, a wypiszemy Cię ręcznie.
        </p>
      )}
    </PageContainer>
  );
}
