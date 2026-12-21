import type { Metadata } from "next";
import { publicImageUrl, recipeImageUrls } from "@/lib/image-loader";
import { SOCIAL_LINKS } from "@/lib/seller";

/** Default meta description: the home page's and every page without its own. */
export const SITE_DESCRIPTION =
  "Suplementy diety, zioła i zdrowa żywność: czekolady, ciastka, przekąski, kawa i herbata. Pełny skład przy każdym produkcie. Wysyłka w ciągu 2 dni roboczych.";

export const DEFAULT_OG_IMAGE = {
  url: "/og-image.jpg",
  width: 1200,
  height: 630,
  alt: "Well Botany — suplementy diety, zioła i zdrowa żywność",
};

type PageOpenGraph = {
  type?: "website" | "article";
  /** Only when it should differ from the page <title>; Next fills it in otherwise */
  title?: string;
  description?: string;
  images?: { url: string; width?: number; height?: number; alt?: string }[];
};

/**
 * Canonical + Open Graph for a public page. og:url always equals the
 * canonical. A page's `openGraph` replaces the layout's whole object (Next
 * merges metadata one key deep), so the shared fields and the default image
 * live here. og:title and og:description are left out unless passed: Next
 * then fills them from the page's own title and description.
 */
export function pageSeo(
  canonical: string,
  og: PageOpenGraph = {},
): Pick<Metadata, "alternates" | "openGraph"> {
  return {
    alternates: { canonical },
    openGraph: {
      type: og.type ?? "website",
      locale: "pl_PL",
      siteName: "Well Botany",
      url: canonical,
      ...(og.title && { title: og.title }),
      ...(og.description && { description: og.description }),
      images: og.images ?? [DEFAULT_OG_IMAGE],
    },
  };
}

/**
 * JSON.stringify output can contain "</script>" if a field holds that literal
 * string (e.g. supplier-imported product name/description) — escaping "<"
 * prevents it from closing the script tag early and injecting markup.
 */
export function toJsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const SITE_TITLE_SUFFIX = " | Well Botany"; // root layout title.template
const MAX_TITLE_LENGTH = 60;

/**
 * Page title that keeps the site suffix only while the whole title fits in
 * ~60 chars (Google truncates beyond that). Strips a suffix already typed
 * into a stored meta title so it never shows twice.
 */
export function buildPageTitle(title: string): string | { absolute: string } {
  const clean = title.replace(/\s*[|–—-]\s*Well Botany\s*$/i, "").trim();
  return clean.length + SITE_TITLE_SUFFIX.length <= MAX_TITLE_LENGTH ? clean : { absolute: clean };
}

// Every listing query param except `strona` — see buildCatalogUrl
const LISTING_FILTER_PARAMS = [
  "kategoria",
  "marka",
  "tagi",
  "cenaMin",
  "cenaMax",
  "szukaj",
  "promocje",
  "nowosci",
  "polecane",
  "dostepne",
  "sortuj",
];

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Indexing rules for a product listing (katalog, kategoria, marka): each
 * page of the plain listing is its own canonical (pointing page 2+ at page 1
 * tells Google to drop the products only linked from later pages); any
 * filter, sort or search combination is a near-duplicate → noindex, follow.
 */
export function buildListingSeo(path: string, searchParams: SearchParams) {
  const page = Math.max(1, Math.floor(Number(searchParams.strona)) || 1);
  const filtered = LISTING_FILTER_PARAMS.some((key) => searchParams[key] !== undefined);
  return {
    page,
    canonical: page > 1 ? `${path}?strona=${page}` : path,
    noindex: filtered,
    titleSuffix: page > 1 ? ` – strona ${page}` : "",
  };
}

export type BreadcrumbItem = {
  name: string;
  href: string;
};

const SHOP_ADDRESS = {
  "@type": "PostalAddress",
  streetAddress: "ul. Polna 102",
  postalCode: "62-800",
  addressLocality: "Kalisz",
  addressCountry: "PL",
};

function organizationId(siteUrl: string) {
  return `${siteUrl}/#organization`;
}

