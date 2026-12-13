import { sectionTitleClass } from "@/components/SectionHeading";
import type { ProductListItem } from "@/features/catalog/actions";
import { loadBestsellerTab } from "../home-tab-action";
import { BestsellerPanel } from "./BestsellerPanel";
import { HomeTabs } from "./HomeTabs";

type Props = {
  tabs: { id: string; label: string; href: string; products: ProductListItem[] }[];
  /** First shelf on the page: the H1 above already names it, so the h2 is for screen readers */
  lead?: boolean;
};

/** Product shelf switched by tab (Polecane, Zdrowa żywność, the biggest needs).
 * Only the first tab is in the page; the others load on hover/focus/click
 * (loadBestsellerTab), so their cards don't weigh on every homepage load. */
export function BestsellerTabs({ tabs, lead = false }: Props) {
  if (tabs.length === 0) return null;

  return (
    <section aria-labelledby="featured-h" className="space-y-4">
      <h2 id="featured-h" className={lead ? "sr-only" : sectionTitleClass}>
        Polecane produkty
      </h2>
      <HomeTabs
        label="Polecane produkty"
        loadPanel={loadBestsellerTab}
        tabs={tabs.map((tab, tabIndex) => ({
          id: tab.id,
          label: tab.label,
          link: { href: tab.href, label: "Zobacz wszystkie" },
          panel:
            tabIndex === 0 ? (
              <BestsellerPanel products={tab.products} eagerCount={lead ? 4 : 2} />
            ) : undefined,
        }))}
      />
    </section>
  );
}
