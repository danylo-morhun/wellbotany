import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { pageSectionTitleClass } from "@/components/SectionHeading";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { getIngredients } from "@/features/glossary/lib/queries";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Składniki suplementów od A do Z",
  description:
    "Słownik składników suplementów diety: formy, dawki, na co zwrócić uwagę i w jakich produktach je znajdziesz. Magnez, witamina D3, ashwagandha i inne.",
  ...pageSeo("/skladniki"),
};

export default async function SkladnikiPage() {
  const ingredients = await getIngredients();
  const byLetter = new Map<string, typeof ingredients>();
  for (const item of ingredients) {
    const letter = item.namePl.charAt(0).toLocaleUpperCase("pl");
    byLetter.set(letter, [...(byLetter.get(letter) ?? []), item]);
  }
  const letters = [...byLetter.keys()].sort((a, b) => a.localeCompare(b, "pl"));

  return (
    <PageContainer width="5xl" className="py-8">
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Składniki", href: "/skladniki" },
        ]}
      />
      <PageTitle className="mt-4">Składniki suplementów od A do Z</PageTitle>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        Krótkie przewodniki po najpopularniejszych składnikach suplementów diety: czym są, w jakich
        formach występują, jak czytać dawki na etykiecie i na co uważać. Przy każdym składniku
        znajdziesz produkty, które go zawierają.
      </p>

      <nav aria-label="Litery" className="mt-6 flex flex-wrap gap-1.5">
        {letters.map((letter) => (
          <a
            key={letter}
            href={`#litera-${letter}`}
            className="flex size-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground hover:bg-primary hover:text-primary-foreground"
          >
            {letter}
          </a>
        ))}
      </nav>

      <div className="mt-8 space-y-8">
        {letters.map((letter) => (
          <section key={letter} id={`litera-${letter}`} aria-labelledby={`h-${letter}`}>
            <h2 id={`h-${letter}`} className={pageSectionTitleClass}>
              {letter}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {(byLetter.get(letter) ?? []).map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/skladniki/${item.slug}`}
                    className="block h-full rounded-2xl bg-card p-4 shadow-card transition-shadow hover:shadow-card-hover"
                  >
                    <span className="font-semibold text-foreground">{item.namePl}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{item.shortPl}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </PageContainer>
  );
}
