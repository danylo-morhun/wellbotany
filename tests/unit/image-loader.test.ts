import { describe, expect, it } from "vitest";
import { merchantImageUrl, publicImageUrl, recipeImageUrls } from "@/lib/image-loader";

const CLD = "https://res.cloudinary.com/mziv7pqu/image/upload";
const MEDIA = "https://wellbotany.pl/media";
const V = "https://wellbotany.pl/media-v";

describe("merchantImageUrl", () => {
  it("serves the merchant rendition of media and old Cloudinary URLs", () => {
    expect(merchantImageUrl(`${MEDIA}/products/abc.png`)).toBe(`${V}/merchant/products/abc.png`);
    expect(merchantImageUrl(`${CLD}/v17/products/abc.png`)).toBe(`${V}/merchant/products/abc.png`);
  });

  it("crops the swatch and shade number off Sanotint hair colours", () => {
    const sanotint = (ean: string) => merchantImageUrl(`${MEDIA}/products/sanotint/${ean}.jpg`);
    for (const ean of ["8021685010018", "8021685010506", "8021685200013", "8021685300256"])
      expect(sanotint(ean)).toContain("/merchant-shade/");
    // Shampoo, mask, lightening kit: plain packshots
    for (const ean of ["8021685012951", "8021685015815", "8021685010490"])
      expect(sanotint(ean)).toContain("/merchant/");
  });

  it("leaves local and foreign images alone", () => {
    expect(merchantImageUrl("/og-image.jpg")).toBe("/og-image.jpg");
    expect(merchantImageUrl("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });
});

describe("publicImageUrl", () => {
  it("drops a stored transformation and the version", () => {
    expect(publicImageUrl(`${CLD}/f_auto,q_auto/v17/migrated/products/x.avif`)).toBe(
      `${V}/jpg/migrated/products/x.avif`,
    );
  });

  it("leaves local assets alone", () => {
    expect(publicImageUrl("/og-image.jpg")).toBe("/og-image.jpg");
  });
});

describe("recipeImageUrls", () => {
  it("gives the three ratios Google asks for", () => {
    expect(recipeImageUrls(`${MEDIA}/uploads/recipes/a-1234abcd.jpg`)).toEqual([
      `${V}/r1x1/uploads/recipes/a-1234abcd.jpg`,
      `${V}/r4x3/uploads/recipes/a-1234abcd.jpg`,
      `${V}/r16x9/uploads/recipes/a-1234abcd.jpg`,
    ]);
  });

  it("keeps a foreign image as the only one", () => {
    expect(recipeImageUrls("https://example.com/a.jpg")).toEqual(["https://example.com/a.jpg"]);
  });
});
