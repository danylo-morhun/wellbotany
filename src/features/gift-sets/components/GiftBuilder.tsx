"use client";

import type { GiftBuilderSettings } from "@prisma/client";
import { Check, Gift, Search, X } from "lucide-react";
import Image from "next/image";
import { useAction } from "next-safe-action/hooks";
import { useMemo, useState } from "react";
import { PAGE_EDGE } from "@/components/PageContainer";
import { chipClass } from "@/components/ui/chip";
import { Cta, ctaClass } from "@/components/ui/cta";
import { inputClass } from "@/components/ui/field";
import { useRefreshStorefront } from "@/features/session/components/StorefrontSessionProvider";
import { formatPrice } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { addCustomGiftSetToCart } from "../actions";
import { allocateGiftBoxPrice, giftBuilderTargetTotalPln } from "../lib/pricing";

export type GiftPoolItem = {
  variantId: string;
  productName: string;
  optionValue: string | null;
  pricePln: number;
  stock: number;
  imageUrl: string | null;
  /** Root category name, for the filter chips */
  group: string | null;
};

export type GiftPackagingOption = {
  id: string;
  namePl: string;
  extraPricePln: number;
  imageUrl: string | null;
};

const MESSAGE_MAX_LENGTH = 200;
/** Products shown per "Pokaż więcej" step: the list stays a few screens long (ui-rules rule 23) */
const PAGE_SIZE = 24;

/** Lower-case, no Polish diacritics: "Żurawina" matches "zurawina" */
function fold(text: string): string {
  return text
    .toLocaleLowerCase("pl")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ł/g, "l");
}

type Props = {
  settings: Pick<
    GiftBuilderSettings,
    "namePl" | "pricingMode" | "boxPricePln" | "discountPercent" | "minItems" | "maxItems"
  >;
  pool: GiftPoolItem[];
  packagings: GiftPackagingOption[];
};

