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
    // Next's own optimizer on the VPS resizes and converts; nginx caches its
    // output across deploys (deploy/vps/nginx/wellbotany-img.conf). Originals
    // live in the media store on the VPS (/media/, src/lib/media) since
    // 2026-12-17; Cloudinary ran its free plan over its credits.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 828, 1080, 1920],
    imageSizes: [96, 256, 384],
    // Media file names never change meaning (migrated Cloudinary ids, uploads
    // with a content hash); replace a /public image under a new file name
    minimumCacheTTL: 2678400,
    // Originals are 5 MB at most (checked 2026-12-15); caps memory per request
    maximumResponseBody: 15_000_000,
    // nginx holds the long-lived copy; this per-release cache (3 releases kept)
    // would otherwise grow to half the free disk
    maximumDiskCacheSize: 1_000_000_000,
    // On the VPS wellbotany.pl resolves to 127.0.0.1 (/etc/hosts: the app
    // reaches nginx locally), and Next refuses to fetch local IPs by default,
    // so /media/ originals answered 400. remotePatterns still limits the hosts.
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      { protocol: "https", hostname: "wellbotany.pl", pathname: "/media/**" },
      // old URLs until every stored one points at the media store
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/mziv7pqu/image/upload/**" },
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
      // Old same-origin product image URLs, still in search engines' image
      // indexes. On the VPS nginx serves /img/ from its own cache before Node
      // sees it; this rewrite only covers dev, local builds and nginx misses.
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
