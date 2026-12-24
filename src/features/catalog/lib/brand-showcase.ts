/** First one product per category, in the given order; then the rest, until `count` is reached. */
export function pickShowcase<T extends { categoryId: string | null }>(
  products: T[],
  count: number,
): T[] {
  const seen = new Set<string | null>();
  const first: T[] = [];
  const rest: T[] = [];
  for (const p of products) {
    (seen.has(p.categoryId) ? rest : first).push(p);
    seen.add(p.categoryId);
  }
  return [...first, ...rest].slice(0, count);
}

type WithSupplement = { products: unknown[] };

/** A manufacturer like Formeds holds no products of its own: its lines count too. */
export function sellsSupplements(brand: WithSupplement & { subBrands: WithSupplement[] }): boolean {
  return [brand, ...brand.subBrands].some((b) => b.products.length > 0);
}
