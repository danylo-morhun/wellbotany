import { AlertTriangle, Check, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { PageTitle } from "@/components/PageTitle";
import { SectionHeading } from "@/components/SectionHeading";
import { AdminEditBar } from "@/features/catalog/components/AdminEditBar";
import { Breadcrumbs } from "@/features/catalog/components/Breadcrumbs";
import { ProductActionsClient } from "@/features/catalog/components/ProductActionsClient";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { ProductGallery } from "@/features/catalog/components/ProductGallery";
import { TrackViewItem } from "@/features/catalog/components/TrackViewItem";
import { VariantSelectionProvider } from "@/features/catalog/components/VariantSelection";
import { cheapestPaidRate } from "@/features/checkout/lib/shipping";
import { getShippingRates } from "@/features/checkout/lib/shipping-rates";
import { findIngredientSlug, getIngredientLinkIndex } from "@/features/glossary/lib/queries";
import { sellableStock } from "@/features/products/lib/availability";
import { contactHref, manufacturerInfo } from "@/features/products/lib/gpsr";
import { parseNutritionLabel, readNutritionFacts } from "@/features/products/lib/nutrition-facts";
import { productKind } from "@/features/products/lib/product-kind";
import { RecipeCard } from "@/features/recipes/components/RecipeCard";
import { getRecipesForProduct } from "@/features/recipes/lib/queries";
import { ProductReviews } from "@/features/reviews/components/ProductReviews";
import { Stars } from "@/features/reviews/components/Stars";
import { pluralize } from "@/features/reviews/lib/plural";
import { getProductReviews } from "@/features/reviews/lib/queries";
import { getShopSettings } from "@/features/settings/lib/shop-settings";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { publicImageUrl } from "@/lib/image-loader";
import { discountPercent, omnibusNote, referencePrice } from "@/lib/omnibus";
import { sanitizeRichText } from "@/lib/sanitize";
import { buildPageTitle, buildProductJsonLd, pageSeo, toJsonLdScript } from "@/lib/seo";
import { formatUnitPrice, variantPackQuantity } from "@/lib/unit-price";
import {
  getProduct,
  getRedirectTarget,
  getRelatedProducts,
} from "../../../../features/catalog/actions";
import { resolveDisplayBrand } from "../../../../features/catalog/lib/brand-tree";
import { keyIngredientRows } from "../../../../features/catalog/lib/product-facts";

type Props = {
  // variant: only on the per-variant render (wariant/[variant]/page.tsx)
  params: Promise<{ slug: string; variant?: string }>;
};

// Prebuilds the most relevant slugs so most visitors hit an already-static
// page; anything outside this set still renders on first visit and is then
// cached like the rest (default dynamicParams behavior).
// Rendered on first request, then cached until revalidated (ISR) — prerendering
// every slug at build time made deploys take ~15 min and burned DB compute.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};

  const brandName = product.brand ? resolveDisplayBrand(product.brand).name : null;
  // Brand + product queries ("kenay magnez") are the easiest wins — keep the
  // brand in the title even when the stored name leaves it out
  const title =
    product.metaTitlePl ??
    (brandName && !product.namePl.toLowerCase().includes(brandName.toLowerCase())
      ? `${product.namePl} – ${brandName}`
      : product.namePl);
  const { productMetaSuffixPl } = await getShopSettings();
  const baseDescription = product.metaDescPl ?? product.shortDescPl ?? undefined;
  const description =
    baseDescription && productMetaSuffixPl && !baseDescription.includes(productMetaSuffixPl)
      ? `${baseDescription.trim().replace(/([^.!?…])$/, "$1.")} ${productMetaSuffixPl}`
      : baseDescription;
  const mainImage = (product.images.find((img) => img.isMain) ?? product.images[0])?.url;

  return {
    title: buildPageTitle(title),
    description,
    ...pageSeo(`/produkt/${product.slug}`, {
      title,
      description,
      ...(mainImage && { images: [{ url: publicImageUrl(mainImage) }] }),
    }),
  };
}

