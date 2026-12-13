import { Leaf, ShieldCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import { getShopSettings } from "@/features/settings/lib/shop-settings";
import { formatPriceCompact } from "@/lib/format";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "O nas",
  ...pageSeo("/o-nas"),
  description:
    "Well Botany to polski sklep z suplementami diety, witaminami, ziołami i zdrową żywnością. Przy każdym produkcie podajemy pełny skład i dawkę.",
};

const values = [
  {
    icon: ShieldCheck,
    title: "Zgłoszone do GIS",
    text: "Każdy suplement diety w ofercie jest zgłoszony do Głównego Inspektoratu Sanitarnego.",
  },
  {
    icon: Leaf,
    title: "Naturalne składniki",
    text: "Wybieramy produkty bez zbędnych sztucznych dodatków, barwników i wypełniaczy.",
  },
  {
    icon: Truck,
    title: "Szybka dostawa",
    text: "Wysyłamy w ciągu 2 dni roboczych do paczkomatu, punktu odbioru lub kurierem.",
  },
];

export default async function ONasPage() {
  const { freeShippingThresholdPln } = await getShopSettings();

  return (
    <PageContainer width="prose" className="py-12">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "O nas", href: "/o-nas" },
        ]}
      />
      <PageTitle className="mb-8">O nas</PageTitle>

      <div className="space-y-10 text-sm leading-relaxed">
        <section className="space-y-3 text-muted-foreground">
          <p>
            Well Botany to polski sklep internetowy z suplementami diety, witaminami, ziołami i
            zdrową żywnością – od czekolad i przekąsek po kawę i herbatę. Przy każdym produkcie
            podajemy pełny skład i dawkę w porcji, a w poradniku wyjaśniamy, jak wybrać suplement.
          </p>
          <p>
            W ofercie są m.in. zioła, herbaty, przyprawy, zdrowa żywność, suplementy diety,
            kosmetyki naturalne i olejki eteryczne. Sprzedajemy wyłącznie produkty wprowadzone do
            obrotu w Polsce zgodnie z przepisami.
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-xl">Na czym nam zależy</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {values.map(({ icon, title, text }) => {
              const Icon = icon;
              return (
                <div key={title} className="rounded-2xl bg-card p-5 shadow-card">
                  <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <p className="font-semibold text-foreground">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {text}
                    {icon === Truck && freeShippingThresholdPln !== null
                      ? ` Darmowa dostawa od ${formatPriceCompact(freeShippingThresholdPln)}.`
                      : ""}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Masz pytania?</h2>
          <p className="text-muted-foreground">
            Pomożemy wybrać produkt.{" "}
            <Link href="/kontakt" className="text-primary underline-offset-4 hover:underline">
              Napisz lub zadzwoń
            </Link>{" "}
            albo zajrzyj do{" "}
            <Link href="/faq" className="text-primary underline-offset-4 hover:underline">
              najczęściej zadawanych pytań
            </Link>
            .
          </p>
        </section>
      </div>
    </PageContainer>
  );
}
