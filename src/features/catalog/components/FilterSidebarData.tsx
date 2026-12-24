import {
  applyBrandFacetCounts,
  getBrandFacetCounts,
  getBrands,
  getCategories,
  getCategoryFacetCounts,
  getTags,
  resolveCatalogFilters,
} from "../actions";
import { toFacetBrand, toFacetCategory, toFacetTag } from "../lib/filter-facets";
import { FilterSidebar } from "./FilterSidebar";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  categoryOverride?: string;
  brandOverride?: string;
  basePath?: string;
  showCategories?: boolean;
};

/** Resolves category/brand product counts scoped to the currently active filters, then renders `FilterSidebar` — kept in its own component so the per-request facet-count queries stay confined to a Suspense boundary. */
export async function FilterSidebarData({
  searchParams,
  categoryOverride,
  brandOverride,
  basePath,
  showCategories = true,
}: Props) {
  const filters = await resolveCatalogFilters(searchParams, categoryOverride, brandOverride);
  const [categories, brands, tags, categoryCounts, brandCounts] = await Promise.all([
    getCategories(),
    getBrands(),
    getTags(),
    getCategoryFacetCounts(filters),
    getBrandFacetCounts(filters),
  ]);

  const scopedCategories = showCategories
    ? categories.map((c) => toFacetCategory({ ...c, productCount: categoryCounts.get(c.id) ?? 0 }))
    : [];
  // On /marki/[slug] another brand can't be picked: the page is about this one
  const scopedBrands = brandOverride
    ? []
    : applyBrandFacetCounts(brands, brandCounts).map(toFacetBrand);

  return (
    <FilterSidebar
      categories={scopedCategories}
      brands={scopedBrands}
      tags={tags.map(toFacetTag)}
      basePath={basePath}
      impliedCategory={categoryOverride}
      impliedBrand={brandOverride}
    />
  );
}
