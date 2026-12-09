import { ArrowRight, Gift, Truck } from "lucide-react";
import Link from "next/link";
import { GiftSetCard, type GiftSetListItem } from "@/features/gift-sets/components/GiftSetCard";
import { formatPriceCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { posterFont } from "./poster-font";

type Props = {
  giftSets: GiftSetListItem[];
  builderActive: boolean;
};

const BUILDER_HREF = "/zestawy-prezentowe/stworz";

// Christmas delivery promise (regulamin: 2 working days + carrier); shown until the day
const ORDER_FOR_CHRISTMAS_BY = "2026-12-16";
const ORDER_BY_LABEL = "środy 16.12";

/** Four-point sparkle, as on the gift banner */
function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("absolute fill-matcha-forest", className)}>
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
    </svg>
  );
}

/** Ready gift sets on the banner's look: paper with a faint grid, a forest wave under
 * the cards, the Christmas deadline as a coupon, and the builder next to it. */
export function HomeGiftSets({ giftSets, builderActive }: Props) {
  if (giftSets.length === 0 && !builderActive) return null;
  // Builder only: one compact band instead of a heading over a lonely banner
  if (giftSets.length === 0) return <BuilderBand />;

  const prices = giftSets.map((gs) => gs.pricePln);
  const from = Math.min(...prices);
  const to = Math.max(...prices);
  const beforeChristmas = new Date().toISOString().slice(0, 10) <= ORDER_FOR_CHRISTMAS_BY;

  return (
    <section
      aria-labelledby="gift-sets-h"
      className="relative isolate overflow-hidden rounded-[2rem] bg-matcha-paper p-5 text-matcha-ink sm:p-8 lg:p-10"
    >
      {/* Faint paper grid */}
      <div
        aria-hidden
        className="-z-10 absolute inset-0 opacity-[0.07] [background-image:linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] [background-size:56px_56px]"
      />
      {/* Forest wave behind the lower half of the cards */}
      <svg
        aria-hidden
        viewBox="0 0 1200 300"
        preserveAspectRatio="none"
        className="-z-10 absolute inset-x-0 bottom-0 h-[42%] w-full fill-matcha-forest"
      >
        <path d="M0 90C180 10 330 0 520 60s360 110 520 40c70-30 120-60 160-80V300H0Z" />
      </svg>
      <Sparkle className="top-6 right-[8%] size-6 sm:size-8" />
      <Sparkle className="top-[22%] right-[30%] hidden size-4 lg:block" />
      <Sparkle className="top-8 left-[46%] hidden size-5 md:block" />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <h2
            id="gift-sets-h"
            className={cn(
              posterFont.className,
              "text-[clamp(2.75rem,6vw,4.75rem)] text-matcha-forest uppercase leading-[0.9] tracking-[0.005em]",
            )}
          >
            Prezent gotowy
          </h2>
          <p className="mt-3 text-matcha-muted sm:text-lg">
            Zestawy, które składamy i pakujemy sami — w folię albo pudełko.{" "}
            <span className="font-semibold text-matcha-ink">
              {giftSets.length === 1
                ? `Za ${formatPriceCompact(from)}.`
                : `Od ${formatPriceCompact(from)} do ${formatPriceCompact(to)}.`}
            </span>
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 lg:items-end">
          {beforeChristmas && (
            <p className="flex items-center gap-3 rounded-2xl border-2 border-matcha-forest border-dashed bg-matcha-paper px-4 py-2.5 text-matcha-forest">
              <Truck className="size-5 shrink-0" aria-hidden />
              <span className="leading-tight">
                <span className="block font-bold">Zamów i opłać do {ORDER_BY_LABEL}</span>
                <span className="text-sm">dostawa przed Świętami</span>
              </span>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {builderActive && (
              <Link
                href={BUILDER_HREF}
                className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-matcha-forest px-5 font-bold text-matcha-forest-foreground transition-transform spring-snappy active:scale-[0.97] motion-reduce:transition-none"
              >
                <Gift className="size-4" aria-hidden />
                Złóż własny zestaw
              </Link>
            )}
            <Link
              href="/zestawy-prezentowe"
              className="group inline-flex min-h-11 items-center gap-1 font-bold text-matcha-forest underline-offset-4 hover:underline"
            >
              Wszystkie zestawy
              <ArrowRight
                className="size-4 transition-transform spring-snappy group-hover:translate-x-0.5 motion-reduce:transition-none"
                aria-hidden
              />
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-9 lg:grid-cols-4">
        {giftSets.map((gs) => (
          <GiftSetCard key={gs.href ?? gs.slug} giftSet={gs} headingLevel={3} />
        ))}
      </div>
    </section>
  );
}

function BuilderBand() {
  return (
    <section
      aria-labelledby="gift-sets-h"
      className="flex flex-col gap-4 rounded-2xl bg-primary p-5 text-primary-foreground sm:flex-row sm:items-center sm:gap-5 sm:px-6"
    >
      <div className="flex items-center gap-4 sm:flex-1">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
          <Gift className="size-6" aria-hidden />
        </span>
        <div>
          <h2 id="gift-sets-h" className="text-lg font-extrabold leading-snug tracking-tight">
            Zestawy prezentowe
          </h2>
          <p className="mt-0.5 text-sm text-primary-foreground/85">
            Wybierz produkty i stwórz prezent dopasowany do bliskiej osoby
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link
          href={BUILDER_HREF}
          className="group inline-flex h-11 items-center gap-2 rounded-full bg-primary-foreground px-5 text-sm font-semibold text-primary transition-transform spring-snappy active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          Złóż własny zestaw
          <ArrowRight
            className="size-4 transition-transform spring-snappy group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
            aria-hidden
          />
        </Link>
        <Link
          href="/zestawy-prezentowe"
          className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline"
        >
          Zobacz zestawy
        </Link>
      </div>
    </section>
  );
}
