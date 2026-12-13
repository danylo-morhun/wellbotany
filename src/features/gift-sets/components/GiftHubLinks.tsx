import { ArrowRight, Gift, Package } from "lucide-react";
import Link from "next/link";
import { pageSectionTitleClass } from "@/components/SectionHeading";
import { formatPriceCompact, pluralPl } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  setCount: number;
  fromPln: number | null;
  builderActive: boolean;
};

const HUB_HREF = "/zestawy-prezentowe";
const BUILDER_HREF = "/zestawy-prezentowe/stworz";

function setsLabel(setCount: number, fromPln: number | null) {
  const sets = `${setCount} ${pluralPl(setCount, "gotowy zestaw", "gotowe zestawy", "gotowych zestawów")}`;
  return fromPln ? `${sets} od ${formatPriceCompact(fromPln)}` : sets;
}

/** Two ways on from the gift category: the ready-made sets and the builder.
 * Small pills under the heading, so they are seen before the products. */
export function GiftHubPills({ setCount, fromPln, builderActive }: Props) {
  if (setCount === 0 && !builderActive) return null;
  const pill =
    "group inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-transform spring-snappy active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";
  return (
    <nav aria-label="Więcej prezentów" className="mt-4 flex flex-wrap gap-2">
      {setCount > 0 && (
        <Link href={HUB_HREF} className={cn(pill, "bg-matcha-tint text-matcha-ink")}>
          <Package className="size-4" aria-hidden />
          {setsLabel(setCount, fromPln)}
        </Link>
      )}
      {builderActive && (
        <Link
          href={BUILDER_HREF}
          className={cn(pill, "bg-matcha-forest text-matcha-forest-foreground")}
        >
          <Gift className="size-4" aria-hidden />
          Złóż własny zestaw
        </Link>
      )}
    </nav>
  );
}

/** The same two ways as a band under the products, for shoppers who scrolled
 * through everything and did not find the gift yet. */
export function GiftHubBand({ setCount, fromPln, builderActive }: Props) {
  if (setCount === 0 && !builderActive) return null;
  return (
    <section
      aria-labelledby="gift-hub-h"
      className="relative isolate mt-12 overflow-hidden rounded-3xl bg-matcha-paper p-6 text-matcha-ink sm:p-8"
    >
      <div
        aria-hidden
        className="-z-10 absolute inset-0 opacity-[0.07] [background-image:linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] [background-size:48px_48px]"
      />
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="max-w-xl">
          <h2 id="gift-hub-h" className={cn(pageSectionTitleClass, "text-matcha-forest")}>
            Nie ma tu tego prezentu?
          </h2>
          <p className="mt-2 text-matcha-muted">
            {setCount > 0 && builderActive
              ? `Zobacz ${setsLabel(setCount, fromPln)} albo złóż własny: wybierasz produkty, my pakujemy.`
              : setCount > 0
                ? `Zobacz ${setsLabel(setCount, fromPln)}.`
                : "Złóż własny zestaw: wybierasz produkty, my pakujemy."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {builderActive && (
            <Link
              href={BUILDER_HREF}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-matcha-forest px-5 font-bold text-matcha-forest-foreground transition-transform spring-snappy active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <Gift className="size-4" aria-hidden />
              Złóż własny zestaw
            </Link>
          )}
          {setCount > 0 && (
            <Link
              href={HUB_HREF}
              className="group inline-flex min-h-11 items-center gap-1 font-bold text-matcha-forest underline-offset-4 hover:underline"
            >
              Gotowe zestawy
              <ArrowRight
                className="size-4 transition-transform spring-snappy group-hover:translate-x-0.5 motion-reduce:transition-none"
                aria-hidden
              />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
