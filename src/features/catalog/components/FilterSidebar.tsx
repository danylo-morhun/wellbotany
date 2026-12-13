"use client";

import { Check, ChevronRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import type { FacetBrand, FacetCategory, FacetTag } from "../lib/filter-facets";
import { SearchInput } from "./SearchInput";

type Props = {
  categories: FacetCategory[];
  brands: FacetBrand[];
  tags: FacetTag[];
  basePath?: string;
  /** Category implied by the current route (e.g. `/kategoria/sport`) but not present in the URL's query string — shown as checked, and included when toggling other categories. */
  impliedCategory?: string;
  /** Brand implied by the current route (e.g. `/marki/bicaps`) but not present in the URL's query string — shown as checked, and included when toggling other brands. */
  impliedBrand?: string;
  /** In the mobile drawer the sheet already titles it "Filtry" */
  inDrawer?: boolean;
};

/** Stable partition, not a full re-sort — options with zero matches under the active filters sink to the end so the list doesn't visibly reshuffle on every toggle. */
function withZeroCountsLast<T>(items: T[], count: (item: T) => number): T[] {
  return [...items].sort((a, b) => (count(a) === 0 ? 1 : 0) - (count(b) === 0 ? 1 : 0));
}

const categoryCount = (c: FacetCategory) => c.productCount;
const brandCount = (b: { _count: { products: number } }) => b._count.products;

function CheckboxRow({
  id,
  checked,
  onChange,
  label,
  count,
  locked = false,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  count?: number;
  /** The page itself is this filter (e.g. the category being browsed): shown checked, can't be unchecked */
  locked?: boolean;
}) {
  // Picking an option with no matches would only produce an empty list; a selected one stays clickable so it can be cleared
  const disabled = locked || (count === 0 && !checked);
  return (
    <label
      htmlFor={id}
      className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
        locked
          ? "cursor-default font-medium text-foreground"
          : disabled
            ? "cursor-default text-muted-foreground"
            : "cursor-pointer text-foreground hover:bg-muted"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          disabled={disabled}
          className={locked ? "disabled:opacity-100" : undefined}
        />
        <span className="min-w-0 break-words">{label}</span>
        {locked && <span className="sr-only"> (filtr tej strony)</span>}
      </span>
      {count !== undefined && (
        <span className="shrink-0 text-xs text-muted-foreground">{count}</span>
      )}
    </label>
  );
}

export function FilterSidebar({
  categories,
  brands,
  tags,
  basePath = "/katalog",
  impliedCategory,
  impliedBrand,
  inDrawer = false,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [priceMin, setPriceMin] = useState(searchParams.get("cenaMin") ?? "");
  const [priceMax, setPriceMax] = useState(searchParams.get("cenaMax") ?? "");

  useEffect(() => {
    setPriceMin(searchParams.get("cenaMin") ?? "");
    setPriceMax(searchParams.get("cenaMax") ?? "");
  }, [searchParams]);

  const CATEGORY_PREVIEW_COUNT = 8;

  const getActiveList = useCallback(
    (paramKey: string): string[] => {
      const fromUrl = searchParams.get(paramKey)?.split(",").filter(Boolean);
      if (fromUrl) return fromUrl;
      if (paramKey === "kategoria" && impliedCategory) return [impliedCategory];
      if (paramKey === "marka" && impliedBrand) return [impliedBrand];
      return [];
    },
    [searchParams, impliedCategory, impliedBrand],
  );

  const active = {
    category: getActiveList("kategoria"),
    brand: getActiveList("marka"),
    tags: getActiveList("tagi"),
  };

  // A brand with product lines (e.g. Formeds → BICAPS, PRENACAPS) starts
  // collapsed, but auto-expands once it or one of its lines is the active
  // filter — additive (never collapses a group the visitor opened themselves).
  const [expandedBrands, setExpandedBrands] = useState<Set<string>>(new Set());
  useEffect(() => {
    const activeBrandSlugs = getActiveList("marka");
    setExpandedBrands((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const b of brands) {
        const isRelevant =
          activeBrandSlugs.includes(b.slug) ||
          b.subBrands.some((line) => activeBrandSlugs.includes(line.slug));
        if (!next.has(b.id) && isRelevant) {
          next.add(b.id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [brands, getActiveList]);

  const toggleExpandedBrand = useCallback((brandId: string) => {
    setExpandedBrands((prev) => {
      const next = new Set(prev);
      if (next.has(brandId)) next.delete(brandId);
      else next.add(brandId);
      return next;
    });
  }, []);

  const sortedCategories = withZeroCountsLast(categories, categoryCount);
  const sortedBrands = withZeroCountsLast(brands, brandCount);

  const visibleCategories = showAllCategories
    ? sortedCategories
    : sortedCategories.slice(0, CATEGORY_PREVIEW_COUNT);
  const visibleSlugs = new Set(visibleCategories.map((c) => c.slug));
  const pinnedActiveCategories = showAllCategories
    ? []
    : sortedCategories.filter((c) => active.category.includes(c.slug) && !visibleSlugs.has(c.slug));
  const hiddenCategoryCount = sortedCategories.length - visibleCategories.length;

  // Same preview as categories; a brand (or one of its lines) the shopper or the route picked stays visible
  const brandIsActive = (b: (typeof brands)[number]) =>
    b.slug === impliedBrand ||
    active.brand.includes(b.slug) ||
    b.subBrands.some((line) => active.brand.includes(line.slug));
  const visibleBrands = showAllBrands
    ? sortedBrands
    : sortedBrands.filter((b, i) => i < CATEGORY_PREVIEW_COUNT || brandIsActive(b));
  const hiddenBrandCount = sortedBrands.length - visibleBrands.length;

  // Filters push to basePath (/katalog), so the category or brand the route
  // implies has to travel in the query — otherwise picking a brand on
  // /kategoria/mineraly would silently drop the category
  const pushWithImplied = useCallback(
    (params: URLSearchParams) => {
      if (impliedCategory && !params.has("kategoria")) params.set("kategoria", impliedCategory);
      if (impliedBrand && !params.has("marka")) params.set("marka", impliedBrand);
      router.push(`${basePath}?${params.toString()}`, { scroll: false });
    },
    [router, basePath, impliedCategory, impliedBrand],
  );

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      params.delete("strona");
      pushWithImplied(params);
    },
    [searchParams, pushWithImplied],
  );

  const toggleMulti = useCallback(
    (paramKey: string, slug: string) => {
      const current = getActiveList(paramKey);
      const next = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug];
      setParam(paramKey, next.length > 0 ? next.join(",") : null);
    },
    [getActiveList, setParam],
  );

  // A parent brand's slug (e.g. "formeds") already expands server-side to
  // every one of its lines, so a plain `toggleMulti` would never narrow
  // anything: picking one line while the parent is active is a no-op (the
  // parent's implicit "all lines" already covers it). Selecting a line while
  // its parent is active instead *replaces* the parent with just that line;
  // selecting the parent drops any individually-picked siblings, since the
  // parent already supersedes them.
  const toggleBrand = useCallback(
    (slug: string) => {
      const current = getActiveList("marka");
      const parent = brands.find((b) => b.subBrands.some((line) => line.slug === slug));
      if (parent) {
        if (current.includes(parent.slug)) {
          setParam("marka", slug);
          return;
        }
        toggleMulti("marka", slug);
        return;
      }
      const childSlugs = brands.find((b) => b.slug === slug)?.subBrands.map((l) => l.slug) ?? [];
      const next = current.includes(slug)
        ? current.filter((s) => s !== slug)
        : [...current.filter((s) => !childSlugs.includes(s)), slug];
      setParam("marka", next.length > 0 ? next.join(",") : null);
    },
    [brands, getActiveList, setParam, toggleMulti],
  );

  const toggleFlag = useCallback(
    (paramKey: string) => {
      setParam(paramKey, searchParams.get(paramKey) === "1" ? null : "1");
    },
    [searchParams, setParam],
  );

  const applyPriceRange = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (priceMin) params.set("cenaMin", priceMin);
    else params.delete("cenaMin");
    if (priceMax) params.set("cenaMax", priceMax);
    else params.delete("cenaMax");
    params.delete("strona");
    pushWithImplied(params);
  }, [searchParams, priceMin, priceMax, pushWithImplied]);

  // Keeps the category/brand the page is about; clears everything the shopper added
  const clearAll = useCallback(() => {
    pushWithImplied(new URLSearchParams());
  }, [pushWithImplied]);

  const addedList = (key: string, implied?: string) =>
    (searchParams.get(key)?.split(",").filter(Boolean) ?? []).filter((s) => s !== implied);
  const hasActiveFilters =
    addedList("kategoria", impliedCategory).length > 0 ||
    addedList("marka", impliedBrand).length > 0 ||
    active.tags.length > 0 ||
    Boolean(searchParams.get("cenaMin")) ||
    Boolean(searchParams.get("cenaMax")) ||
    searchParams.get("dostepne") === "1" ||
    searchParams.get("promocje") === "1" ||
    searchParams.get("nowosci") === "1" ||
    searchParams.get("polecane") === "1";

  return (
    <aside className="space-y-6">
      <SearchInput />

      <div className="flex items-center justify-between">
        <h2 className={inDrawer ? "sr-only" : "text-sm font-semibold text-foreground"}>Filtry</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Wyczyść
          </button>
        )}
      </div>

      {sortedCategories.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-foreground">Kategoria</p>
          <div className="space-y-1">
            {pinnedActiveCategories.map((cat) => (
              <CheckboxRow
                key={cat.id}
                id={`kategoria-${cat.slug}`}
                checked
                onChange={() => toggleMulti("kategoria", cat.slug)}
                label={cat.namePl}
                count={cat.productCount}
                locked={cat.slug === impliedCategory}
              />
            ))}
            {visibleCategories.map((cat) => (
              <CheckboxRow
                key={cat.id}
                id={`kategoria-${cat.slug}`}
                checked={active.category.includes(cat.slug)}
                onChange={() => toggleMulti("kategoria", cat.slug)}
                label={cat.namePl}
                count={cat.productCount}
                locked={cat.slug === impliedCategory}
              />
            ))}
          </div>
          {(hiddenCategoryCount > 0 || showAllCategories) &&
            sortedCategories.length > CATEGORY_PREVIEW_COUNT && (
              <button
                type="button"
                onClick={() => setShowAllCategories((v) => !v)}
                className="mt-1.5 text-sm font-medium text-primary hover:text-primary-deep"
              >
                {showAllCategories ? "Pokaż mniej" : `Pokaż więcej (${hiddenCategoryCount})`}
              </button>
            )}
        </div>
      )}

      {sortedBrands.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-foreground">Marka</p>
          <div className="space-y-1">
            {visibleBrands.map((brand) => {
              const hasLines = brand.subBrands.length > 0;
              const isExpanded = expandedBrands.has(brand.id);
              return (
                <div key={brand.id}>
                  <div className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <CheckboxRow
                        id={`marka-${brand.slug}`}
                        checked={active.brand.includes(brand.slug)}
                        onChange={() => toggleBrand(brand.slug)}
                        label={brand.name}
                        count={brand._count.products}
                        locked={brand.slug === impliedBrand}
                      />
                    </div>
                    {hasLines && (
                      <button
                        type="button"
                        onClick={() => toggleExpandedBrand(brand.id)}
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded ? `Zwiń linie ${brand.name}` : `Rozwiń linie ${brand.name}`
                        }
                        className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <ChevronRight
                          className={`size-4 transition-transform spring-snappy motion-reduce:transition-none ${
                            isExpanded ? "rotate-90" : ""
                          }`}
                        />
                      </button>
                    )}
                  </div>
                  {hasLines && isExpanded && (
                    <div className="mt-1 ml-4 space-y-1 border-border/60 border-l pl-2">
                      {withZeroCountsLast(brand.subBrands, brandCount).map((line) => (
                        <CheckboxRow
                          key={line.id}
                          id={`marka-${line.slug}`}
                          checked={active.brand.includes(line.slug)}
                          onChange={() => toggleBrand(line.slug)}
                          label={line.name}
                          count={line._count.products}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {(hiddenBrandCount > 0 || showAllBrands) &&
            sortedBrands.length > CATEGORY_PREVIEW_COUNT && (
              <button
                type="button"
                onClick={() => setShowAllBrands((v) => !v)}
                className="mt-1.5 text-sm font-medium text-primary hover:text-primary-deep"
              >
                {showAllBrands ? "Pokaż mniej" : `Pokaż więcej (${hiddenBrandCount})`}
              </button>
            )}
        </div>
      )}

      <div>
        <p className="mb-2 text-sm font-semibold text-foreground">Cena</p>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <label htmlFor="cena-min" className="sr-only">
              Cena od
            </label>
            <input
              id="cena-min"
              type="number"
              min={0}
              inputMode="decimal"
              placeholder="od"
              value={priceMin}
              onChange={(e) => setPriceMin(e.target.value)}
              onBlur={applyPriceRange}
              onKeyDown={(e) => e.key === "Enter" && applyPriceRange()}
              className="w-full rounded-md border border-input bg-background py-1.5 pl-2 pr-7 text-sm text-foreground placeholder:text-muted-foreground [appearance:textfield] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring/50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              zł
            </span>
          </div>
          <span className="shrink-0 text-sm text-muted-foreground">–</span>
          <div className="relative flex-1">
            <label htmlFor="cena-max" className="sr-only">
              Cena do
            </label>
            <input
              id="cena-max"
              type="number"
              min={0}
              inputMode="decimal"
              placeholder="do"
              value={priceMax}
              onChange={(e) => setPriceMax(e.target.value)}
              onBlur={applyPriceRange}
              onKeyDown={(e) => e.key === "Enter" && applyPriceRange()}
              className="w-full rounded-md border border-input bg-background py-1.5 pl-2 pr-7 text-sm text-foreground placeholder:text-muted-foreground [appearance:textfield] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring/50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              zł
            </span>
          </div>
        </div>
        {(priceMin || priceMax) && (
          <button
            type="button"
            onClick={applyPriceRange}
            className="mt-1.5 text-sm font-medium text-primary hover:text-primary-deep"
          >
            Zastosuj
          </button>
        )}
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-foreground">Dostępność</p>
        <CheckboxRow
          id="dostepne"
          checked={searchParams.get("dostepne") === "1"}
          onChange={() => toggleFlag("dostepne")}
          label="Tylko dostępne"
        />
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-foreground">Wyróżnione</p>
        <div className="space-y-1">
          <CheckboxRow
            id="promocje"
            checked={searchParams.get("promocje") === "1"}
            onChange={() => toggleFlag("promocje")}
            label="Promocje"
          />
          <CheckboxRow
            id="nowosci"
            checked={searchParams.get("nowosci") === "1"}
            onChange={() => toggleFlag("nowosci")}
            label="Nowości"
          />
          <CheckboxRow
            id="polecane"
            checked={searchParams.get("polecane") === "1"}
            onChange={() => toggleFlag("polecane")}
            label="Polecane"
          />
        </div>
      </div>

      {tags.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-foreground">Cechy</p>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const isActive = active.tags.includes(tag.slug);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleMulti("tagi", tag.slug)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-secondary font-semibold text-primary-ink ring-1 ring-primary"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {isActive && <Check className="size-3" aria-hidden />}
                  {tag.namePl}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
