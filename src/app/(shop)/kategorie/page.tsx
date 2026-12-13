import Image from "next/image";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { getCategories } from "@/features/catalog/actions";
import { BreadcrumbJsonLd } from "@/features/catalog/components/Breadcrumbs";
import { childrenOf } from "@/features/catalog/lib/nav";
import { categoryIconFor } from "@/lib/category-icons";
import { pluralPl } from "@/lib/format";
import { pageSeo } from "@/lib/seo";

export const metadata = {
  title: "Kategorie",
  ...pageSeo("/kategorie"),
  description:
    "Suplementy, witaminy, zdrowa żywność i kosmetyki według kategorii i potrzeb: odporność, sen, stawy, trawienie, skóra i inne. Wszystkie działy sklepu.",
};

export default async function KategoriePage() {
  const allCategories = await getCategories();
  const counts = new Map(allCategories.map((c) => [c.id, c.productCount]));
  const categories = allCategories
    .filter((c) => c.parentId === null)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.namePl.localeCompare(b.namePl, "pl"));

  return (
    <PageContainer width="6xl" className="py-12">
      <BreadcrumbJsonLd
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Kategorie", href: "/kategorie" },
        ]}
      />
      <div className="mb-10">
        <PageTitle>Kategorie</PageTitle>
        <p className="mt-2 text-muted-foreground">Znajdź produkty dopasowane do Twoich potrzeb</p>
      </div>

      {categories.length === 0 ? (
        <p className="text-muted-foreground">Brak kategorii do wyświetlenia.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const Icon = categoryIconFor(cat);
            const count = counts.get(cat.id) ?? 0;
            const children = childrenOf(allCategories, cat.id);
            return (
              <div
                key={cat.id}
                className="rounded-2xl bg-card shadow-card flex flex-col overflow-hidden"
              >
                <Link
                  href={`/kategoria/${cat.slug}`}
                  className="group flex items-center gap-4 p-5 transition-colors duration-200 hover:bg-muted/40 motion-reduce:transition-none"
                >
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    {cat.image ? (
                      <div className="relative size-10">
                        <Image
                          src={cat.image}
                          alt=""
                          fill
                          className="object-contain"
                          sizes="40px"
                        />
                      </div>
                    ) : (
                      <Icon className="size-6 text-primary" aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-foreground group-hover:text-primary transition-colors duration-200 motion-reduce:transition-none">
                      {cat.namePl}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {count} {pluralPl(count, "produkt", "produkty", "produktów")}
                    </p>
                  </div>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0 text-muted-foreground group-hover:text-primary transition-colors duration-200 motion-reduce:transition-none"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </Link>

                {children.length > 0 && (
                  <div className="border-t border-border px-5 py-4">
                    <div className="flex flex-wrap gap-2">
                      {children.map((sub) => (
                        <Link
                          key={sub.id}
                          href={`/kategoria/${sub.slug}`}
                          className="group inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground transition-colors duration-200 hover:bg-primary hover:text-primary-foreground motion-reduce:transition-none"
                        >
                          {sub.namePl}
                          <span className="text-xs text-muted-foreground group-hover:text-primary-foreground">
                            {counts.get(sub.id) ?? 0}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