export function buildOrganizationJsonLd() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": organizationId(siteUrl),
    name: "Well Botany",
    legalName: "Zielarnia Kaliska II Sp. z o.o.",
    url: siteUrl,
    logo: `${siteUrl}/branding/logo-horizontal.svg`,
    sameAs: SOCIAL_LINKS.map((social) => social.href),
    email: "kontakt@wellbotany.pl",
    telephone: "+48797771703",
    vatID: "PL6182203142",
    taxID: "6182203142",
    address: SHOP_ADDRESS,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: "kontakt@wellbotany.pl",
      telephone: "+48797771703",
      availableLanguage: "pl",
      hoursAvailable: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          opens: "09:00",
          closes: "18:00",
        },
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: "Saturday",
          opens: "09:00",
          closes: "14:00",
        },
      ],
    },
    hasMerchantReturnPolicy: buildReturnPolicy(),
  };
}

/* Shipping, returns and company data below are mirrored in Google Merchant
 * Center (shipping settings, return policy, business info) — keep them in sync. */

/** 14-day withdrawal right (ustawa o prawach konsumenta), return by mail at the buyer's cost. */
function buildReturnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "PL",
    returnPolicyCountry: "PL",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 14,
    returnMethod: "https://schema.org/ReturnByMail",
    // The buyer pays the actual postage; ReturnShippingFees would need a fixed
    // returnShippingFeesAmount, which we don't have.
    returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  };
}

/**
 * Cheapest paid delivery option, free from the shop's free shipping
 * threshold; ships within 2 business days, 1–2 days in transit.
 */
function buildShippingDetails(
  pricePln: number,
  cheapestShippingPln: number,
  freeShippingThresholdPln: number | null,
) {
  const free = freeShippingThresholdPln !== null && pricePln >= freeShippingThresholdPln;
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: free ? "0.00" : (cheapestShippingPln / 100).toFixed(2),
      currency: "PLN",
    },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "PL" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 2, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
    },
  };
}

export function buildWebsiteJsonLd() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: "Well Botany",
    // Google's site name falls back to these, in order, before showing the bare domain
    alternateName: ["WellBotany", "wellbotany.pl"],
    url: siteUrl,
    publisher: { "@id": organizationId(siteUrl) },
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/katalog?szukaj={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

/** Guide/glossary page. Author = the shop: posts have no named author yet, only an optional reviewer. */
export function buildArticleJsonLd(article: {
  headline: string;
  description: string;
  path: string;
  datePublished: Date;
  dateModified: Date;
  image?: string | null;
  reviewedBy?: string | null;
}) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  const url = `${siteUrl}${article.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.headline,
    description: article.description,
    // A declared node, not a bare URL: validators read a bare URL here as an @id nothing defines
    mainEntityOfPage: { "@type": "WebPage", "@id": url, url },
    datePublished: article.datePublished.toISOString(),
    dateModified: article.dateModified.toISOString(),
    inLanguage: "pl-PL",
    author: { "@id": organizationId(siteUrl) },
    publisher: { "@id": organizationId(siteUrl) },
    // Google wants an image on every Article; the share image stands in for a missing cover
    image: article.image ? publicImageUrl(article.image) : `${siteUrl}${DEFAULT_OG_IMAGE.url}`,
    ...(article.reviewedBy && {
      reviewedBy: { "@type": "Person", name: article.reviewedBy },
    }),
  };
}

/** ISO 8601 duration for schema.org ("PT15M") */
function isoMinutes(minutes: number) {
  return `PT${minutes}M`;
}

export function buildRecipeJsonLd(recipe: {
  name: string;
  description: string;
  path: string;
  images: string[];
  datePublished: Date;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  recipeYield?: string | null;
  ingredients: string[];
  steps: string[];
  category?: string;
  keywords?: string[];
}) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  const url = `${siteUrl}${recipe.path}`;
  const prep = recipe.prepMinutes ?? 0;
  const cook = recipe.cookMinutes ?? 0;
  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.name,
    description: recipe.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url, url },
    image: recipe.images.flatMap((src) => recipeImageUrls(src)),
    datePublished: recipe.datePublished.toISOString(),
    inLanguage: "pl-PL",
    author: { "@id": organizationId(siteUrl) },
    publisher: { "@id": organizationId(siteUrl) },
    ...(recipe.prepMinutes != null && { prepTime: isoMinutes(prep) }),
    ...(recipe.cookMinutes != null && { cookTime: isoMinutes(cook) }),
    ...(prep + cook > 0 && { totalTime: isoMinutes(prep + cook) }),
    ...(recipe.recipeYield && { recipeYield: recipe.recipeYield }),
    ...(recipe.category && { recipeCategory: recipe.category }),
    ...(recipe.keywords?.length && { keywords: recipe.keywords.join(", ") }),
    recipeIngredient: recipe.ingredients,
    recipeInstructions: recipe.steps.map((text, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      text,
      url: `${url}#krok-${i + 1}`,
    })),
  };
}

