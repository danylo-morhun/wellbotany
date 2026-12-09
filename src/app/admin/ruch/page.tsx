import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime, PageHeader, Panel, Stat, table } from "@/app/admin/components/ui";
import { DailyBars } from "@/features/analytics/components/DailyBars";
import {
  analyticsReport,
  type Report,
  type Row,
  searchReport,
  shoppingReport,
} from "@/features/analytics/lib/google-reports";
import { addDays, PERIODS, resolvePeriod } from "@/features/analytics/lib/period";
import { NOT_SALES } from "@/features/analytics/lib/profit";
import {
  CHANNEL_LABELS,
  groupByChannel,
  orderSource,
  orderSourceSelect,
  sourceLabel,
} from "@/features/analytics/lib/visit-source";
import { formatPrice } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ruch" };

type Props = { searchParams: Promise<{ okres?: string }> };

const int = (n: number) => Math.round(n).toLocaleString("pl-PL");
const pct = (n: number) => `${(n * 100).toLocaleString("pl-PL", { maximumFractionDigits: 1 })}%`;

/** GA4 channel group names → Polish */
const GA_CHANNELS: Record<string, string> = {
  "AI Assistant": "Asystenci AI",
  Direct: "Bezpośrednio",
  "Organic Search": "Wyszukiwarki",
  "Organic Social": "Social media",
  "Organic Shopping": "Google (produkty)",
  "Paid Search": "Reklama w wyszukiwarce",
  "Paid Social": "Reklama w social media",
  "Paid Shopping": "Reklama produktowa",
  Email: "E-mail",
  Referral: "Inne strony",
  Unassigned: "Nieprzypisane",
};

