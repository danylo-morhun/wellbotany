// Traffic reports from Google for /admin/ruch: Search Console, Merchant Center
// (free product listings) and GA4. Server-only. Each report is cached in Redis
// for CACHE_MS, so the page stays fast and API quotas untouched; a source that
// is not configured or fails returns null and the page shows why.
import { GOOGLE_SCOPES, googleAccessToken, serviceAccount } from "@/lib/google/token";
import { redis } from "@/lib/redis";

const CACHE_MS = 6 * 3600_000;
/** URL-prefix property the service account can read (sc-domain: is owner-only) */
const GSC_SITE = process.env.GSC_SITE_URL ?? "https://wellbotany.pl/";
const LIST = 10;

/** Inclusive shop-local days, "YYYY-MM-DD" */
export type Range = { from: string; to: string };

export type Totals = { clicks: number; impressions: number };
export type DayPoint = { date: string; clicks: number; impressions: number };
export type Row = { key: string; clicks: number; impressions: number; position?: number };

export type SearchReport = {
  current: Totals & { ctr: number; position: number };
  previous: Totals & { ctr: number; position: number };
  daily: DayPoint[];
  queries: Row[];
  pages: Row[];
};

export type ShoppingReport = {
  current: Totals;
  previous: Totals;
  daily: DayPoint[];
  products: Row[];
};

export type AnalyticsReport = {
  current: { sessions: number; purchases: number };
  previous: { sessions: number; purchases: number };
  channels: { channel: string; sessions: number; purchases: number }[];
  aiSources: { source: string; sessions: number; purchases: number }[];
};

export type Report<T> = { data: T; fetchedAt: string } | { error: string };

async function cached<T>(key: string, load: () => Promise<T>): Promise<Report<T>> {
  const hit = await redis?.get<{ data: T; fetchedAt: string }>(key).catch(() => null);
  if (hit && Date.now() - Date.parse(hit.fetchedAt) < CACHE_MS) return hit;
  try {
    const fresh = { data: await load(), fetchedAt: new Date().toISOString() };
    await redis?.set(key, fresh).catch(() => null);
    return fresh;
  } catch (err) {
    console.error(`[google-reports] ${key}:`, err);
    // A stale copy beats an empty panel
    if (hit) return hit;
    return { error: err instanceof Error ? err.message : "Błąd pobierania" };
  }
}

async function call<T>(scope: string, url: string, body: unknown): Promise<T> {
  const sa = serviceAccount();
  if (!sa) throw new Error("Brak GOOGLE_SERVICE_ACCOUNT_KEY");
  const token = await googleAccessToken(sa, scope);
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

const num = (v: unknown) => Number(v ?? 0) || 0;

// ── Search Console ──

type GscRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

function gsc(range: Range, dimensions: string[], rowLimit = LIST) {
  return call<{ rows?: GscRow[] }>(
    GOOGLE_SCOPES.searchConsole,
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_SITE)}/searchAnalytics/query`,
    { startDate: range.from, endDate: range.to, dimensions, rowLimit, dataState: "all" },
  ).then((r) => r.rows ?? []);
}

const gscTotals = (rows: GscRow[]) => {
  const r = rows[0];
  return {
    clicks: r?.clicks ?? 0,
    impressions: r?.impressions ?? 0,
    ctr: r?.ctr ?? 0,
    position: r?.position ?? 0,
  };
};

export function searchReport(range: Range, prev: Range): Promise<Report<SearchReport>> {
  return cached(`google:gsc:${range.from}:${range.to}`, async () => {
    const [cur, before, daily, queries, pages] = await Promise.all([
      gsc(range, []),
      gsc(prev, []),
      gsc(range, ["date"], 500),
      gsc(range, ["query"]),
      gsc(range, ["page"]),
    ]);
    const row = (r: GscRow): Row => ({
      key: r.keys?.[0] ?? "",
      clicks: r.clicks,
      impressions: r.impressions,
      position: r.position,
    });
    return {
      current: gscTotals(cur),
      previous: gscTotals(before),
      daily: daily.map((r) => ({
        date: r.keys?.[0] ?? "",
        clicks: r.clicks,
        impressions: r.impressions,
      })),
      queries: queries.map(row),
      pages: pages.map((r) => ({ ...row(r), key: new URL(row(r).key).pathname })),
    };
  });
}

// ── Merchant Center (free listings) ──

type MerchantView = {
  date?: { year: number; month: number; day: number };
  offerId?: string;
  title?: string;
  clicks?: string;
  impressions?: string;
};

async function merchant(query: string): Promise<MerchantView[]> {
  const account = process.env.MERCHANT_ACCOUNT_ID;
  if (!account) throw new Error("Brak MERCHANT_ACCOUNT_ID");
  const out: MerchantView[] = [];
  let pageToken: string | undefined;
  do {
    const r = await call<{
      results?: { productPerformanceView: MerchantView }[];
      nextPageToken?: string;
    }>(
      GOOGLE_SCOPES.merchant,
      `https://merchantapi.googleapis.com/reports/v1/accounts/${account}/reports:search`,
      { query, pageSize: 1000, ...(pageToken && { pageToken }) },
    );
    out.push(...(r.results ?? []).map((x) => x.productPerformanceView));
    pageToken = r.nextPageToken;
  } while (pageToken);
  return out;
}