export function GiftBuilder({ settings, pool, packagings }: Props) {
  const refresh = useRefreshStorefront();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [packagingId, setPackagingId] = useState(packagings[0]?.id ?? "");
  const [giftMessage, setGiftMessage] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);

  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of pool)
      if (item.group) counts.set(item.group, (counts.get(item.group) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [pool]);

  const matches = useMemo(() => {
    const q = fold(query.trim());
    return pool.filter(
      (item) =>
        (!group || item.group === group) &&
        (!q || fold(`${item.productName} ${item.optionValue ?? ""}`).includes(q)),
    );
  }, [pool, query, group]);
  const visible = matches.slice(0, shown);

  function changeFilter(next: { query?: string; group?: string | null }) {
    if (next.query !== undefined) setQuery(next.query);
    if (next.group !== undefined) setGroup(next.group);
    setShown(PAGE_SIZE);
  }

  const { execute, isExecuting } = useAction(addCustomGiftSetToCart, {
    onSuccess: () => {
      void refresh();
      setSelectedIds([]);
      setGiftMessage("");
      toast.success("Zestaw dodany do koszyka", {
        duration: 4000,
        action: {
          label: "Otwórz koszyk →",
          onClick: () => window.dispatchEvent(new Event("cart:open")),
        },
      });
    },
    onError: ({ error }) => {
      toast.error("Błąd", { description: error.serverError ?? "Nie udało się dodać zestawu" });
    },
  });

  function toggle(variantId: string) {
    setSelectedIds((prev) => {
      if (prev.includes(variantId)) return prev.filter((id) => id !== variantId);
      if (prev.length >= settings.maxItems) return prev;
      return [...prev, variantId];
    });
  }

  const components = useMemo(
    () =>
      selectedIds
        .map((id) => pool.find((p) => p.variantId === id))
        .filter((p): p is GiftPoolItem => p != null)
        .map((p) => ({ variantId: p.variantId, quantity: 1, unitPricePln: p.pricePln })),
    [selectedIds, pool],
  );

  const selectedPackaging = packagings.find((p) => p.id === packagingId);
  const target =
    giftBuilderTargetTotalPln(settings, components) + (selectedPackaging?.extraPricePln ?? 0);
  const { totalPln } = allocateGiftBoxPrice(components, target);

  const meetsMin = selectedIds.length >= settings.minItems;
  const atMax = selectedIds.length >= settings.maxItems;
  const canSubmit = meetsMin && packagingId !== "" && !isExecuting;
  const selectedItems = selectedIds
    .map((id) => pool.find((p) => p.variantId === id))
    .filter((p): p is GiftPoolItem => p != null);

  return (
    <div className="grid gap-8 max-lg:pb-24 lg:grid-cols-[1fr_320px]">
      <div className="space-y-10">
        <div>
          <h2 className="mb-3 text-lg font-semibold">1. Wybierz produkty</h2>
          <div className="mb-4 space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(e) => changeFilter({ query: e.target.value })}
                placeholder="Szukaj produktu, np. herbata, czekolada, magnez"
                aria-label="Szukaj produktu do zestawu"
                className={cn(inputClass, "pl-9")}
              />
            </div>
            {/* Phones: one row that scrolls sideways, so the chips do not push the products down */}
            {groups.length > 1 && (
              <fieldset className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
                <legend className="sr-only">Kategoria</legend>
                {[null, ...groups].map((g) => (
                  <button
                    key={g ?? "all"}
                    type="button"
                    aria-pressed={group === g}
                    onClick={() => changeFilter({ group: g })}
                    className={chipClass(group === g, "shrink-0")}
                  >
                    {g ?? "Wszystkie"}
                  </button>
                ))}
              </fieldset>
            )}
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {matches.length === pool.length
                ? `${pool.length} produktów`
                : `Znaleziono: ${matches.length}`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {visible.map((item) => {
              const selected = selectedIds.includes(item.variantId);
              const outOfStock = item.stock <= 0;
              const disabled = outOfStock || (!selected && atMax);
              return (
                <button
                  key={item.variantId}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => toggle(item.variantId)}
                  className={`relative flex flex-col overflow-hidden rounded-2xl bg-card text-left shadow-card transition-[box-shadow,transform] spring disabled:cursor-not-allowed disabled:opacity-40 ${
                    selected
                      ? "ring-2 ring-primary"
                      : "hover:-translate-y-0.5 hover:shadow-card-hover motion-reduce:hover:translate-y-0"
                  }`}
                >
                  <div className="relative aspect-square overflow-hidden bg-card">
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.productName}
                        fill
                        sizes="(max-width: 640px) 50vw, 33vw"
                        className="object-contain p-4"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        Brak zdjęcia
                      </div>
                    )}
                    {selected && (
                      <div className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3.5" strokeWidth={2.5} />
                      </div>
                    )}
                    {outOfStock && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                        <span className="rounded-full bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-float">
                          Niedostępny
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                      {item.productName}
                      {item.optionValue ? ` — ${item.optionValue}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatPrice(item.pricePln)}
                    </p>
                  </div>
                </button>
              );
            })}
            {visible.length === 0 && (
              <p className="col-span-full py-12 text-center text-sm text-muted-foreground">
                {pool.length === 0
                  ? "Brak produktów dostępnych do zestawu"
                  : "Nic nie znaleźliśmy — zmień wyszukiwanie lub kategorię"}
              </p>
            )}
          </div>
          {matches.length > shown && (
            <div className="mt-6 flex justify-center">
              <Cta tone="secondary" onClick={() => setShown((n) => n + PAGE_SIZE)}>
                Pokaż więcej ({matches.length - shown})
              </Cta>
            </div>
          )}
        </div>

        <div>
          <h2 id="gift-step-2" className="mb-3 scroll-mt-28 text-lg font-semibold">
            2. Wybierz opakowanie
          </h2>
          {packagings.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {packagings.map((p) => {
                const selected = p.id === packagingId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPackagingId(p.id)}
                    className={`flex flex-col overflow-hidden rounded-2xl bg-card text-left shadow-card transition-[box-shadow,transform] spring ${
                      selected
                        ? "ring-2 ring-primary"
                        : "hover:-translate-y-0.5 hover:shadow-card-hover motion-reduce:hover:translate-y-0"
                    }`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-card">
                      {p.imageUrl ? (
                        <Image
                          src={p.imageUrl}
                          alt={p.namePl}
                          fill
                          sizes="(max-width: 640px) 50vw, 33vw"
                          className="object-contain p-4"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                          Brak zdjęcia
                        </div>
                      )}
                      {selected && (
                        <div className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-3.5" strokeWidth={2.5} />
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-semibold leading-snug text-foreground">
                        {p.namePl}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {p.extraPricePln > 0 ? `+${formatPrice(p.extraPricePln)}` : "Gratis"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Brak dostępnych opakowań — skontaktuj się z nami, aby dokończyć zamówienie.
            </p>
          )}
        </div>

        <div>
          <h2 className="mb-3 text-lg font-semibold">3. Dodaj wiadomość (opcjonalnie)</h2>
          <textarea
            value={giftMessage}
            onChange={(e) => setGiftMessage(e.target.value.slice(0, MESSAGE_MAX_LENGTH))}
            placeholder="Np. Wszystkiego najlepszego! Dbaj o siebie."
            rows={3}
            aria-label="Wiadomość do zestawu"
            className={inputClass}
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">
            {giftMessage.length}/{MESSAGE_MAX_LENGTH}
          </p>
        </div>
      </div>

      <div id="gift-summary" className="scroll-mt-28 lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl bg-card p-5 shadow-card">
          <div className="flex items-center gap-2">
            <Gift className="size-4 text-primary" />
            <h2 className="text-lg font-semibold">{settings.namePl}</h2>
          </div>

          <p className="mt-2 text-sm text-muted-foreground">
            Wybrano {selectedIds.length} / {settings.maxItems} produktów
            {!meetsMin && ` (min. ${settings.minItems})`}
          </p>
          {selectedItems.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {selectedItems.map((item) => (
                <li key={item.variantId} className="flex items-start gap-2 text-sm">
                  <span className="line-clamp-2 flex-1">{item.productName}</span>
                  <button
                    type="button"
                    onClick={() => toggle(item.variantId)}
                    aria-label={`Usuń ${item.productName}`}
                    className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!selectedPackaging && packagings.length > 0 && (
            <p className="mt-1 text-sm text-destructive">Wybierz opakowanie</p>
          )}

          <div className="mt-4 flex justify-between border-t border-border pt-4 text-base">
            <span className="font-semibold">Razem</span>
            <span className="font-bold">{formatPrice(totalPln)}</span>
          </div>

          <Cta
            size="lg"
            wide
            disabled={!canSubmit}
            onClick={() =>
              execute({
                items: selectedIds.map((variantId) => ({ variantId, quantity: 1 })),
                packagingId,
                giftMessage: giftMessage.trim() || undefined,
              })
            }
            className="mt-4"
          >
            {isExecuting ? "Dodawanie…" : "Dodaj zestaw do koszyka"}
          </Cta>
        </div>
      </div>

      {/* Phones: the summary sits after the whole list, so a bar keeps the count and the way on */}
      {selectedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 py-3 backdrop-blur-sm lg:hidden">
          <div className={cn(PAGE_EDGE, "flex items-center justify-between gap-3")}>
            <div className="text-sm">
              <p className="font-semibold">
                Wybrano {selectedIds.length} / {settings.maxItems}
              </p>
              <p className="text-muted-foreground">{formatPrice(totalPln)}</p>
            </div>
            <a
              href={meetsMin ? "#gift-step-2" : undefined}
              aria-disabled={!meetsMin}
              className={cn(ctaClass(), !meetsMin && "pointer-events-none opacity-50")}
            >
              {meetsMin
                ? "Dalej: opakowanie"
                : `Wybierz jeszcze ${settings.minItems - selectedIds.length}`}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
