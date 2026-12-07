/**
 * Sends a caught render error to Sentry. The SDK is imported on demand: error
 * boundaries ship with every page, and a static import put ~14 KB of Sentry
 * into each page's first-load JS (the SDK itself starts lazily, see
 * src/instrumentation-client.ts).
 */
export function reportError(error: unknown): void {
  import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
}
