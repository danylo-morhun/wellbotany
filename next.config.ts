import type { NextConfig } from "next";

// Content-Security-Policy is set per-request in src/proxy.ts instead of here —
// it needs a fresh nonce per request for Next's inline hydration scripts,
// which a static header (as next.config.ts headers() only supports) can't provide.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // Dynamic pages (katalog, kategoria) otherwise stream <title>, description
  // and canonical into <body> for every client not on Next's bot list —
  // Bing and SEO tools included. Their metadata is cached data, so waiting
  // for it costs nothing noticeable.
  htmlLimitedBots: /.*/,
  poweredByHeader: false,
  // nginx in front gzips (conf.d/10-gzip.conf) — compressing in Node too would
  // spend the single event loop on every HTML response for nothing.
  compress: false,
  experimental: {
    // Storefront pages are static now, so the build prerenders hundreds of
    // them — at the default concurrency each build worker's Prisma pool
    // times out (P2024). Fewer pages in flight + a retry keeps it reliable.
    staticGenerationMaxConcurrency: 2,
    staticGenerationRetryCount: 3,
  },
  images: {
    // Resized/converted by Cloudinary (src/lib/image-loader.ts), not Vercel's
    // optimizer — its Hobby-plan source-image quota ran out.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    // Fewer srcset widths → fewer Cloudinary derivatives (free-tier credits)
    deviceSizes: [640, 828, 1080, 1920],
    imageSizes: [96, 256, 384],
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      // one gift set image still lives on the old shop
      { protocol: "https", hostname: "zielarniakaliska.com.pl" },
    ],
  },
  async redirects() {
    return [{ source: "/sitemap.xml", destination: "/sitemap_index.xml", permanent: true }];
  },
  async rewrites() {
    // /produkt/<slug>?wariant=<id> (the Merchant feed and JSON-LD link) is
    // served from /produkt/<slug>/wariant/<id>: the ISR product page never sees
    // the query, so its HTML would show the default variant's price. Not in
    // proxy.ts: a proxy rewrite targets localhost while `next start -H
    // 127.0.0.1` serves 127.0.0.1, so Next proxies it out and returns 500.
    return {
      // Same-origin product images (src/lib/image-loader.ts). On the VPS nginx
      // serves /img/ from its own cache before Node sees it; this rewrite only
      // covers dev, local builds and anything nginx misses.
      afterFiles: [
        {
          source: "/img/:cloud/image/upload/:path*",
          destination: "https://res.cloudinary.com/:cloud/image/upload/:path*",
        },
      ],
      beforeFiles: [
        {
          source: "/produkt/:slug",
          has: [{ type: "query", key: "wariant", value: "(?<variant>[a-z0-9]{10,40})" }],
          destination: "/produkt/:slug/wariant/:variant",
        },
      ],
    };
  },
  async headers() {
    // Next dev's Fast Refresh relies on eval() and an HMR websocket that a
    // strict CSP would break — only enforce these headers in production.
    if (process.env.NODE_ENV !== "production") return [];
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
