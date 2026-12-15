const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;

// Storefront images (next/image) are resized by Next's own optimizer on the
// VPS and cached by nginx (deploy/vps/nginx), not by Cloudinary: every
// Cloudinary width × format is a transformation, and those used up the free
// plan's credits. Cloudinary still makes the few fixed JPEG crops below.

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