const between = (r: Range) => `date BETWEEN '${r.from}' AND '${r.to}'`;
const sum = (rows: MerchantView[]) =>
  rows.reduce(
    (t, r) => ({
      clicks: t.clicks + num(r.clicks),
      impressions: t.impressions + num(r.impressions),
    }),
    { clicks: 0, impressions: 0 },
  );

export function shoppingReport(range: Range, prev: Range): Promise<Report<ShoppingReport>> {
  return cached(`google:merchant:${range.from}:${range.to}`, async () => {
    const [daily, before, products] = await Promise.all([
      merchant(
        `SELECT date, clicks, impressions FROM product_performance_view WHERE ${between(range)}`,
      ),
      merchant(`SELECT clicks, impressions FROM product_performance_view WHERE ${between(prev)}`),
      merchant(
        `SELECT offer_id, title, clicks, impressions FROM product_performance_view WHERE ${between(range)} ORDER BY impressions DESC LIMIT ${LIST}`,
      ),
    ]);
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      current: sum(daily),
      previous: sum(before),
      daily: daily
        .filter((r) => r.date)
        .map((r) => ({
          date: `${r.date?.year}-${pad(r.date?.month ?? 0)}-${pad(r.date?.day ?? 0)}`,
          clicks: num(r.clicks),
          impressions: num(r.impressions),
        }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      products: products.map((p) => ({
        key: p.title || p.offerId || "",
        clicks: num(p.clicks),
        impressions: num(p.impressions),
      })),
    };
  });
}

// ── GA4 ──

/** Hosts GA4 reports as sessionSource for AI assistants */
const AI_SOURCE_REGEX =
  "chatgpt|openai|perplexity|gemini\\.google|bard\\.google|copilot|claude\\.ai|deepseek|meta\\.ai|grok|mistral";

type Ga4Response = {
  rows?: { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }[];
};

function ga4(body: object) {
  const property = process.env.GA4_PROPERTY_ID;
  if (!property) throw new Error("Brak GA4_PROPERTY_ID");
  return call<Ga4Response>(
    GOOGLE_SCOPES.analytics,
    `https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`,
    body,
  ).then((r) => r.rows ?? []);
}

const METRICS = [{ name: "sessions" }, { name: "ecommercePurchases" }];

export function analyticsReport(range: Range, prev: Range): Promise<Report<AnalyticsReport>> {
  return cached(`google:ga4:${range.from}:${range.to}`, async () => {
    const dates = (r: Range) => ({ startDate: r.from, endDate: r.to });
    const [totals, channels, ai] = await Promise.all([
      ga4({ dateRanges: [dates(range), dates(prev)], metrics: METRICS }),
      ga4({
        dateRanges: [dates(range)],
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: METRICS,
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      }),
      ga4({
        dateRanges: [dates(range)],
        dimensions: [{ name: "sessionSource" }],
        metrics: METRICS,
        dimensionFilter: {
          filter: {
            fieldName: "sessionSource",
            stringFilter: {
              matchType: "PARTIAL_REGEXP",
              value: AI_SOURCE_REGEX,
              caseSensitive: false,
            },
          },
        },
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      }),
    ]);
    // With two date ranges GA4 adds a dateRange dimension: date_range_0 = current
    const pick = (name: string) => {
      const r = totals.find((t) => t.dimensionValues?.[0]?.value === name);
      return {
        sessions: num(r?.metricValues?.[0]?.value),
        purchases: num(r?.metricValues?.[1]?.value),
      };
    };
    const rows = (rs: Ga4Response["rows"] = []) =>
      rs.map((r) => ({
        key: r.dimensionValues?.[0]?.value ?? "",
        sessions: num(r.metricValues?.[0]?.value),
        purchases: num(r.metricValues?.[1]?.value),
      }));
    return {
      current: pick("date_range_0"),
      previous: pick("date_range_1"),
      channels: rows(channels).map(({ key, ...m }) => ({ channel: key, ...m })),
      aiSources: rows(ai).map(({ key, ...m }) => ({ source: key, ...m })),
    };
  });
}

/** Product page views per slug over the last `days` days (GA4), for the listing rank. */
export async function productPageViews(days: number): Promise<Map<string, number>> {
  const rows = await ga4({
    dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }],
    dimensions: [{ name: "pagePath" }],
    metrics: [{ name: "screenPageViews" }],
    dimensionFilter: {
      filter: {
        fieldName: "pagePath",
        stringFilter: { matchType: "BEGINS_WITH", value: "/produkt/" },
      },
    },
    limit: 10000,
  });
  const views = new Map<string, number>();
  for (const r of rows) {
    const slug = r.dimensionValues?.[0]?.value.slice("/produkt/".length).split(/[/?#]/)[0];
    if (slug) views.set(slug, (views.get(slug) ?? 0) + num(r.metricValues?.[0]?.value));
  }
  return views;
}
