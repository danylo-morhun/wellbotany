import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import {
  GCR_MERCHANT_ID,
  GOOGLE_ADS_ENABLED,
  MARKETING_ENABLED,
  META_ENABLED,
} from "@/lib/marketing-config";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Polityka cookies",
  ...pageSeo("/cookies"),
  description: "Informacje o plikach cookies używanych w sklepie Well Botany.",
};

const cookieTypes = [
  {
    name: "Niezbędne",
    purpose: "Utrzymanie sesji, zawartości koszyka i listy ulubionych, bezpieczeństwo logowania.",
    duration: "Sesja lub do 30 dni",
  },
  {
    name: "Funkcjonalne",
    purpose: "Zapamiętywanie preferencji, np. motywu i Twojej decyzji w sprawie cookies.",
    duration: "Do 12 miesięcy",
  },
  {
    name: "Analityczne (tylko za zgodą)",
    purpose:
      "Google Analytics 4 (Google Ireland Ltd.): statystyki odwiedzin i zakupów, pliki _ga i _ga_*. Do tego wpis wb_visit_source w pamięci karty przeglądarki (sessionStorage): skąd trafiłeś do Sklepu, przekazywany z zamówieniem; znika po zamknięciu karty. Bez zgody nic z tego nie jest zapisywane.",
    duration: "Do 2 lat",
  },
  ...(GOOGLE_ADS_ENABLED
    ? [
        {
          name: "Marketingowe (tylko za zgodą)",
          purpose:
            "Google Ads (Google Ireland Ltd.): pomiar, które nasze reklamy prowadzą do zamówień, pliki _gcl_*. Bez zgody nie są zapisywane.",
          duration: "Do 90 dni",
        },
      ]
    : []),
  ...(META_ENABLED
    ? [
        {
          name: "Marketingowe (tylko za zgodą)",
          purpose:
            "Meta (Facebook, Instagram): plik _fbc z identyfikatorem kliknięcia w naszą reklamę. Po złożeniu zamówienia nasz serwer przekazuje Meta jego numer i wartość, ten identyfikator, adres IP, dane przeglądarki oraz zahashowany e-mail i telefon — bez informacji o kupionych produktach. Skrypt Meta nie działa w sklepie. Bez zgody nic nie jest zapisywane ani wysyłane.",
          duration: "Do 90 dni",
        },
      ]
    : []),
  ...(GCR_MERCHANT_ID
    ? [
        {
          name: "Zewnętrzne (tylko po kliknięciu)",
          purpose:
            "Opinie konsumenckie Google (Google LLC): tylko jeśli na stronie potwierdzenia zamówienia klikniesz „Oceń zakupy w Google”, wyświetlamy okno Google, które może odczytywać i zapisywać pliki cookies Google (np. gdy jesteś zalogowany na konto Google). Google otrzymuje wtedy informacje o Twoim zamówieniu w Sklepie. Bez kliknięcia okno nie jest ładowane. Cookies Google możesz usunąć lub zablokować w ustawieniach przeglądarki.",
          duration: "Według zasad Google",
        },
      ]
    : []),
];

export default function CookiesPage() {
  return (
    <PageContainer width="3xl" className="py-12">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Polityka cookies", href: "/cookies" },
        ]}
      />
      <PageTitle className="mb-8">Polityka cookies</PageTitle>

      <div className="space-y-10 text-sm leading-relaxed">
        <section>
          <h2 className="mb-3 text-xl">Czym są pliki cookies</h2>
          <p className="text-muted-foreground">
            Pliki cookies to niewielkie pliki tekstowe zapisywane na Twoim urządzeniu podczas
            korzystania ze sklepu. Niezbędne cookies utrzymują koszyk i sesję logowania. Cookies{" "}
            {MARKETING_ENABLED ? "analityczne i marketingowe" : "analityczne"} zapisujemy wyłącznie
            po wyrażeniu zgody w banerze — zgodę możesz w każdej chwili zmienić lub wycofać
            przyciskiem „Ustawienia cookies” w stopce strony.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Jakie cookies stosujemy</h2>
          <div className="overflow-x-auto rounded-2xl bg-card shadow-card">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 font-semibold">Rodzaj</th>
                  <th className="px-4 py-3 font-semibold">Cel</th>
                  <th className="px-4 py-3 font-semibold">Okres</th>
                </tr>
              </thead>
              <tbody>
                {cookieTypes.map((row) => (
                  <tr key={row.purpose} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium">{row.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.purpose}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Zarządzanie cookies</h2>
          <p className="text-muted-foreground">
            Możesz zarządzać plikami cookies w ustawieniach swojej przeglądarki — w tym blokować je
            lub usuwać. Pamiętaj, że zablokowanie niezbędnych cookies uniemożliwi składanie zamówień
            (koszyk nie będzie zapamiętywany).
          </p>
        </section>

        <p className="text-muted-foreground">
          Więcej o przetwarzaniu danych w{" "}
          <Link
            href="/polityka-prywatnosci"
            className="text-primary underline-offset-4 hover:underline"
          >
            polityce prywatności
          </Link>
          .
        </p>
      </div>
    </PageContainer>
  );
}
