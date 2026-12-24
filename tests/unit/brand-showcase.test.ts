import { describe, expect, it } from "vitest";
import { pickShowcase, sellsSupplements } from "@/features/catalog/lib/brand-showcase";

const p = (id: number, categoryId: string | null) => ({ id, categoryId });

describe("pickShowcase", () => {
  it("takes different categories first, then fills up in order", () => {
    const products = [p(1, "a"), p(2, "a"), p(3, "b"), p(4, "a")];
    expect(pickShowcase(products, 3).map((x) => x.id)).toEqual([1, 3, 2]);
    expect(pickShowcase(products, 1).map((x) => x.id)).toEqual([1]);
    expect(pickShowcase([], 3)).toEqual([]);
  });
});

describe("sellsSupplements", () => {
  it("counts the brand's lines too", () => {
    const some = { products: [{ id: "1" }] };
    const none = { products: [] };
    expect(sellsSupplements({ ...some, subBrands: [] })).toBe(true);
    expect(sellsSupplements({ ...none, subBrands: [none, some] })).toBe(true);
    expect(sellsSupplements({ ...none, subBrands: [none] })).toBe(false);
  });
});
