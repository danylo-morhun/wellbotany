import type { ImageLoaderProps } from "next/image";

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;

/**
 * next/image loader: resizes + converts (AVIF/WebP) through Cloudinary
 * instead of Vercel's optimizer (Hobby quota). Cloudinary uploads get the
 * transformation prepended; any other remote image (supplier CDNs, the old
 * shop) goes through Cloudinary's fetch delivery — no re-upload needed.
 * Allowed fetch domains are restricted in the Cloudinary console.
 */
export default function cloudinaryLoader({ src, width, quality }: ImageLoaderProps): string {
  if (src.startsWith("/")) return localImageUrl(src, width);
  return sameOriginUrl(cloudinaryUrl(src, `f_auto,q_${quality ?? "auto"},c_limit,w_${width}`));
}

/** Path prefix that serves our Cloudinary uploads from the shop's own origin */
export const IMAGE_PROXY_PREFIX = "/img";

/**
 * Our own uploads are served from /img/<cloud>/image/upload/... on the shop's
 * domain: nginx on the VPS proxies and caches them (deploy/vps/nginx), with a
 * next.config rewrite as fallback. The browser then reuses its connection to
 * the shop instead of opening one to res.cloudinary.com, which on slow mobile
 * networks costs ~0.5 s before the product photo (the LCP) can start.
 * Fetch-delivery URLs stay on Cloudinary: their encoded source URL would not
 * survive the proxy's path normalisation.
 */
function sameOriginUrl(url: string): string {
  const prefix = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/`;
  if (!CLOUD_NAME || !url.startsWith(prefix)) return url;
  return `${IMAGE_PROXY_PREFIX}/${url.slice("https://res.cloudinary.com/".length)}`;
}

/** Widths of the pre-resized homepage packshots (scripts/images/home-variants.py) */
export const HOME_VARIANT_WIDTHS = [256, 384] as const;
const HOME_PACKSHOT = /^\/images\/home\/([^/]+\.webp)$/;

/**
 * Local /public assets are served as they are: logos are SVG, the og image is
 * small. The homepage packshots are 400-640 px tall but shown ~110 px wide on
 * phones, so narrow requests get a pre-resized copy (no optimizer runs here).
 */
export function localImageUrl(src: string, width: number): string {
  const packshot = src.match(HOME_PACKSHOT);
  const variant = packshot && HOME_VARIANT_WIDTHS.find((w) => width <= w);
  if (packshot && variant) return `/images/home/w${variant}/${packshot[1]}`;
  return `${src}?w=${width}`;
}

/**
 * Image URL for crawlers and feeds (Merchant Center, Open Graph, JSON-LD,
 * sitemaps). Served by Cloudinary so bots never pull originals from the
 * storage origin, and as JPEG because Merchant Center and social previews
 * reject AVIF, which f_auto may pick.
 */
export function publicImageUrl(src: string, width = 1200): string {
  if (src.startsWith("/")) return src;
  return cloudinaryUrl(src, `f_jpg,q_auto,c_limit,w_${width}`);
}

/**
 * Image URL for the Merchant Center feed. Google rejects product images under
 * 500×500 px, so a smaller original is centred on a white 800×800 canvas;
 * larger ones get the usual publicImageUrl treatment.
 */
export function merchantImageUrl(src: string): string {
  if (src.startsWith("/")) return src;
  return cloudinaryUrl(
    src,
    "if_w_lt_500_or_h_lt_500/c_pad,w_800,h_800,b_white/if_else/c_limit,w_1200/if_end/f_jpg,q_auto",
  );
}

/**
 * Recipe photo in the three aspect ratios Google asks for in Recipe structured
 * data (1:1, 4:3, 16:9), cropped around the subject by Cloudinary.
 */
export function recipeImageUrls(src: string): string[] {
  if (src.startsWith("/")) return [src];
  const urls = ["1:1", "4:3", "16:9"].map((ar) =>
    cloudinaryUrl(src, `c_fill,g_auto,ar_${ar},w_1200,f_jpg,q_auto`),
  );
  // Without a cloud name (dev) every crop is the bare source
  return [...new Set(urls)];
}

// Transformation segments already baked into a stored delivery URL
// (e.g. "f_auto,q_auto/") — dropped so ours is the only one applied.
const STORED_TRANSFORMATION = /^(?:[a-z]{1,3}_[^/,]+(?:,[a-z]{1,3}_[^/,]+)*\/)+/;

function cloudinaryUrl(src: string, transformation: string): string {
  if (!CLOUD_NAME) return src;
  const upload = src.match(CLOUDINARY_UPLOAD);
  if (upload)
    return `${upload[1]}${transformation}/${upload[2].replace(STORED_TRANSFORMATION, "")}`;
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/fetch/${transformation}/${encodeURIComponent(src)}`;
}
