import { describe, expect, it } from "vitest";
import { buildProductJsonLd } from "@/lib/seo";

const variant = (id: string, sku: string, optionValue: string | null) => ({
  id,
  sku,
  ean: null,
  optionValue,
  pricePln: 4990,
  stock: 5,
  trackStock: true,
  isUnavailable: false,
  isDefault: id === "v1",
});

const product = (variants: ReturnType<typeof variant>[]) =>
  buildProductJsonLd({
    name: "Cykoria",
    description: "<p>Opis</p>",
    images: [{ url: "c.jpg", variantId: null }],
    variants,
    slug: "cykoria",
    freeShippingThresholdPln: 20000,
    cheapestShippingPln: 1199,
  }) as Record<string, unknown>;

// Google merchant listings: https://developers.google.com/search/docs/appearance/structured-data/merchant-listing
describe("buildProductJsonLd merchant listing fields", () => {
  it("gives each variant its size and description", () => {
    const group = product([variant("v1", "C-250", "250 g"), variant("v2", "C-500", "500 g")]);
    const [a, b] = group.hasVariant as Record<string, unknown>[];
    expect(group.variesBy).toEqual(["https://schema.org/size"]);
    expect([a.size, b.size]).toEqual(["250 g", "500 g"]);
    expect(a.description).toBe("Opis");
  });

  it("swaps SKUs Google rejects for the variant id", () => {
    const single = product([variant("v1", "YANGO-Cukier z kwiatów – 140 g", null)]);
    expect(single.sku).toBe("v1");
    expect(single.size).toBeUndefined();
    expect(product([variant("v1", "x".repeat(51), null)]).sku).toBe("v1");
    expect(product([variant("v1", "5900672155181", null)]).sku).toBe("5900672155181");
  });

  it("marks a variant the admin set unavailable as out of stock", () => {
    const single = product([{ ...variant("v1", "C", null), isUnavailable: true }]);
    expect((single.offers as Record<string, unknown>).availability).toBe(
      "https://schema.org/OutOfStock",
    );
  });

  it("states that the buyer pays return postage", () => {
    const offers = product([variant("v1", "C", null)]).offers as Record<
      string,
      Record<string, unknown>
    >;
    expect(offers.hasMerchantReturnPolicy.returnFees).toBe(
      "https://schema.org/ReturnFeesCustomerResponsibility",
    );
  });
});
