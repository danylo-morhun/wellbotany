import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import { ContactForm } from "@/features/contact/components/ContactForm";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Kontakt",
  ...pageSeo("/kontakt"),
  description:
    "Kontakt ze sklepem Well Botany: telefon, e-mail i formularz kontaktowy. Obsługa pon–pt 9:00–18:00, sob 9:00–14:00 – zamówienia, wysyłka, zwroty.",
};

export default function KontaktPage() {
  return (
    <PageContainer width="3xl" className="py-12">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Kontakt", href: "/kontakt" },
        ]}
      />
      <PageTitle className="mb-8">Kontakt</PageTitle>

      <div className="space-y-8">
        <p className="text-sm text-muted-foreground">
          Masz pytanie dotyczące produktu, zamówienia lub dostawy? Chętnie pomożemy.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-4 rounded-2xl bg-card p-5 shadow-card">
            <Mail className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">E-mail</p>
              <a
                href="mailto:kontakt@wellbotany.pl"
                className="mt-1 block text-sm text-muted-foreground hover:text-primary"
              >
                kontakt@wellbotany.pl
              </a>
              <p className="mt-1 text-xs text-muted-foreground">
                Odpowiedź w ciągu 24 h (dni robocze)
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl bg-card p-5 shadow-card">
            <Phone className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Telefon</p>
              <a
                href="tel:+48797771703"
                className="mt-1 block text-sm text-muted-foreground hover:text-primary"
              >
                +48 797 771 703
              </a>
              <p className="mt-1 text-xs text-muted-foreground">
                Pon–Pt, 9:00–18:00, Sob 9:00–14:00
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl bg-card p-5 shadow-card">
            <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Godziny obsługi</p>
              <p className="mt-1 text-sm text-muted-foreground">Pon – Pt: 9:00 – 18:00</p>
              <p className="text-sm text-muted-foreground">Sob: 9:00 – 14:00</p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl bg-card p-5 shadow-card">
            <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Adres</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Zielarnia Kaliska II Sp. z o.o.
                <br />
                ul. Polna 102
                <br />
                62-800 Kalisz
                <br />
                NIP: 6182203142
              </p>
            </div>
          </div>
        </div>

        <section className="rounded-2xl bg-secondary p-6">
          <h2 className="mb-4 text-lg">Formularz kontaktowy</h2>
          <ContactForm />
        </section>
      </div>
    </PageContainer>
  );
}
