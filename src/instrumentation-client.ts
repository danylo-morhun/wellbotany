// Sentry is loaded after the page is idle instead of in the shared first-load
// chunk (~60 KB of JS every visitor downloaded and parsed before LCP).
// Tradeoff: errors thrown before it loads (first seconds) are not reported.
// Only real deployments report (see src/instrumentation.ts).
import { APP_ENV } from "@/lib/app-env";

const SENTRY_DELAY_MS = 3000;

if (process.env.NEXT_PUBLIC_SENTRY_DSN && APP_ENV) {
  const start = () => {
    import("@sentry/nextjs").then((Sentry) => {
      Sentry.init({
        dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        tracesSampleRate: 0.1,
        environment: APP_ENV,
      });
    });
  };
  // The SDK chunk is ~160 KB: on a fast page the first idle moment comes before the
  // LCP image has finished downloading, so wait for load plus a grace period first
  const idle = () => {
    if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 5000 });
    else start();
  };
  const later = () => setTimeout(idle, SENTRY_DELAY_MS);
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}
