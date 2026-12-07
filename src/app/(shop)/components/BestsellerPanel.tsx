import type { ProductListItem } from "@/features/catalog/actions";
import { ProductCard } from "@/features/catalog/components/ProductCard";

// Three rows of two on phones; desktop shows both rows of four
const MOBILE_LIMIT = 6;

/** One tab's cards. Eight cards: two rows on desktop, six on phones. */
export function BestsellerPanel({
  products,
  eagerCount = 0,
}: {
  products: ProductListItem[];
  /** First visible row: eager-load its images */
  eagerCount?: number;
}) {
  return (
    // Cards are direct grid items so every card in the row stretches to one height
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 lg:gap-5">
      {products.map((p, i) => (
        // `contents` keeps each card a grid item, so a row stretches to one height
        <div key={p.id} className={i >= MOBILE_LIMIT ? "contents max-md:hidden" : "contents"}>
          <ProductCard
            product={p}
            // No preload: on phones the row is below the hero, whose packshot is the LCP
            eager={i < eagerCount}
            headingLevel={3}
          />
        </div>
      ))}
    </div>
  );
}
