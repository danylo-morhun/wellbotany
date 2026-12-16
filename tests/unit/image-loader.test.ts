import { beforeAll, describe, expect, it, vi } from "vitest";

let publicImageUrl: (src: string, width?: number) => string;
let merchantImageUrl: (src: string) => string;

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");
  ({ publicImageUrl, merchantImageUrl } = await import("@/lib/image-loader"));
});

describe("merchantImageUrl", () => {
  it("pads images under 500 px to a white square, limits the rest", () => {
    expect(
      merchantImageUrl("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v17/abc.png"),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/if_w_lt_500_or_h_lt_500/c_pad,w_800,h_800,b_white/if_else/c_limit,w_1200/if_end/f_jpg,q_auto/v17/abc.png",
    );
  });

  it("crops the swatch and shade number off Sanotint hair colours", () => {
    const sanotint = (ean: string) =>
      merchantImageUrl(
        `https://res.cloudinary.com/demo/image/upload/v1/products/sanotint/${ean}.jpg`,
      );
    for (const ean of ["8021685010018", "8021685010506", "8021685200013", "8021685300256"])
      expect(sanotint(ean)).toContain("/c_crop,g_south,w_1.0,h_0.56/");
    // Shampoo, mask, lightening kit: plain packshots
    for (const ean of ["8021685012951", "8021685015815", "8021685010490"])
      expect(sanotint(ean)).not.toContain("c_crop");
  });

  it("leaves local assets alone", () => {
    expect(merchantImageUrl("/og-image.jpg")).toBe("/og-image.jpg");
  });
});

describe("publicImageUrl", () => {
  it("replaces a stored transformation instead of chaining after it", () => {
    expect(
      publicImageUrl("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v17/abc.avif"),
    ).toBe("https://res.cloudinary.com/demo/image/upload/f_jpg,q_auto,c_limit,w_1200/v17/abc.avif");
  });

  it("keeps folders in the public id", () => {
    expect(
      publicImageUrl(
        "https://res.cloudinary.com/demo/image/upload/v1/migrated/products/x.png",
        600,
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_jpg,q_auto,c_limit,w_600/v1/migrated/products/x.png",
    );
  });

  it("serves other remote images through fetch delivery as JPEG", () => {
    expect(publicImageUrl("https://example.com/a b.jpg")).toBe(
      "https://res.cloudinary.com/demo/image/fetch/f_jpg,q_auto,c_limit,w_1200/https%3A%2F%2Fexample.com%2Fa%20b.jpg",
    );
  });

  it("leaves local assets alone", () => {
    expect(publicImageUrl("/og-image.jpg")).toBe("/og-image.jpg");
  });
});
