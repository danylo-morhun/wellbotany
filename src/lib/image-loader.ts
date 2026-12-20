import { MEDIA_ORIGIN, mediaPathOf } from "@/lib/media/media-path";
import type { Variant } from "@/lib/media/variants";

// Storefront images (next/image) are resized by Next's own optimizer on the
// VPS and cached by nginx (deploy/vps/nginx). Crawlers and feeds get the fixed
// JPEG renditions below, made by /media-v (src/app/media-v) from the media store.

function variantUrl(src: string, variant: Variant): string {
  const path = mediaPathOf(src);
  return path ? `${MEDIA_ORIGIN}/media-v/${variant}/${path}` : src;
}

/**
 * Image URL for crawlers and feeds (Merchant Center, Open Graph, JSON-LD,
 * sitemaps): JPEG, at most 1200 px wide, because Merchant Center and social
 * previews reject AVIF. Local and foreign images stay as they are.
 */
export function publicImageUrl(src: string): string {
  return variantUrl(src, "jpg");
}

// Sanotint hair colours (Classic, Sensitive, Reflex; by EAN): the supplier photo
// puts a hair swatch and a big shade number above the box. Merchant Center
// disapproves that as an overlay, so the feed keeps only the box.
// The shop still shows the full photo.
const SHADE_CARD =
  /\/products\/sanotint\/(8021685010(?:[0-2]\d\d|5\d\d)|802168520\d{4}|802168530\d{4})\.jpg$/;

/**
 * Image URL for the Merchant Center feed. Google rejects product images under
 * 500×500 px, so a smaller original is centred on a white 800×800 canvas.
 */
export function merchantImageUrl(src: string): string {
  return variantUrl(src, SHADE_CARD.test(src) ? "merchant-shade" : "merchant");
}

/**
 * Recipe photo in the three aspect ratios Google asks for in Recipe structured
 * data (1:1, 4:3, 16:9), cropped around the subject.
 */
export function recipeImageUrls(src: string): string[] {
  if (!mediaPathOf(src)) return [src];
  return (["r1x1", "r4x3", "r16x9"] as const).map((v) => variantUrl(src, v));
}

/** Product thumbnail for e-mails: 192 px white-square JPEG (mail clients skip WebP/AVIF). */
export function emailThumbUrl(src: string): string {
  return variantUrl(src, "thumb");
}
