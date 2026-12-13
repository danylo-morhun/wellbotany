import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/PageTitle";
import { ActiveFilterChips } from "@/features/catalog/components/ActiveFilterChips";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { CategoryProductResults } from "@/features/catalog/components/CategoryProductResults";
import { FilterDrawerButtonData } from "@/features/catalog/components/FilterDrawerButtonData";
import { FilterSidebarData } from "@/features/catalog/components/FilterSidebarData";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";
import { buildListingSeo, pageSeo } from "@/lib/seo";
import { getBrands, getCategories, getTags } from "../../../features/catalog/actions";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const seo = buildListingSeo("/katalog", await searchParams);
  return {
    title: `Katalog produktów${seo.titleSuffix}`,
    description:
      "Przeglądaj nasz szeroki wybór suplementów diety, witamin, ziół i zdrowej żywności. Filtruj według kategorii, marki i cech.",
    ...pageSeo(seo.canonical),
    // Filtered views and internal search results are near-duplicates
    ...(seo.noindex && { robots: { index: false, follow: true } }),
  };
}

export default async function KatalogPage({ searchParams }: Props) {
  const [categories, brands, tags] = await Promise.all([getCategories(), getBrands(), getTags()]);

  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Katalog", href: "/katalog" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={breadcrumbs} />

      <PageTitle className="mt-4">Katalog produktów</PageTitle>

      <div className="mt-6 flex gap-8">
        <div className="hidden w-56 shrink-0 lg:block">
          <Suspense>
            <FilterSidebarData searchParams={searchParams} basePath="/katalog" />
          </Suspense>
        </div>

        <div className="min-w-0 flex-1 space-y-6">
          <div className="lg:hidden">
            <div className="mb-3 space-y-3">
              <Suspense>
                <FilterDrawerButtonData searchParams={searchParams} basePath="/katalog" />
              </Suspense>
            </div>
            <Suspense>
              <ActiveFilterChips
                categories={categories.map(({ slug, namePl }) => ({ slug, namePl }))}
                brands={brands.map(({ slug, name }) => ({ slug, name }))}
                tags={tags.map(({ slug, namePl }) => ({ slug, namePl }))}
              />
            </Suspense>
          </div>

          <Suspense fallback={<ProductGridSkeleton count={8} />}>
            <CategoryProductResults
              searchParams={searchParams}
              extraFilters={{}}
              basePath="/katalog"
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
