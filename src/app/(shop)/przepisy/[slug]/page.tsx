import { Clock, Users } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/PageTitle";
import { pageSectionTitleClass } from "@/components/SectionHeading";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { readFaq } from "@/features/glossary/lib/queries";
import { getPublishedRecipe, getRecipeProducts } from "@/features/recipes/lib/queries";
import { RECIPE_TAGS, type RecipeTag, readSteps } from "@/features/recipes/schema";
import { publicImageUrl } from "@/lib/image-loader";
import { sanitizeRichText } from "@/lib/sanitize";
import {
  buildFaqJsonLd,
  buildPageTitle,
  buildRecipeJsonLd,
  pageSeo,
  toJsonLdScript,
} from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

// Rendered on first request, then cached until revalidated (ISR)
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const recipe = await getPublishedRecipe(slug);
  if (!recipe) return {};
  return {
    title: buildPageTitle(recipe.metaTitlePl ?? recipe.titlePl),
    description: recipe.metaDescPl ?? recipe.excerptPl,
    ...pageSeo(`/przepisy/${recipe.slug}`, {
      type: "article",
      ...(recipe.images[0] && { images: [{ url: publicImageUrl(recipe.images[0]) }] }),
    }),
  };
}

function ingredientText(i: { amountPl: string | null; namePl: string }) {
  return i.amountPl ? `${i.amountPl} ${i.namePl}` : i.namePl;
}

export default async function PrzepisPage({ params }: Props) {
  const { slug } = await params;
  const recipe = await getPublishedRecipe(slug);
  if (!recipe) notFound();

  const path = `/przepisy/${recipe.slug}`;
  const steps = readSteps(recipe.steps);
  const faq = readFaq(recipe.faqPl);
  const tags = recipe.tags.filter((t): t is RecipeTag => t in RECIPE_TAGS);
  const productIds = [
    ...new Set(recipe.ingredients.flatMap((i) => (i.productId ? [i.productId] : []))),
  ];
  const products = productIds.length > 0 ? await getRecipeProducts(productIds) : [];
  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  const yieldText = recipe.yieldPl ?? (recipe.servings ? `${recipe.servings} porcje` : null);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by toJsonLdScript
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript(
            buildRecipeJsonLd({
              name: recipe.titlePl,
              description: recipe.metaDescPl ?? recipe.excerptPl,
              path,
              images: recipe.images,
              datePublished: recipe.publishedAt ?? recipe.createdAt,
              prepMinutes: recipe.prepMinutes,
              cookMinutes: recipe.cookMinutes,
              recipeYield: yieldText,
              ingredients: recipe.ingredients.map(ingredientText),
              steps: steps.map((s) => s.text),
              category: tags[0] && RECIPE_TAGS[tags[0]],
            }),
          ),
        }}
      />
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Przepisy", href: "/przepisy" },
          { name: recipe.titlePl, href: path },
        ]}
      />

      <article className="mt-4 max-w-3xl">
        <PageTitle>{recipe.titlePl}</PageTitle>
        <p className="mt-3 text-lg text-muted-foreground">{recipe.excerptPl}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {recipe.prepMinutes != null && <li>Przygotowanie: {recipe.prepMinutes} min</li>}
          {recipe.cookMinutes != null && recipe.cookMinutes > 0 && (
            <li>Gotowanie: {recipe.cookMinutes} min</li>
          )}
          {total > 0 && (
            <li className="inline-flex items-center gap-1 font-medium text-foreground">
              <Clock className="size-4" aria-hidden />
              Razem: {total} min
            </li>
          )}
          {yieldText && (
            <li className="inline-flex items-center gap-1">
              <Users className="size-4" aria-hidden />
              {yieldText}
            </li>
          )}
        </ul>

        {recipe.images[0] && (
          <div className="relative mt-6 aspect-[4/3] overflow-hidden rounded-2xl">
            <Image
              src={recipe.images[0]}
              alt={recipe.titlePl}
              fill
              // LCP: the dish photo is the first thing on the page
              preload
              fetchPriority="high"
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
            />
          </div>
        )}

        {recipe.introPl && (
          <div
            className="prose prose-sm mt-6 max-w-none text-muted-foreground md:prose-base prose-headings:font-heading prose-headings:text-foreground prose-strong:text-foreground prose-a:text-primary"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by sanitizeRichText
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(recipe.introPl) }}
          />
        )}

        <section className="mt-8 rounded-2xl bg-card p-6 shadow-card">
          <h2 className={pageSectionTitleClass}>Składniki</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {recipe.ingredients.map((i) => (
              <li key={i.id} className="flex gap-2">
                <span aria-hidden className="text-primary">
                  •
                </span>
                <span>
                  {i.amountPl && <span className="font-medium">{i.amountPl} </span>}
                  {i.product?.status === "ACTIVE" ? (
                    <Link
                      href={`/produkt/${i.product.slug}`}
                      className="text-primary hover:underline"
                    >
                      {i.namePl}
                    </Link>
                  ) : (
                    i.namePl
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8">
          <h2 className={pageSectionTitleClass}>Przygotowanie</h2>
          <ol className="mt-4 space-y-4">
            {steps.map((step, i) => (
              <li key={step.text} id={`krok-${i + 1}`} className="flex scroll-mt-28 gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">
                  {i + 1}
                </span>
                <p className="pt-1 text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {recipe.images.length > 1 && (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {recipe.images.slice(1).map((src) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-xl">
                <Image src={src} alt="" fill sizes="240px" className="object-cover" />
              </div>
            ))}
          </div>
        )}
      </article>

      {faq.length > 0 && (
        <section className="mt-12 max-w-3xl">
          <script
            type="application/ld+json"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by toJsonLdScript
            dangerouslySetInnerHTML={{ __html: toJsonLdScript(buildFaqJsonLd(faq)) }}
          />
          <h2 className={cn(pageSectionTitleClass, "mb-4")}>Najczęściej zadawane pytania</h2>
          <div className="space-y-3">
            {faq.map((row) => (
              <details key={row.q} className="group rounded-2xl bg-card shadow-card">
                <summary className="cursor-pointer px-5 py-4 text-sm font-semibold marker:content-none">
                  {row.q}
                </summary>
                <p className="px-5 pb-4 text-sm text-muted-foreground">{row.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {products.length > 0 && (
        <section className="mt-12">
          <h2 className={cn(pageSectionTitleClass, "mb-6")}>Produkty z przepisu</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {products.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} headingLevel={3} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
