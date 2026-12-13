import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import { WithdrawalForm } from "@/features/withdrawal/components/WithdrawalForm";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Odstąpienie od umowy",
  ...pageSeo("/odstapienie"),
  description: "Odstąp od umowy online — w 14 dni od otrzymania zamówienia, bez podania przyczyny.",
};

type Props = { searchParams: Promise<{ zamowienie?: string }> };

export default async function OdstapieniePage({ searchParams }: Props) {
  const { zamowienie } = await searchParams;
  return (
    <PageContainer width="prose" className="py-12">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Odstąpienie od umowy", href: "/odstapienie" },
        ]}
      />
      <PageTitle className="mb-4">Odstąpienie od umowy</PageTitle>
      <p className="mb-8 text-sm text-muted-foreground">
        Masz 14 dni od otrzymania zamówienia, aby odstąpić od umowy bez podania przyczyny. Wypełnij
        formularz — od razu wyślemy potwierdzenie na Twój e-mail. Możesz też napisać do nas w
        dowolnej formie. Zasady zwrotu znajdziesz na stronie{" "}
        <Link href="/zwroty" className="text-primary underline-offset-4 hover:underline">
          Zwroty i reklamacje
        </Link>
        .
      </p>
      <WithdrawalForm orderNumber={zamowienie?.slice(0, 40) ?? ""} />
    </PageContainer>
  );
}
