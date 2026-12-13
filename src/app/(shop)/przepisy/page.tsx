import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { PageTitle } from "@/components/PageTitle";
import { pageSectionTitleClass } from "@/components/SectionHeading";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { RecipeCard } from "@/features/recipes/components/RecipeCard";
import { getPublishedRecipes } from "@/features/recipes/lib/queries";
import { RECIPE_TAGS, type RecipeTag } from "@/features/recipes/schema";
import { pageSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Przepisy – matcha, kawa, napoje i przekąski",
  description:
    "Proste przepisy z produktami ze sklepu Well Botany: matcha latte, kawa, gorące napoje, śniadania i domowe przekąski. Składniki, czas i kroki.",
  ...pageSeo("/przepisy"),
};

export default async function PrzepisyPage() {
  const recipes = await getPublishedRecipes();
  // Only tags that have a recipe — the filter is client-free: each tag is an anchor on this page
  const tags = (Object.keys(RECIPE_TAGS) as RecipeTag[]).filter((t) =>
    recipes.some((r) => r.tags.includes(t)),
  );

  return (
    <PageContainer width="6xl" className="py-8">
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Przepisy", href: "/przepisy" },
        ]}
      />
      <PageTitle className="mt-4">Przepisy</PageTitle>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        Proste przepisy z produktami z naszego sklepu – od matchy i kawy po śniadania i domowe
        przekąski. Więcej o samych produktach przeczytasz w{" "}
        <Link href="/poradnik" className="text-primary hover:underline">
          poradniku
        </Link>
        .
      </p>

      {recipes.length === 0 ? (
        <p className="mt-8 text-muted-foreground">Pierwsze przepisy już wkrótce.</p>
      ) : tags.length > 1 ? (
        <>
          <nav aria-label="Rodzaje przepisów" className="mt-6 flex flex-wrap gap-2">
            {tags.map((t) => (
              <a
                key={t}
                href={`#${t}`}
                className="rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-primary-ink hover:bg-secondary/70"
              >
                {RECIPE_TAGS[t]}
              </a>
            ))}
          </nav>
          {tags.map((t) => (
            <section key={t} id={t} className="mt-10 scroll-mt-28">
              <h2 className={cn(pageSectionTitleClass, "mb-4")}>{RECIPE_TAGS[t]}</h2>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {recipes
                  .filter((r) => r.tags.includes(t))
                  .map((r) => (
                    <li key={r.slug}>
                      <RecipeCard recipe={r} headingLevel={3} />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r) => (
            <li key={r.slug}>
              <RecipeCard recipe={r} />
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