export function buildFaqJsonLd(items: Array<{ q: string; a: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.href, siteUrl).toString(),
    })),
  };
}

export function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type JsonLdVariant = {
  id: string;
  sku: string;
  ean: string | null;
  optionValue: string | null;
  pricePln: number;
  stock: number;
  trackStock: boolean;
  isUnavailable: boolean;
  isDefault: boolean;
};

/**
 * Google rejects SKUs with whitespace or over 50 characters (some imported
 * SKUs are "BRAND-<product name>"); the variant id is what the Merchant feed
 * uses as g:id, so it stands in for those.
 */
function merchantSku(v: JsonLdVariant): string {
  return /^\S{1,50}$/.test(v.sku) ? v.sku : v.id;
}

/**
 * Product structured data. One variant → a Product with one Offer; several
 * (pack sizes) → a ProductGroup with a Product + Offer + GTIN per variant,
 * each pointing at its own `?wariant=` URL — Google's merchant listings
 * need a real Offer per purchasable item, not an AggregateOffer.
 */
export function buildProductJsonLd(product: {
  name: string;
  description?: string | null;
  images: { url: string; variantId: string | null }[];
  brandName?: string | null;
  variants: JsonLdVariant[];
  slug: string;
  freeShippingThresholdPln: number | null;
  /** Grosz; null = no paid delivery offered, shipping details are left out */
  cheapestShippingPln: number | null;
  reviews?: {
    average: number | null;
    count: number;
    items: { authorName: string; rating: number; content: string; createdAt: Date }[];
  };
  /** Shop-wide pause: every offer is out of stock */
  ordersPaused?: boolean;
}) {
  if (product.variants.length === 0) return null;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  const url = `${siteUrl}/produkt/${product.slug}`;
  const description = product.description
    ? stripHtml(product.description).slice(0, 5000)
    : undefined;
  const brand = product.brandName ? { "@type": "Brand", name: product.brandName } : undefined;
  const sharedImages = product.images
    .filter((i) => i.variantId === null)
    .map((i) => publicImageUrl(i.url));
  // Only real, approved reviews — never an empty or invented rating
  const reviewData =
    product.reviews && product.reviews.count > 0 && product.reviews.average
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.reviews.average.toFixed(1),
            reviewCount: product.reviews.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: product.reviews.items.slice(0, 5).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.authorName },
            datePublished: r.createdAt.toISOString().slice(0, 10),
            reviewBody: r.content,
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
          })),
        }
      : {};

  const variantProduct = (v: JsonLdVariant, variantUrl: string) => {
    const own = product.images
      .filter((i) => i.variantId === v.id)
      .map((i) => publicImageUrl(i.url));
    return {
      "@type": "Product",
      name:
        v.optionValue && product.variants.length > 1
          ? `${product.name} – ${v.optionValue}`
          : product.name,
      sku: merchantSku(v),
      ...(v.optionValue && product.variants.length > 1 && { size: v.optionValue }),
      ...(description && { description }),
      ...(v.ean && { gtin: v.ean }),
      image:
        own.length > 0
          ? own
          : sharedImages.length > 0
            ? sharedImages
            : product.images.map((i) => publicImageUrl(i.url)),
      offers: {
        "@type": "Offer",
        url: variantUrl,
        priceCurrency: "PLN",
        price: (v.pricePln / 100).toFixed(2),
        itemCondition: "https://schema.org/NewCondition",
        // Without stock tracking the item is orderable regardless of the count
        availability:
          !product.ordersPaused && !v.isUnavailable && (!v.trackStock || v.stock > 0)
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        ...(product.cheapestShippingPln !== null && {
          shippingDetails: buildShippingDetails(
            v.pricePln,
            product.cheapestShippingPln,
            product.freeShippingThresholdPln,
          ),
        }),
        hasMerchantReturnPolicy: buildReturnPolicy(),
      },
    };
  };

  if (product.variants.length === 1) {
    return {
      "@context": "https://schema.org",
      ...variantProduct(product.variants[0], url),
      description,
      url,
      ...(brand && { brand }),
      ...reviewData,
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: product.name,
    description,
    url,
    productGroupID: product.slug,
    variesBy: ["https://schema.org/size"],
    ...(brand && { brand }),
    ...reviewData,
    hasVariant: product.variants.map((v) => ({
      ...variantProduct(v, `${url}?wariant=${v.id}`),
      ...(brand && { brand }),
    })),
  };
}
