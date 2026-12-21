import Image from "next/image";
import Link from "next/link";
import { DiscountBadge } from "@/components/ui/discount-badge";
import { QuickAddButton } from "@/features/cart/components/QuickAddButton";
import { sellableStock } from "@/features/products/lib/availability";
import { formatPrice } from "@/lib/format";
import { discountPercent, omnibusNote, referencePrice } from "@/lib/omnibus";
import { formatUnitPrice, variantPackQuantity } from "@/lib/unit-price";
import type { ProductListItem } from "../actions";
import { resolveDisplayBrand } from "../lib/brand-tree";
import { cardMetaLine } from "../lib/product-facts";

type Props = {
  // servingSize is optional so listings that don't select it still type-check
  product: ProductListItem & { servingSize?: string | null };
  /** Preload + eager: the card can be the page's LCP (top of a listing) */
  priority?: boolean;
  /** Eager at low priority, no preload: near the first screen, but never the LCP */
  eager?: boolean;
  /** h3 inside a page section that already has its own h2 */
  headingLevel?: 2 | 3;
};

export function ProductCard({ product, priority = false, eager = false, headingLevel = 2 }: Props) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const displayBrand = product.brand ? resolveDisplayBrand(product.brand) : null;
  const defaultVariant = product.variants[0];
  const mainImage = product.images[0];
  const isOutOfStock = defaultVariant ? sellableStock(defaultVariant) <= 0 : true;
  const comparePrice = defaultVariant ? referencePrice(defaultVariant) : null;
  const discountPct = defaultVariant ? discountPercent(defaultVariant) : null;
  const hasDiscount = comparePrice != null && discountPct != null;
  const lowestNote = defaultVariant ? omnibusNote(defaultVariant) : null;
  const metaLine = cardMetaLine(product);
  const unitPrice = defaultVariant
    ? formatUnitPrice(
        defaultVariant.pricePln,
        variantPackQuantity(defaultVariant.optionValue, product.netWeight, product.namePl),
      )
    : null;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl bg-card shadow-card transition-[box-shadow,transform] spring hover:-translate-y-0.5 hover:shadow-card-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <Link href={`/produkt/${product.slug}`} className="block">
        <div className="relative aspect-square overflow-hidden bg-card">
          {mainImage ? (
            // Inset, rounded frame: lifestyle photos on colored backdrops read as
            // tiles instead of bleeding next to white packshots
            <span className="absolute inset-4 overflow-hidden rounded-[calc(var(--radius-2xl)-1rem)]">
              <Image
                src={mainImage.url}
                alt={
                  mainImage.altPl ?? [displayBrand?.name, product.namePl].filter(Boolean).join(" ")
                }
                fill
                priority={priority}
                loading={!priority && eager ? "eager" : undefined}
                // Low: React would otherwise preload every eager <img> it renders
                fetchPriority={!priority && eager ? "low" : undefined}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className={`object-contain transition-transform spring group-hover:scale-[1.05] motion-reduce:group-hover:scale-100 ${
                  isOutOfStock ? "grayscale-[60%] opacity-50" : ""
                }`}
              />
            </span>
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <span className="text-sm">Brak zdjęcia</span>
            </div>
          )}

          {!isOutOfStock && hasDiscount && discountPct != null && (
            <DiscountBadge percent={discountPct} variant="corner" />
          )}
          {/* Out of stock is said once, in place of the add button; below the discount corner when both apply */}
          {!isOutOfStock && product.isNewArrival && (
            <span
              className={`absolute left-3 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground ${
                hasDiscount ? "top-11" : "top-3"
              }`}
            >
              Nowość
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 pt-2">
        {displayBrand && (
          <Link
            href={`/marki/${displayBrand.slug}`}
            className="inline-flex min-h-6 items-center self-start text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {displayBrand.name}
          </Link>
        )}

        <Link href={`/produkt/${product.slug}`} className="flex-1">
          <Heading className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
            {product.namePl}
          </Heading>
          {/* Inside the flex-1 link so the price row stays aligned across a grid row */}
          {metaLine && <p className="mt-1 truncate text-xs text-muted-foreground">{metaLine}</p>}
        </Link>

        {product.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {product.tags.slice(0, 2).map(({ tag }) => (
              <span
                key={tag.slug}
                className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
              >
                {tag.namePl}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
          {defaultVariant ? (
            <>
              <span className="text-base font-bold text-foreground">
                {formatPrice(defaultVariant.pricePln)}
              </span>
              {hasDiscount && comparePrice != null && (
                <span className="text-sm text-muted-foreground line-through">
                  {formatPrice(comparePrice)}
                </span>
              )}
            </>
          ) : (
            <span className="text-sm text-muted-foreground">Cena niedostępna</span>
          )}
        </div>
        {unitPrice && <p className="mt-0.5 text-xs text-muted-foreground">{unitPrice}</p>}
        {hasDiscount && lowestNote && (
          <p className="mt-0.5 text-xs text-muted-foreground">{lowestNote}</p>
        )}

        {defaultVariant && (
          <div className="mt-3">
            {isOutOfStock ? (
              <span className="flex w-full items-center justify-center rounded-full bg-muted px-3 py-2.5 text-sm font-medium text-muted-foreground">
                Niedostępny
              </span>
            ) : (
              <QuickAddButton variantId={defaultVariant.id} />
            )}
          </div>
        )}
      </div>
    </article>
  );
}
