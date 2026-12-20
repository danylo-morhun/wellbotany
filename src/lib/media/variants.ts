// Fixed JPEG renditions of media images for crawlers and feeds (Merchant
// Center, Open Graph, JSON-LD, sitemaps): they reject AVIF and some want
// minimum sizes or crops. Served by /media-v/<variant>/<path> and cached by
// nginx. The storefront itself uses next/image, not these.

export const VARIANTS = [
  "jpg",
  "merchant",
  "merchant-shade",
  "r1x1",
  "r4x3",
  "r16x9",
  "thumb",
] as const;
export type Variant = (typeof VARIANTS)[number];

export function isVariant(name: string): name is Variant {
  return (VARIANTS as readonly string[]).includes(name);
}

/** What to do to the source image, in order. Width and height in pixels. */
export type Step =
  | { op: "crop"; top: number; width: number; height: number }
  | { op: "pad"; size: number }
  | { op: "limit"; width: number }
  | { op: "fill"; width: number; height: number };

const RATIOS = { r1x1: [1, 1], r4x3: [4, 3], r16x9: [16, 9] } as const;

/** Steps that turn a source of the given size into the variant (then JPEG). */
export function variantSteps(variant: Variant, width: number, height: number): Step[] {
  switch (variant) {
    case "jpg":
      return [{ op: "limit", width: 1200 }];
    // Google rejects product images under 500×500 px: centre a small one on
    // a white 800×800 canvas
    case "merchant":
      return width < 500 || height < 500
        ? [{ op: "pad", size: 800 }]
        : [{ op: "limit", width: 1200 }];
    // Sanotint hair colours: keep only the box (bottom 56 %), not the swatch
    // and shade number above it, which Merchant Center calls an overlay
    case "merchant-shade": {
      const cropHeight = Math.round(height * 0.56);
      return [
        { op: "crop", top: height - cropHeight, width, height: cropHeight },
        { op: "pad", size: 800 },
      ];
    }
    // Product thumbnail in e-mails: small white square, light enough for an inbox
    case "thumb":
      return [{ op: "pad", size: 192 }];
    // Recipe photo in the ratios Google asks for in Recipe structured data
    default: {
      const [w, h] = RATIOS[variant as keyof typeof RATIOS];
      return [{ op: "fill", width: 1200, height: Math.round((1200 * h) / w) }];
    }
  }
}
