// Where a visit came from: captured on the first page of the visit
// (components/VisitSource.tsx), sent with the order, grouped into channels
// for the admin. Pure helpers — shared by browser and server.

export type VisitSource = {
  /** Referring host without "www.", null for a direct visit */
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  /** First path on the site, without the query */
  landing: string;
  clickId: "gclid" | "fbclid" | "srsltid" | null;
};

export type Channel =
  | "ai"
  | "google-ads"
  | "google-shopping"
  | "search"
  | "social"
  | "email"
  | "referral"
  | "direct"
  | "unknown";

export const CHANNEL_LABELS: Record<Channel, string> = {
  ai: "Asystenci AI",
  "google-ads": "Reklama Google",
  "google-shopping": "Google (produkty)",
  search: "Wyszukiwarki",
  social: "Social media",
  email: "E-mail",
  referral: "Inne strony",
  direct: "Bezpośrednio",
  unknown: "Nieznane",
};

const AI_HOSTS = [
  "chatgpt.com",
  "chat.openai.com",
  "openai.com",
  "perplexity.ai",
  "gemini.google.com",
  "bard.google.com",
  "copilot.microsoft.com",
  "claude.ai",
  "chat.deepseek.com",
  "you.com",
  "meta.ai",
  "grok.com",
  "chat.mistral.ai",
];
const SEARCH_HOSTS = [
  "google.",
  "bing.com",
  "duckduckgo.com",
  "yahoo.",
  "ecosia.org",
  "yandex.",
  "seznam.cz",
  "onet.pl",
  "wp.pl",
  "interia.pl",
  "brave.com",
  "startpage.com",
];
const SOCIAL_HOSTS = [
  "facebook.com",
  "fb.com",
  "instagram.com",
  "tiktok.com",
  "pinterest.",
  "pin.it",
  "youtube.com",
  "youtu.be",
  "x.com",
  "t.co",
  "twitter.com",
  "linkedin.com",
  "lnkd.in",
  "threads.net",
  "reddit.com",
  "wykop.pl",
];
const SOCIAL_UTM = ["facebook", "instagram", "tiktok", "pinterest", "youtube", "ig", "fb"];
const EMAIL_HOSTS = ["mail.google.com", "poczta.", "outlook.", "mail.yahoo.", "mail.onet.pl"];
/** Our own and payment hosts: a return from them is not a new source */
export const IGNORED_REFERRERS = ["wellbotany.pl", "przelewy24.pl", "epaka.pl"];

/** "bing.com" matches the host and its subdomains; "google." matches any TLD (google.pl, google.com). */
const matches = (host: string, list: string[]) =>
  host !== "" &&
  list.some((d) =>
    d.endsWith(".")
      ? host.startsWith(d) || host.includes(`.${d}`)
      : host === d || host.endsWith(`.${d}`),
  );

const lower = (v: string | null | undefined) => v?.trim().toLowerCase() || "";

/** Groups a stored source into a channel; null source (no consent) is "unknown". */
export function channelOf(source: Omit<VisitSource, "landing"> | null): Channel {
  if (!source) return "unknown";
  const host = lower(source.referrer);
  const utmSource = lower(source.utmSource);
  const medium = lower(source.utmMedium);

  if (source.clickId === "gclid" || ["cpc", "ppc", "paid", "paidsearch"].includes(medium)) {
    return "google-ads";
  }
  if (matches(host, AI_HOSTS) || matches(utmSource, AI_HOSTS) || utmSource === "chatgpt") {
    return "ai";
  }
  if (medium === "email" || medium === "newsletter" || matches(host, EMAIL_HOSTS)) return "email";
  if (
    medium === "social" ||
    source.clickId === "fbclid" ||
    matches(host, SOCIAL_HOSTS) ||
    matches(utmSource, SOCIAL_HOSTS) ||
    SOCIAL_UTM.includes(utmSource)
  ) {
    return "social";
  }
  // srsltid = Merchant Center auto-tagging on free product listings (and some organic results)
  if (source.clickId === "srsltid" || medium === "free_listing" || medium === "shopping") {
    return "google-shopping";
  }
  if (medium === "organic" || matches(host, SEARCH_HOSTS)) return "search";
  if (host || utmSource) return "referral";
  return "direct";
}

const clip = (v: string | null, max: number) => (v ? v.slice(0, max) : null);

/** Reads the source from the first page of a visit; null when it is a return from our own or a payment host. */
export function sourceFromPage(href: string, referrer: string): VisitSource | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  let host: string | null = null;
  if (referrer) {
    try {
      host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      host = null;
    }
  }
  if (host && matches(host, IGNORED_REFERRERS)) return null;
  const q = url.searchParams;
  const clickId = q.has("gclid")
    ? "gclid"
    : q.has("fbclid")
      ? "fbclid"
      : q.has("srsltid")
        ? "srsltid"
        : null;
  return {
    referrer: clip(host, 120),
    utmSource: clip(q.get("utm_source"), 120),
    utmMedium: clip(q.get("utm_medium"), 120),
    utmCampaign: clip(q.get("utm_campaign"), 120),
    landing: url.pathname.slice(0, 300),
    clickId,
  };
}

/** Short human label for one order, e.g. "ChatGPT · /produkt/burak…" parts. */
export function sourceLabel(source: Omit<VisitSource, "landing"> | null): string {
  if (!source) return CHANNEL_LABELS.unknown;
  const channel = channelOf(source);
  const detail = source.utmSource || source.referrer;
  return detail && channel !== "direct"
    ? `${CHANNEL_LABELS[channel]} · ${detail}`
    : CHANNEL_LABELS[channel];
}

/** Order columns that hold the source (Prisma select + row shape) */
export const orderSourceSelect = {
  sourceReferrer: true,
  sourceUtmSource: true,
  sourceUtmMedium: true,
  sourceUtmCampaign: true,
  sourceClickId: true,
  sourceCapturedAt: true,
} as const;

export type OrderSourceRow = {
  sourceReferrer: string | null;
  sourceUtmSource: string | null;
  sourceUtmMedium: string | null;
  sourceUtmCampaign: string | null;
  sourceClickId: string | null;
  sourceCapturedAt: Date | null;
};

/** The stored source of an order; null when none was captured (no consent, or older order). */
export function orderSource(o: OrderSourceRow): Omit<VisitSource, "landing"> | null {
  if (!o.sourceCapturedAt) return null;
  return {
    referrer: o.sourceReferrer,
    utmSource: o.sourceUtmSource,
    utmMedium: o.sourceUtmMedium,
    utmCampaign: o.sourceUtmCampaign,
    clickId: (o.sourceClickId as VisitSource["clickId"]) ?? null,
  };
}

export type ChannelRow = { channel: Channel; orders: number; revenuePln: number };

/** Orders and revenue per channel, biggest revenue first. */
export function groupByChannel(orders: (OrderSourceRow & { totalPln: number })[]): ChannelRow[] {
  const by = new Map<Channel, ChannelRow>();
  for (const o of orders) {
    const channel = channelOf(orderSource(o));
    const row = by.get(channel) ?? { channel, orders: 0, revenuePln: 0 };
    row.orders += 1;
    row.revenuePln += o.totalPln;
    by.set(channel, row);
  }
  return [...by.values()].sort((a, b) => b.revenuePln - a.revenuePln || b.orders - a.orders);
}