export default async function AdminTrafficPage({ searchParams }: Props) {
  const { okres } = await searchParams;
  const period = resolvePeriod(okres, new Date());
  const range = { from: period.from, to: period.to };
  const prev = { from: addDays(period.from, -period.days), to: addDays(period.from, -1) };

  const [orders, search, shopping, analytics] = await Promise.all([
    prisma.order.findMany({
      where: { status: { notIn: NOT_SALES }, createdAt: { gte: period.start, lt: period.end } },
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        totalPln: true,
        sourceLanding: true,
        ...orderSourceSelect,
      },
      orderBy: { createdAt: "desc" },
    }),
    searchReport(range, prev),
    shoppingReport(range, prev),
    analyticsReport(range, prev),
  ]);

  const channels = groupByChannel(orders);
  const revenue = orders.reduce((s, o) => s + o.totalPln, 0);
  const tracked = orders.filter((o) => o.sourceCapturedAt).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ruch"
        description={`${period.from} – ${period.to}. Skąd przychodzą klienci i zamówienia: nasze zamówienia, Google Search Console, Merchant Center i Google Analytics.`}
      />

      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Okres">
        {Object.entries(PERIODS).map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/ruch?okres=${key}`}
            aria-current={key === period.key ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5",
              key === period.key ? "bg-primary text-primary-foreground" : "bg-card shadow-card",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>

      <Panel title="Skąd przychodzą zamówienia">
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">Brak zamówień w tym okresie.</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            <ul className="space-y-3">
              {channels.map((c) => {
                const share = revenue ? c.revenuePln / revenue : c.orders / orders.length;
                return (
                  <li key={c.channel}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{CHANNEL_LABELS[c.channel]}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {c.orders} zam. · {formatPrice(c.revenuePln)} · {pct(share)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
                      <div
                        className={cn(
                          "h-2 rounded-full",
                          c.channel === "unknown" ? "bg-muted-foreground/40" : "bg-primary",
                        )}
                        style={{ width: `${Math.max(2, share * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
              <li className="pt-1 text-xs text-muted-foreground">
                Źródło znamy dla {tracked} z {orders.length} zamówień. „Nieznane” = klient nie
                zgodził się na cookies analityczne albo zamówienie sprzed 9.12.2026.
              </li>
            </ul>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead className={table.thead}>
                  <tr>
                    <th className={table.th}>Zamówienie</th>
                    <th className={table.th}>Źródło</th>
                    <th className={cn(table.th, "text-right")}>Kwota</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 10).map((o) => (
                    <tr key={o.id} className={table.tr}>
                      <td className={table.td}>
                        <Link
                          href={`/admin/zamowienia/${o.id}`}
                          className="font-medium hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {formatDateTime(o.createdAt)}
                        </div>
                      </td>
                      <td className={cn(table.td, "max-w-64")}>
                        <div className="truncate">{sourceLabel(orderSource(o))}</div>
                        {o.sourceLanding && (
                          <div className="truncate text-xs text-muted-foreground">
                            {o.sourceLanding}
                          </div>
                        )}
                      </td>
                      <td className={cn(table.td, "text-right tabular-nums")}>
                        {formatPrice(o.totalPln)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Panel>

      <Source
        title="Google — wyszukiwarka"
        report={search}
        note="Search Console, dane z 2–3 dni opóźnieniem."
      >
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4 [&>*]:min-w-0">
              <Stat
                label="Kliknięcia"
                value={int(d.current.clicks)}
                current={d.current.clicks}
                previous={d.previous.clicks}
              />
              <Stat
                label="Wyświetlenia"
                value={int(d.current.impressions)}
                current={d.current.impressions}
                previous={d.previous.impressions}
              />
              <Stat label="CTR" value={pct(d.current.ctr)} sub={`poprz. ${pct(d.previous.ctr)}`} />
              <Stat
                label="Średnia pozycja"
                value={d.current.position.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}
                sub={`poprz. ${d.previous.position.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} (niżej = lepiej)`}
              />
            </div>
            <DailyBars
              label="Kliknięcia z Google dziennie"
              unit="kliknięć"
              from={range.from}
              to={range.to}
              points={d.daily.map((p) => ({ date: p.date, value: p.clicks }))}
            />
            <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
              <RowsTable title="Zapytanie" rows={d.queries} withPosition />
              <RowsTable title="Strona" rows={d.pages} withPosition />
            </div>
          </>
        )}
      </Source>

      <Source
        title="Google — bezpłatne wyniki produktowe"
        report={shopping}
        note="Merchant Center: karty produktów w zakładce Zakupy i w wynikach Google."
      >
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3 [&>*]:min-w-0">
              <Stat
                label="Kliknięcia"
                value={int(d.current.clicks)}
                current={d.current.clicks}
                previous={d.previous.clicks}
              />
              <Stat
                label="Wyświetlenia"
                value={int(d.current.impressions)}
                current={d.current.impressions}
                previous={d.previous.impressions}
              />
              <Stat
                label="CTR"
                value={pct(d.current.impressions ? d.current.clicks / d.current.impressions : 0)}
              />
            </div>
            <DailyBars
              label="Wyświetlenia produktów w Google dziennie"
              unit="wyświetleń"
              from={range.from}
              to={range.to}
              points={d.daily.map((p) => ({ date: p.date, value: p.impressions }))}
            />
            <RowsTable title="Produkt" rows={d.products} />
          </>
        )}
      </Source>

      <Source
        title="Google Analytics"
        report={analytics}
        note="Tylko odwiedzający, którzy zgodzili się na cookies analityczne — realny ruch jest większy."
      >
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3 [&>*]:min-w-0">
              <Stat
                label="Sesje"
                value={int(d.current.sessions)}
                current={d.current.sessions}
                previous={d.previous.sessions}
              />
              <Stat
                label="Zakupy (GA4)"
                value={int(d.current.purchases)}
                sub={`poprz. ${int(d.previous.purchases)}`}
              />
              <Stat
                label="Sesje z asystentów AI"
                value={int(d.aiSources.reduce((s, r) => s + r.sessions, 0))}
                sub={d.aiSources.map((r) => r.source).join(", ") || "brak"}
              />
            </div>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead className={table.thead}>
                  <tr>
                    <th className={table.th}>Kanał</th>
                    <th className={cn(table.th, "text-right")}>Sesje</th>
                    <th className={cn(table.th, "text-right")}>Zakupy</th>
                  </tr>
                </thead>
                <tbody>
                  {d.channels.map((c) => (
                    <tr key={c.channel} className={table.tr}>
                      <td className={table.td}>{GA_CHANNELS[c.channel] ?? c.channel}</td>
                      <td className={cn(table.td, "text-right tabular-nums")}>{int(c.sessions)}</td>
                      <td className={cn(table.td, "text-right tabular-nums")}>
                        {int(c.purchases)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Source>
    </div>
  );
}

function Source<T>({
  title,
  note,
  report,
  children,
}: {
  title: string;
  note: string;
  report: Report<T>;
  children: (data: T) => React.ReactNode;
}) {
  return (
    <Panel
      title={title}
      actions={
        "data" in report && (
          <span className="text-xs text-muted-foreground">
            pobrano {formatDateTime(new Date(report.fetchedAt))}
          </span>
        )
      }
      bodyClassName="space-y-4"
    >
      <p className="text-xs text-muted-foreground">{note}</p>
      {"data" in report ? (
        children(report.data)
      ) : (
        <p className="text-sm text-destructive">Nie udało się pobrać danych: {report.error}</p>
      )}
    </Panel>
  );
}

function RowsTable({
  title,
  rows,
  withPosition,
}: {
  title: string;
  rows: Row[];
  withPosition?: boolean;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Brak danych.</p>;
  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead className={table.thead}>
          <tr>
            <th className={table.th}>{title}</th>
            <th className={cn(table.th, "text-right")}>Klik.</th>
            <th className={cn(table.th, "text-right")}>Wyśw.</th>
            {withPosition && <th className={cn(table.th, "text-right")}>Poz.</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={table.tr}>
              <td className={cn(table.td, "max-w-72")}>
                <div className="truncate" title={r.key}>
                  {r.key}
                </div>
              </td>
              <td className={cn(table.td, "text-right tabular-nums")}>{int(r.clicks)}</td>
              <td className={cn(table.td, "text-right tabular-nums")}>{int(r.impressions)}</td>
              {withPosition && (
                <td className={cn(table.td, "text-right tabular-nums")}>
                  {r.position?.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
