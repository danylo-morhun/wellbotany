import Link from "next/link";
import { SectionHeading } from "@/components/SectionHeading";
import { Stars } from "@/features/reviews/components/Stars";
import { pluralize } from "@/features/reviews/lib/plural";
import type { getHomeReviews } from "@/features/reviews/lib/queries";

const MOBILE_LIMIT = 3;
const dateFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" });

type Props = Awaited<ReturnType<typeof getHomeReviews>>;

/**
 * Newest approved reviews, unchanged, each labelled with what it is about: the shop
 * or one product. Picked by date only — a hand-picked set of the best ones would
 * misrepresent the reviews as a whole (UPNPR art. 7 pkt 26).
 */
export function HomeReviews({ items, storeAverage, storeCount }: Props) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="reviews-h" className="space-y-4">
      <SectionHeading id="reviews-h" title="Opinie klientów" />
      {storeAverage && storeCount > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Zakupy w Well Botany</span>
          <Stars rating={storeAverage} />
          <span>
            <span className="tabular-nums">{storeAverage.toFixed(1).replace(".", ",")}</span> / 5 ·{" "}
            {storeCount} {pluralize(storeCount)}
          </span>
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {items.map((r, i) => (
          <li
            key={r.id}
            className={`flex flex-col rounded-2xl bg-card p-4 shadow-card ${i >= MOBILE_LIMIT ? "max-sm:hidden" : ""}`}
          >
            <p className="text-xs font-semibold text-primary">
              {r.product === null ? (
                "Opinia o zakupach w sklepie"
              ) : r.product.status === "ACTIVE" ? (
                <Link href={`/produkt/${r.product.slug}`} className="hover:underline">
                  {r.product.namePl}
                </Link>
              ) : (
                r.product.namePl
              )}
            </p>
            <div className="mt-2">
              <Stars rating={r.rating} />
            </div>
            <p className="mt-2 flex-1 whitespace-pre-line text-sm text-muted-foreground">
              {r.content}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{r.authorName}</span> ·{" "}
              {dateFormat.format(r.createdAt)} · zweryfikowany zakup
            </p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Najnowsze opinie, bez wyboru i bez zmian w treści. Wystawiają je wyłącznie klienci, którzy
        złożyli u nas zamówienie – link do formularza wysyłamy po dostarczeniu.{" "}
        <Link href="/regulamin#opinie" className="underline hover:text-foreground">
          Zasady opinii
        </Link>
      </p>
    </section>
  );
}
