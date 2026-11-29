import { type NextFetchEvent, type NextRequest, NextResponse } from "next/server";
import { ADMIN_LOGIN_PATH } from "@/features/auth/lib/admin-login-path";
import { auth } from "@/lib/auth";
import { COOKIE_CONSENT_SCRIPT_HASH } from "@/lib/cookie-consent-script";
import { THEME_INIT_SCRIPT_HASH } from "@/lib/theme-script";

// Routes that are already per-request dynamic (session, cart, checkout) — a
// per-request nonce costs nothing extra there, so they keep the strictest
// script-src. Everything else stays static/ISR-eligible, which a per-request
// nonce would otherwise force into full dynamic rendering (see root layout).
const STRICT_CSP_PATHS = [
  "/koszyk",
  "/konto",
  "/zamowienie",
  "/logowanie",
  "/rejestracja",
  "/ulubione",
  "/admin",
  ADMIN_LOGIN_PATH,
];

function isStrictCspPath(pathname: string): boolean {
  return STRICT_CSP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// Keep in sync with images.remotePatterns in next.config.ts — a host allowed
// there but missing here loads fine in <Image> but gets silently blocked by
// the browser's CSP, so the img falls back to alt text.
const IMG_SRC_HOSTS = [
  "https://res.cloudinary.com",
  // one gift set image still lives on the old shop
  "https://zielarniakaliska.com.pl",
].join(" ");

// Google Analytics 4 — loaded only after cookie consent (GoogleAnalytics.tsx)
const GA_CONNECT =
  "https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com";

// Google Ads conversions — loaded only with marketing consent (GoogleTag.tsx).
// Hosts from Google's tag CSP guide; ccTLDs must be listed one by one.
const ADS_HOSTS =
  "https://www.googleadservices.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://pagead2.googlesyndication.com https://www.google.com https://www.google.pl";
const ADS_FRAME = "https://www.googletagmanager.com";

// Google Customer Reviews opt-in dialog — loaded only after a click on the
// order confirmation page (GoogleReviewsOptIn.tsx). Under 'strict-dynamic' its
// scripts need no host; the relaxed CSP lists apis.google.com for client-side
// navigation into the confirmation page.
const GCR_FRAME = "https://www.google.com";

// Pickup-point map on checkout: OpenStreetMap raster tiles. Point data comes
// from our own /api/points (proxy to epaka), so no extra connect-src. Allowed
// in every CSP: a client-side nav into /zamowienie (e.g. from /koszyk) keeps
// the first page's CSP, so a checkout-only rule left the map blank until reload.
const POINT_MAP_IMG = "https://tile.openstreetmap.org";

function buildStrictCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `img-src 'self' data: blob: ${IMG_SRC_HOSTS} ${ADS_HOSTS} ${POINT_MAP_IMG}`,
    // 'strict-dynamic' trusts scripts loaded by an already-nonce'd script
    // (e.g. Google Analytics' gtag.js pulling in further tag scripts).
    `script-src 'self' 'nonce-${nonce}' '${THEME_INIT_SCRIPT_HASH}' '${COOKIE_CONSENT_SCRIPT_HASH}' 'strict-dynamic'`,
    // No nonce equivalent exists for inline style="..." attributes (only <style>
    // blocks), and Radix/base-ui set inline styles for positioning — unsafe-inline
    // here is a deliberate, lower-severity tradeoff.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com https://*.ingest.de.sentry.io https://*.ingest.sentry.io ${GA_CONNECT} ${ADS_HOSTS}`,
    `frame-src 'self' ${ADS_FRAME} ${GCR_FRAME}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

// No nonce here on purpose — a per-request nonce is itself a dynamic value,
// and reading it in the root layout would force every public storefront page
// into dynamic rendering. 'unsafe-inline' is the deliberate tradeoff that
// keeps home/katalog/produkt static-/ISR-eligible; next-themes' inline
// theme-init script runs fine under it (it only sets a class, not a security
// boundary), same for Next's own hydration bootstrap scripts.
function buildRelaxedCsp(): string {
  return [
    "default-src 'self'",
    `img-src 'self' data: blob: ${IMG_SRC_HOSTS} ${ADS_HOSTS} ${POINT_MAP_IMG}`,
    "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://apis.google.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    // Cloudinary too: a client-side nav from the storefront into /admin keeps
    // this document's CSP, so the admin image upload runs under it.
    `connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com https://*.ingest.de.sentry.io https://*.ingest.sentry.io ${GA_CONNECT} ${ADS_HOSTS}`,
    `frame-src 'self' ${ADS_FRAME} ${GCR_FRAME}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

// /produkt/<slug>?wariant=<id> (the Merchant feed and JSON-LD link) →
// /produkt/<slug>/wariant/<id>. The product page is ISR-cached and never sees
// the query, so without this its server HTML shows the default variant's
// price, and Merchant Center flags the mismatch with the feed.
const PRODUCT_PATH = /^\/produkt\/([^/]+)$/;
const VARIANT_ID = /^[a-z0-9]{10,40}$/;

export function variantRewrite(req: NextRequest): URL | null {
  const slug = PRODUCT_PATH.exec(req.nextUrl.pathname)?.[1];
  const id = req.nextUrl.searchParams.get("wariant");
  if (!slug || !id || !VARIANT_ID.test(id)) return null;
  const url = req.nextUrl.clone();
  url.pathname = `/produkt/${slug}/wariant/${id}`;
  url.searchParams.delete("wariant");
  return url;
}

function withCsp(req: NextRequest, rewrite: URL | null = null): NextResponse {
  const pass = () => (rewrite ? NextResponse.rewrite(rewrite) : NextResponse.next());
  // Dev's Fast Refresh needs eval() and doesn't need CSP enforced locally.
  if (process.env.NODE_ENV !== "production") return pass();

  if (!isStrictCspPath(req.nextUrl.pathname)) {
    const response = pass();
    response.headers.set("Content-Security-Policy", buildRelaxedCsp());
    return response;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildStrictCsp(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

// Admin lives on its own host when ADMIN_HOST is set (self-hosted prod:
// admin.wellbotany.pl), so its login cookie never rides along on storefront
// requests. Unset (dev, CI) = admin stays at /admin on the shop host.
const ADMIN_HOST = process.env.ADMIN_HOST;
// What the admin host may serve besides /admin: its login page, API routes
// (auth, uploads, server actions post to their own page) and public files.
// /admin-login is the admin host's own login page (no shop chrome);
// /logowanie there redirects to it.
const ADMIN_HOST_PATHS = ["/admin", ADMIN_LOGIN_PATH, "/api/"];

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);
const isAdminPath = (pathname: string) => isUnder(pathname, "/admin");

function adminHostRedirect(req: NextRequest): NextResponse | null {
  if (!ADMIN_HOST) return null;
  const { pathname, search } = req.nextUrl;
  const host = req.headers.get("host");

  if (host !== ADMIN_HOST) {
    return isAdminPath(pathname) || isUnder(pathname, ADMIN_LOGIN_PATH)
      ? NextResponse.redirect(`https://${ADMIN_HOST}${pathname}${search}`, 308)
      : null;
  }
  if (isUnder(pathname, "/logowanie")) {
    const rest = pathname.slice("/logowanie".length);
    return NextResponse.redirect(new URL(`${ADMIN_LOGIN_PATH}${rest}${search}`, req.url), 307);
  }
  if (pathname === "/") return NextResponse.redirect(new URL("/admin", req.url), 307);
  const allowed =
    ADMIN_HOST_PATHS.some(
      (p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`),
    ) || /\.[a-z0-9]+$/i.test(pathname);
  if (allowed) return null;
  // Storefront links clicked inside the admin open on the shop host
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";
  return NextResponse.redirect(`${site}${pathname}${search}`, 307);
}

const guardedProxy = auth((req) => {
  const isLoggedIn = !!req.auth;
  const isKonto = req.nextUrl.pathname.startsWith("/konto");
  const isAdmin = isAdminPath(req.nextUrl.pathname);

  if (isKonto && !isLoggedIn) {
    const loginUrl = new URL("/logowanie", req.url);
    // Keep the query so e.g. /admin/zamowienia?widok=… survives the login round-trip
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdmin && req.auth?.user?.role !== "ADMIN") {
    const onAdminHost = !!ADMIN_HOST && req.headers.get("host") === ADMIN_HOST;
    const loginUrl = new URL(onAdminHost ? ADMIN_LOGIN_PATH : "/logowanie", req.url);
    // Keep the query so e.g. /admin/zamowienia?widok=… survives the login round-trip
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  return withCsp(req);
});

// The auth wrapper sets Auth.js cookies on every response it handles, which
// makes CDNs skip caching — so only the guarded sections go through it and
// public storefront pages stay cacheable.
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  const hostRedirect = adminHostRedirect(req);
  if (hostRedirect) return hostRedirect;
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/konto") || isAdminPath(pathname)) {
    // Auth.js types the 2nd arg for route handlers; here it only forwards it
    // to the callback above, which doesn't use it.
    return guardedProxy(req, event as never);
  }
  return withCsp(req, variantRewrite(req));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