export default async function ProduktPage({ params }: Props) {
  const { slug, variant } = await params;
  const product = await getProduct(slug);
  if (!product) {
    const target = await getRedirectTarget(`/produkt/${slug}`);
    if (target) permanentRedirect(target);
    notFound();
  }
  const displayBrand = product.brand ? resolveDisplayBrand(product.brand) : null;
  const variantsWithUnitPrice = product.variants.map((v) => ({
    ...v,
    stock: sellableStock(v),
    omnibusNote: omnibusNote(v),
    discountPercent: discountPercent(v),
    referencePricePln: referencePrice(v),
    unitPrice: formatUnitPrice(
      v.pricePln,
      variantPackQuantity(v.optionValue, product.netWeight, product.namePl),
    ),
  }));

  const related = await getRelatedProducts({
    id: product.id,
    namePl: product.namePl,
    categoryId: product.category?.id ?? null,
    categoryParentId: product.category?.parentId ?? null,
    brandId: product.brand?.id ?? null,
    brandParentId: product.brand?.parentBrandId ?? null,
    brandName: product.brand?.name ?? null,
  });

  const [{ freeShippingThresholdPln, ordersPaused }, reviews, shippingRates, recipes] =
    await Promise.all([
      getShopSettings(),
      getProductReviews(product.id),
      getShippingRates(),
      getRecipesForProduct(product.id),
    ]);
  const jsonLd = buildProductJsonLd({
    name: product.namePl,
    description: product.descriptionPl,
    images: product.images,
    brandName: displayBrand?.name,
    variants: product.variants,
    slug: product.slug,
    freeShippingThresholdPln,
    cheapestShippingPln: cheapestPaidRate(shippingRates),
    reviews,
    ordersPaused,
  });

  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Katalog", href: "/katalog" },
    ...(product.category
      ? [
          ...(product.category.parent
            ? [
                {
                  name: product.category.parent.namePl,
                  href: `/kategoria/${product.category.parent.slug}`,
                },
              ]
            : []),
          {
            name: product.category.namePl,
            href: `/kategoria/${product.category.slug}`,
          },
        ]
      : []),
    { name: product.namePl, href: `/produkt/${product.slug}` },
  ];

  const healthWarnings = product.healthWarnings as string[] | null;
  // GPSR art. 19 — food and supplements are outside GPSR and carry responsibleEntity instead
  const manufacturer =
    productKind(product.category) === "nonFood" ? manufacturerInfo(product.brand) : null;
  const manufacturerHref = manufacturer?.contact ? contactHref(manufacturer.contact) : null;
  const ingredients = product.ingredients as {
    pl?: string;
    en?: string;
  } | null;
  const { rows: nutritionFacts, text: nutritionText } = readNutritionFacts(product.nutritionFacts);
  // Food labels imported as text ("WARTOŚĆ ODŻYWCZA w 100 g …") render as a table too
  const foodLabel = nutritionText ? parseNutritionLabel(nutritionText) : null;
  const tableRows = foodLabel?.rows ?? nutritionFacts;
  const showRws = !foodLabel || tableRows.some((row) => row.rws);
  // Links each supplement row to its glossary guide (internal linking both ways)
  const ingredientIndex = nutritionFacts.length > 0 ? await getIngredientLinkIndex() : [];
  const allergenInfo = product.allergenInfo as {
    contains?: string[];
    mayContain?: string[];
  } | null;
  const hasAllergenInfo =
    (allergenInfo?.contains?.length ?? 0) > 0 || (allergenInfo?.mayContain?.length ?? 0) > 0;
  const benefitsPl = product.benefitsPl as string[] | null;
  const certifications = product.certifications as string[] | null;
  // Buy-box dose summary: structured supplement rows only (food labels per 100 g aren't a dose)
  const keyRows = keyIngredientRows(nutritionFacts);
  const keyRowsHaveRws = keyRows.some((row) => row.rws);
  const tableHasRws = showRws && tableRows.some((row) => row.rws);
  const hasComposition =
    Boolean(ingredients?.pl) ||
    nutritionFacts.length > 0 ||
    Boolean(nutritionText) ||
    hasAllergenInfo;
  const sectionNav = [
    product.descriptionPl ? { id: "opis", label: "Opis" } : null,
    hasComposition ? { id: "sklad", label: "Skład" } : null,
    product.usageInstructionsPl ? { id: "sposob-uzycia", label: "Sposób użycia" } : null,
    { id: "opinie", label: "Opinie" },
  ].filter((s): s is { id: string; label: string } => s !== null);
  const showSectionNav = sectionNav.length > 1;

  return (
    <>
      <AdminEditBar productId={product.id} />

      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLdScript(jsonLd) }}
        />
      )}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs items={breadcrumbs} />
        <TrackViewItem
          item={{
            itemId: product.id,
            itemName: product.namePl,
            itemBrand: product.brand?.name,
            pricePln:
              (product.variants.find((v) => v.isDefault) ?? product.variants[0])?.pricePln ?? 0,
          }}
        />

        <VariantSelectionProvider variants={product.variants} initialId={variant}>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <ProductGallery
              images={product.images}
              productName={[displayBrand?.name, product.namePl].filter(Boolean).join(" ")}
            />

            {/* Phones: the buy box follows the title; on desktop it is in view next to the photo.
                CSS order only, so the DOM (and what search engines read) keeps the original order. */}
            <div className="flex flex-col gap-6">
              <div className="space-y-2">
                {displayBrand && (
                  <Link
                    href={`/marki/${displayBrand.slug}`}
                    className="text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    {displayBrand.name}
                  </Link>
                )}

                <PageTitle size="compact">{product.namePl}</PageTitle>

                {reviews.count > 0 && reviews.average && (
                  <a
                    href="#opinie"
                    className="inline-flex min-h-6 items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    <Stars rating={reviews.average} />
                    <span>
                      <span className="tabular-nums">
                        {reviews.average.toFixed(1).replace(".", ",")}
                      </span>{" "}
                      · {reviews.count} {pluralize(reviews.count)}
                    </span>
                  </a>
                )}
              </div>

              {product.shortDescPl && (
                <p className="text-muted-foreground max-lg:order-2">{product.shortDescPl}</p>
              )}

              {benefitsPl && benefitsPl.length > 0 && (
                <ul className="grid gap-2 max-lg:order-2 sm:grid-cols-2">
                  {benefitsPl.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      {benefit}
                    </li>
                  ))}
                </ul>
              )}

              {product.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 max-lg:order-2">
                  {product.tags.map(({ tag }) => (
                    <span
                      key={tag.id}
                      className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
                    >
                      {tag.namePl}
                    </span>
                  ))}
                </div>
              )}

              {product.ageRestriction && (
                <p className="flex items-center gap-2 text-sm font-medium text-destructive max-lg:order-1">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden />
                  Produkt przeznaczony dla osób powyżej {product.ageRestriction} lat
                </p>
              )}

              <div className="flex gap-3 max-lg:order-1">
                <div className="flex-1">
                  <ProductActionsClient
                    variants={variantsWithUnitPrice}
                    productName={product.namePl}
                    ordersPaused={ordersPaused}
                    freeShippingThresholdPln={freeShippingThresholdPln}
                  />
                </div>
                <div className="flex items-end pb-0.5">
                  <WishlistButton productId={product.id} />
                </div>
              </div>

              {keyRows.length > 0 && (
                <section
                  aria-labelledby="kluczowe-skladniki"
                  className="rounded-xl bg-secondary/50 px-4 py-3.5 max-lg:order-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                    <h2 id="kluczowe-skladniki" className="text-sm font-semibold text-foreground">
                      Kluczowe składniki
                    </h2>
                    {product.servingSize && (
                      <p className="text-xs text-muted-foreground">Porcja: {product.servingSize}</p>
                    )}
                  </div>
                  <table className="mt-2 w-full text-sm tabular-nums">
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">Składnik</th>
                        <th scope="col">Dawka na porcję</th>
                        {keyRowsHaveRws && <th scope="col">%RWS</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {keyRows.map((row) => (
                        <tr key={row.name}>
                          <th
                            scope="row"
                            className="py-1 pr-3 text-left font-normal text-foreground"
                          >
                            {row.name}
                          </th>
                          <td className="whitespace-nowrap py-1 text-right font-medium text-foreground">
                            {row.amount}
                          </td>
                          {keyRowsHaveRws && (
                            <td className="w-16 whitespace-nowrap py-1 text-right text-muted-foreground">
                              {row.rws ?? "—"}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {keyRowsHaveRws ? <p>%RWS – referencyjna wartość spożycia</p> : <span />}
                    <a
                      href="#sklad"
                      className="inline-flex min-h-6 items-center font-medium text-primary-deep underline-offset-4 hover:underline"
                    >
                      Pełny skład
                    </a>
                  </div>
                </section>
              )}

              {product.netWeight && (
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm max-lg:order-3">
                  <dt className="text-muted-foreground">Masa netto</dt>
                  <dd className="font-medium">{product.netWeight}</dd>
                  {product.servingSize && keyRows.length === 0 && (
                    <>
                      <dt className="text-muted-foreground">Porcja</dt>
                      <dd className="font-medium">{product.servingSize}</dd>
                    </>
                  )}
                  {product.servingsPerContainer && (
                    <>
                      <dt className="text-muted-foreground">Porcji w opakowaniu</dt>
                      <dd className="font-medium">{product.servingsPerContainer}</dd>
                    </>
                  )}
                  {product.countryOfOrigin && (
                    <>
                      <dt className="text-muted-foreground">Kraj pochodzenia</dt>
                      <dd className="font-medium">{product.countryOfOrigin}</dd>
                    </>
                  )}
                </dl>
              )}

              {certifications && certifications.length > 0 && (
                <div className="flex flex-wrap gap-2 max-lg:order-3">
                  {certifications.map((cert) => (
                    <span
                      key={cert}
                      className="flex items-center gap-1 rounded-full bg-secondary/60 px-3 py-1 text-xs font-medium text-secondary-foreground"
                    >
                      <ShieldCheck className="size-3.5" aria-hidden />
                      {cert}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </VariantSelectionProvider>

        <div
          className={`mt-12 ${showSectionNav ? "lg:grid lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-12" : ""}`}
        >
          {showSectionNav && (
            <nav
              aria-label="Sekcje produktu"
              className="mb-8 lg:sticky lg:top-44 lg:mb-0 lg:self-start"
            >
              <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:-mx-3 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden">
                {sectionNav.map((s) => (
                  <li key={s.id} className="shrink-0">
                    <a
                      href={`#${s.id}`}
                      className="flex h-10 items-center rounded-full bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-colors duration-200 hover:bg-primary hover:text-primary-foreground motion-reduce:transition-none lg:h-9 lg:rounded-lg lg:bg-transparent lg:px-3 lg:text-muted-foreground lg:hover:bg-muted lg:hover:text-foreground"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="max-w-3xl space-y-10">
            {product.descriptionPl && (
              <section id="opis" className="scroll-mt-28 lg:scroll-mt-44">
                <SectionHeading size="page" title="Opis" />
                <div
                  className="prose prose-sm mt-3 max-w-none text-muted-foreground prose-headings:font-sans prose-headings:font-semibold prose-headings:tracking-normal prose-headings:text-foreground prose-h2:text-base prose-h3:text-sm prose-strong:text-foreground prose-ul:my-3 prose-li:my-1 prose-li:marker:text-primary"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichText(product.descriptionPl) }}
                />
              </section>
            )}

            {hasComposition && (
              <section id="sklad" className="scroll-mt-28 lg:scroll-mt-44">
                <SectionHeading size="page" title="Skład" />
                {ingredients?.pl && (
                  <p className="mt-3 text-sm text-muted-foreground">{ingredients.pl}</p>
                )}

                {nutritionText && !foodLabel && (
                  <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">
                    {nutritionText}
                  </p>
                )}

                {tableRows.length > 0 && (
                  <div className="mt-4 max-w-160 overflow-x-auto">
                    <table className="w-full text-left text-sm tabular-nums">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th scope="col" className="py-2 pr-4 font-medium">
                            {foodLabel ? "Wartość odżywcza" : "Składnik"}
                          </th>
                          <th scope="col" className="py-2 pl-4 text-right font-medium">
                            {foodLabel ? `W ${foodLabel.basis}` : "Dawka na porcję"}
                          </th>
                          {showRws && (
                            <th scope="col" className="w-20 py-2 pl-4 text-right font-medium">
                              %
                              <abbr title="Referencyjna wartość spożycia" className="no-underline">
                                RWS
                              </abbr>
                              {tableHasRws && <span aria-hidden>*</span>}
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {tableRows.map((row) => (
                          <tr key={row.name} className="border-b border-border/60 last:border-0">
                            <th
                              scope="row"
                              className={`py-2 pr-4 font-normal ${/^w tym/i.test(row.name) ? "pl-4 text-muted-foreground" : "text-foreground"}`}
                            >
                              {(() => {
                                const slug = findIngredientSlug(row.name, ingredientIndex);
                                return slug ? (
                                  <Link
                                    href={`/skladniki/${slug}`}
                                    className="underline decoration-border underline-offset-2 hover:text-primary hover:decoration-primary"
                                  >
                                    {row.name}
                                  </Link>
                                ) : (
                                  row.name
                                );
                              })()}
                            </th>
                            <td className="whitespace-nowrap py-2 pl-4 text-right text-foreground">
                              {row.amount}
                            </td>
                            {showRws && (
                              <td className="whitespace-nowrap py-2 pl-4 text-right text-muted-foreground">
                                {row.rws ?? "—"}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {tableHasRws && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        * %RWS – procent referencyjnej wartości spożycia
                      </p>
                    )}
                    {foodLabel?.notes.map((note) => (
                      <p key={note} className="mt-2 text-xs text-muted-foreground">
                        {note}
                      </p>
                    ))}
                  </div>
                )}

                {hasAllergenInfo && (
                  <div className="mt-4 space-y-1 text-sm text-muted-foreground">
                    {allergenInfo?.contains && allergenInfo.contains.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">Zawiera:</span>{" "}
                        {allergenInfo.contains.join(", ")}
                      </p>
                    )}
                    {allergenInfo?.mayContain && allergenInfo.mayContain.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">
                          Może zawierać śladowe ilości:
                        </span>{" "}
                        {allergenInfo.mayContain.join(", ")}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}

            {product.usageInstructionsPl && (
              <section id="sposob-uzycia" className="scroll-mt-28 lg:scroll-mt-44">
                <SectionHeading size="page" title="Sposób użycia" />
                <p className="mt-3 text-sm text-muted-foreground">{product.usageInstructionsPl}</p>
              </section>
            )}

            {product.storageInfo && (
              <section>
                <SectionHeading size="page" title="Przechowywanie" />
                <p className="mt-3 text-sm text-muted-foreground">{product.storageInfo}</p>
              </section>
            )}

            {((healthWarnings && healthWarnings.length > 0) || product.contraindicationsPl) && (
              <section className="rounded-2xl bg-secondary/60 p-5">
                <h2 className="text-sm font-semibold text-foreground">Ważne informacje</h2>
                {healthWarnings && healthWarnings.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {healthWarnings.map((warning) => (
                      <li key={warning} className="text-xs text-muted-foreground">
                        {warning}
                      </li>
                    ))}
                  </ul>
                )}
                {product.contraindicationsPl && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Przeciwwskazania:</span>{" "}
                    {product.contraindicationsPl}
                  </p>
                )}
              </section>
            )}

            {product.responsibleEntity && (
              <p className="text-xs text-muted-foreground">
                Podmiot odpowiedzialny: {product.responsibleEntity}
              </p>
            )}

            {manufacturer && (
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  Producent: {[manufacturer.name, manufacturer.address].filter(Boolean).join(", ")}
                </p>
                {manufacturer.contact && (
                  <p>
                    Kontakt z producentem:{" "}
                    {manufacturerHref ? (
                      <a href={manufacturerHref} className="underline hover:text-foreground">
                        {manufacturer.contact}
                      </a>
                    ) : (
                      manufacturer.contact
                    )}
                  </p>
                )}
                {manufacturer.euResponsiblePerson && (
                  <p>Osoba odpowiedzialna w UE: {manufacturer.euResponsiblePerson}</p>
                )}
              </div>
            )}

            <ProductReviews {...reviews} />
          </div>
        </div>

        {recipes.length > 0 && (
          <section className="mt-16">
            <SectionHeading size="page" title="Przepisy z tym produktem" className="mb-6" />
            <ul className="grid gap-4 sm:grid-cols-3">
              {recipes.map((r) => (
                <li key={r.slug}>
                  <RecipeCard recipe={r} headingLevel={3} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-16">
            <SectionHeading size="page" title="Podobne produkty" className="mb-6" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} headingLevel={3} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
