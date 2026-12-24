import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageTitle } from "@/components/PageTitle";
import { getBrandBySlug, getBrandShowcase } from "@/features/catalog/actions";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { CategoryProductResults } from "@/features/catalog/components/CategoryProductResults";
import { FilterDrawerButtonData } from "@/features/catalog/components/FilterDrawerButtonData";
import { FilterSidebarData } from "@/features/catalog/components/FilterSidebarData";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";
import { sellsSupplements } from "@/features/catalog/lib/brand-showcase";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize";
import { buildListingSeo, pageSeo } from "@/lib/seo";
import { BrandHero } from "./BrandHero";

function firstSentence(text: string): string {
  const sentence = text.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? text;
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 157).trimEnd()}…`;
}

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  const brands = await prisma.brand.findMany({ select: { slug: true } });
  return brands.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const brand = await getBrandBySlug(slug);
  if (!brand) return {};
  const seo = buildListingSeo(`/marki/${brand.slug}`, await searchParams);
  const range = sellsSupplements(brand) ? "suplementy i produkty" : "produkty";

  return {
    title: `${brand.name} – ${range} marki${seo.titleSuffix}`,
    // The full description is a paragraph; Google shows ~155 chars
    description:
      (brand.description && firstSentence(brand.description)) ??
      `${brand.name} w sklepie Well Botany: ${range} marki ${brand.name}. Sprawdź skład i ceny. Wysyłka do paczkomatu, punktu odbioru lub kurierem.`,
    ...pageSeo(seo.canonical),
    ...(seo.noindex && { robots: { index: false, follow: true } }),
  };
}

export default async function MarkiSlugPage({ params, searchParams }: Props) {
  const { slug } = await params;

  const brand = await getBrandBySlug(slug);
  if (!brand) notFound();
  const seo = buildListingSeo(`/marki/${brand.slug}`, await searchParams);
  // Photos and texts only on the plain first page — filtered and paginated
  // variants would repeat them under different URLs
  const isLanding = seo.page === 1 && !seo.noindex;
  const showcase = isLanding ? await getBrandShowcase(slug) : { photos: [], categories: [] };
  const title = `${brand.name} – ${sellsSupplements(brand) ? "suplementy, sklep" : "sklep"}`;

  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Marki", href: "/marki" },
    { name: brand.name, href: `/marki/${brand.slug}` },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={breadcrumbs} />

      {isLanding ? (
        <BrandHero title={title} brand={brand} lines={brand.subBrands} {...showcase} />
      ) : (
        <PageTitle className="mt-6">{title}</PageTitle>
      )}

      <div className="mt-6 flex gap-8">
        <div className="hidden w-56 shrink-0 lg:block">
          <Suspense>
            <FilterSidebarData
              searchParams={searchParams}
              brandOverride={slug}
              basePath={`/marki/${slug}`}
            />
          </Suspense>
        </div>

        <div className="min-w-0 flex-1 space-y-6">
          {/* Mobile has no sidebar — the same filters open in a drawer */}
          <div className="lg:hidden">
            <Suspense>
              <FilterDrawerButtonData
                searchParams={searchParams}
                brandOverride={slug}
                basePath={`/marki/${slug}`}
              />
            </Suspense>
          </div>
          <Suspense fallback={<ProductGridSkeleton count={8} />}>
            <CategoryProductResults
              searchParams={searchParams}
              extraFilters={{ marka: slug }}
              basePath={`/marki/${slug}`}
            />
          </Suspense>
        </div>
      </div>

      {isLanding && brand.contentPl && (
        <section className="mt-16 max-w-3xl">
          <div
            className="prose prose-sm max-w-none text-muted-foreground prose-headings:font-heading prose-headings:text-foreground prose-strong:text-foreground prose-a:text-primary prose-li:marker:text-primary"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by sanitizeRichText
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(brand.contentPl) }}
          />
        </section>
      )}
    </div>
  );
}
