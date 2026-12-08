import { beforeAll, describe, expect, it, vi } from "vitest";

let publicImageUrl: (src: string, width?: number) => string;
let merchantImageUrl: (src: string) => string;

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");
  ({ publicImageUrl, merchantImageUrl } = await import("@/lib/image-loader"));
});

describe("cloudinaryLoader", () => {
  it("serves our own uploads from the shop's origin", async () => {
    const { default: loader } = await import("@/lib/image-loader");
    expect(
      loader({
        src: "https://res.cloudinary.com/demo/image/upload/v17/products/a.jpg",
        width: 828,
      }),
    ).toBe("/img/demo/image/upload/f_auto,q_auto,c_limit,w_828/v17/products/a.jpg");
  });

  it("keeps fetch delivery and other clouds on Cloudinary", async () => {
    const { default: loader } = await import("@/lib/image-loader");
    expect(loader({ src: "https://example.com/a.jpg", width: 96 })).toBe(
      "https://res.cloudinary.com/demo/image/fetch/f_auto,q_auto,c_limit,w_96/https%3A%2F%2Fexample.com%2Fa.jpg",
    );
    expect(
      loader({ src: "https://res.cloudinary.com/other/image/upload/v1/a.jpg", width: 96 }),
    ).toBe("https://res.cloudinary.com/other/image/upload/f_auto,q_auto,c_limit,w_96/v1/a.jpg");
  });
});

describe("merchantImageUrl", () => {
  it("pads images under 500 px to a white square, limits the rest", () => {
    expect(
      merchantImageUrl("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v17/abc.png"),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/if_w_lt_500_or_h_lt_500/c_pad,w_800,h_800,b_white/if_else/c_limit,w_1200/if_end/f_jpg,q_auto/v17/abc.png",
    );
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

describe("localImageUrl", () => {
  it("serves narrow homepage packshots from the pre-resized copies", async () => {
    const { localImageUrl } = await import("@/lib/image-loader");
    expect(localImageUrl("/images/home/a.webp", 96)).toBe("/images/home/w256/a.webp");
    expect(localImageUrl("/images/home/a.webp", 256)).toBe("/images/home/w256/a.webp");
    expect(localImageUrl("/images/home/a.webp", 384)).toBe("/images/home/w384/a.webp");
    expect(localImageUrl("/images/home/a.webp", 640)).toBe("/images/home/a.webp?w=640");
  });

  it("leaves other local assets alone", async () => {
    const { localImageUrl } = await import("@/lib/image-loader");
    expect(localImageUrl("/branding/logo.svg", 256)).toBe("/branding/logo.svg?w=256");
  });

  it("has every variant on disk (run scripts/images/home-variants.py)", async () => {
    const { HOME_VARIANT_WIDTHS } = await import("@/lib/image-loader");
    const { existsSync, readdirSync } = await import("node:fs");
    const dir = "public/images/home";
    const originals = readdirSync(dir).filter((f) => f.endsWith(".webp"));
    expect(originals.length).toBeGreaterThan(0);
    const missing = originals.flatMap((f) =>
      HOME_VARIANT_WIDTHS.map((w) => `${dir}/w${w}/${f}`).filter((p) => !existsSync(p)),
    );
    expect(missing).toEqual([]);
  });
});
