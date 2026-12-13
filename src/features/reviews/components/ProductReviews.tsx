import Link from "next/link";
import { SectionHeading } from "@/components/SectionHeading";
import { pluralize } from "../lib/plural";
import { Stars } from "./Stars";

type Props = {
  average: number | null;
  count: number;
  items: { id: string; authorName: string; rating: number; content: string; createdAt: Date }[];
};

const dateFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" });

export function ProductReviews({ average, count, items }: Props) {
  return (
    <section id="opinie" aria-labelledby="opinie-heading" className="scroll-mt-28 lg:scroll-mt-44">
      <SectionHeading id="opinie-heading" size="page" title="Opinie klientów" />
      {count > 0 && average ? (
        <>
          <div className="mt-3 flex items-center gap-3">
            <Stars rating={average} className="size-5" />
            <span className="text-sm text-muted-foreground">
              <span className="tabular-nums">{average.toFixed(1).replace(".", ",")}</span> / 5 ·{" "}
              {count} {pluralize(count)}
            </span>
          </div>
          <ul className="mt-4 space-y-4">
            {items.map((r) => (
              <li key={r.id} className="rounded-2xl bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars rating={r.rating} />
                  <span className="text-sm font-medium text-foreground">{r.authorName}</span>
                  <span className="text-xs text-muted-foreground">
                    {dateFormat.format(r.createdAt)} · zweryfikowany zakup
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                  {r.content}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Ten produkt nie ma jeszcze opinii.</p>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Opinie mogą wystawiać wyłącznie klienci, którzy kupili produkt w naszym sklepie – link do
        formularza wysyłamy po dostarczeniu zamówienia. Publikujemy opinie pozytywne i negatywne bez
        zmian w treści; nie publikujemy wulgaryzmów, danych osobowych ani obietnic leczenia.{" "}
        <Link href="/regulamin#opinie" className="underline hover:text-foreground">
          Zasady opinii
        </Link>
      </p>
    </section>
  );
}
