import Image from "next/image";
import Link from "next/link";
import { DiscountBadge } from "@/components/ui/discount-badge";
import { formatPrice, pluralPl } from "@/lib/format";
import { discountPercent, omnibusNote, referencePrice } from "@/lib/omnibus";
import { cn } from "@/lib/utils";

export type GiftSetListItem = {
  slug: string;
  namePl: string;
  imageUrl: string | null;
  pricePln: number;
  comparePricePln: number | null;
  lowestPrice30dPln: number | null;
  itemCount: number | null;
  /** Defaults to the GiftSet page; the shop's own sets are products */
  href?: string;
  /** Price is the cheapest packaging option ("od 45 zł") */
  priceFrom?: boolean;
  /** Packshots of the first items — shown together when the set has no photo of its own */
  itemImages?: string[];
};

type Props = {
  giftSet: GiftSetListItem;
  /** h3 inside a page section that already has its own h2 */
  headingLevel?: 2 | 3;
};

export function GiftSetCard({ giftSet, headingLevel = 2 }: Props) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const struckPrice = referencePrice(giftSet);
  const lowestNote = omnibusNote(giftSet);
  const pct = discountPercent(giftSet);

  return (
    <Link
      href={giftSet.href ?? `/zestawy-prezentowe/${giftSet.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-card shadow-card transition-[box-shadow,transform] spring hover:-translate-y-0.5 hover:shadow-card-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-square overflow-hidden bg-card">
        {pct != null && <DiscountBadge percent={pct} variant="corner" />}
        {giftSet.imageUrl ? (
          <Image
            src={giftSet.imageUrl}
            alt={giftSet.namePl}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-contain p-5 transition-transform spring group-hover:scale-[1.05] motion-reduce:group-hover:scale-100"
          />
        ) : giftSet.itemImages?.length ? (
          <div className="flex h-full items-center justify-center bg-secondary/60 px-4">
            {giftSet.itemImages.slice(0, 3).map((url, i) => (
              <div
                key={url}
                className={cn(
                  "relative aspect-square w-[36%] shrink-0 overflow-hidden rounded-xl bg-card shadow-card",
                  i > 0 && "-ml-[6%]",
                  // The middle packshot sits in front and slightly larger
                  i === 1 ? "z-10 w-[42%]" : "translate-y-[6%]",
                )}
              >
                <Image
                  src={url}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 20vw, 12vw"
                  className="object-contain p-1.5 transition-transform spring group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <span className="text-sm">Brak zdjęcia</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 pt-2">
        <Heading className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
          {giftSet.namePl}
        </Heading>
        {giftSet.itemCount != null && (
          <p className="mt-1 text-xs text-muted-foreground">
            {giftSet.itemCount} {pluralPl(giftSet.itemCount, "produkt", "produkty", "produktów")}
          </p>
        )}

        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-base font-bold text-foreground">
            {giftSet.priceFrom && (
              <span className="text-sm font-normal text-muted-foreground">od </span>
            )}
            {formatPrice(giftSet.pricePln)}
          </span>
          {struckPrice != null && (
            <span className="text-sm text-muted-foreground line-through">
              {formatPrice(struckPrice)}
            </span>
          )}
        </div>
        {lowestNote && <p className="mt-0.5 text-xs text-muted-foreground">{lowestNote}</p>}
      </div>
    </Link>
  );
}
