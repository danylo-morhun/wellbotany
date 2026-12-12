"use client";

import { Star } from "lucide-react";
import Image from "next/image";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { PrivacyNote } from "@/components/PrivacyNote";
import { submitReviews } from "../actions";
import { REVIEW_MIN_LENGTH } from "../schema";

type Product = { id: string; namePl: string; image: string | null };
type Existing = { productId: string; rating: number; content: string; status: string };
type ExistingStore = { rating: number; content: string | null; status: string } | null;

type Props = {
  token: string;
  suggestedName: string;
  products: Product[];
  existing: Existing[];
  existingStore: ExistingStore;
};

type Draft = { rating: number; content: string };

function RatingStars({
  name,
  value,
  onChange,
}: {
  name: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <fieldset className="mt-4 flex gap-1">
      <legend className="sr-only">Ocena</legend>
      {[1, 2, 3, 4, 5].map((v) => (
        <label
          key={v}
          className="cursor-pointer rounded p-1 has-focus-visible:outline-2 has-focus-visible:outline-primary"
        >
          <input
            type="radio"
            name={name}
            value={v}
            checked={value === v}
            onChange={() => onChange(v)}
            className="sr-only"
          />
          <span className="sr-only">{v} na 5</span>
          <Star
            aria-hidden
            className={`size-7 ${v <= value ? "fill-primary text-primary" : "text-muted-foreground"}`}
          />
        </label>
      ))}
    </fieldset>
  );
}

export function ReviewForm({ token, suggestedName, products, existing, existingStore }: Props) {
  const locked = new Set(existing.filter((r) => r.status !== "PENDING").map((r) => r.productId));
  const [authorName, setAuthorName] = useState(suggestedName);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      existing.map((r) => [r.productId, { rating: r.rating, content: r.content }]),
    ),
  );
  const storeLocked = existingStore !== null && existingStore.status !== "PENDING";
  const [store, setStore] = useState<Draft>({
    rating: existingStore?.rating ?? 0,
    content: existingStore?.content ?? "",
  });
  const { execute, isPending, result, hasSucceeded } = useAction(submitReviews);

  const setDraft = (productId: string, patch: Partial<Draft>) =>
    setDrafts((d) => ({
      ...d,
      [productId]: { ...(d[productId] ?? { rating: 0, content: "" }), ...patch },
    }));

  const ready = Object.entries(drafts).filter(
    ([id, d]) => !locked.has(id) && d.rating > 0 && d.content.trim().length >= REVIEW_MIN_LENGTH,
  );
  const storeLength = store.content.trim().length;
  const storeReady =
    !storeLocked && store.rating > 0 && (storeLength === 0 || storeLength >= REVIEW_MIN_LENGTH);
  const total = ready.length + (storeReady ? 1 : 0);

  if (hasSucceeded) {
    return (
      <div className="rounded-2xl bg-card p-6 shadow-card">
        <h2 className="font-heading text-xl text-foreground">Dziękujemy za opinię!</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Opublikujemy ją po krótkiej weryfikacji. Możesz wrócić do tego linku i poprawić opinię,
          dopóki nie zostanie opublikowana.
        </p>
      </div>
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        execute({
          token,
          authorName,
          store: storeReady ? { rating: store.rating, content: store.content } : undefined,
          reviews: ready.map(([productId, d]) => ({
            productId,
            rating: d.rating,
            content: d.content,
          })),
        });
      }}
    >
      <div>
        <label htmlFor="authorName" className="block text-sm font-medium text-foreground">
          Podpis pod opinią
        </label>
        <input
          id="authorName"
          value={authorName}
          onChange={(e) => setAuthorName(e.target.value)}
          maxLength={40}
          required
          className="mt-1 w-full max-w-xs rounded-lg border border-input bg-background px-3 py-2 text-sm"
        />
        <p className="mt-1 text-xs text-muted-foreground">Np. imię i pierwsza litera nazwiska.</p>
      </div>

      <fieldset className="rounded-2xl bg-card p-5 shadow-card">
        <legend className="sr-only">Zakupy w Well Botany</legend>
        <p className="font-medium text-foreground">Jak oceniasz zakupy w Well Botany?</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Zamawianie, dostawa, pakowanie, kontakt z nami.
        </p>
        {storeLocked ? (
          <p className="mt-3 text-sm text-muted-foreground">Te zakupy zostały już ocenione.</p>
        ) : (
          <>
            <RatingStars
              name="rating-store"
              value={store.rating}
              onChange={(rating) => setStore((s) => ({ ...s, rating }))}
            />
            <textarea
              value={store.content}
              onChange={(e) => setStore((s) => ({ ...s, content: e.target.value }))}
              rows={3}
              maxLength={2000}
              placeholder="Komentarz (nieobowiązkowy)"
              aria-label="Opinia o zakupach w Well Botany"
              className="mt-3 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </>
        )}
      </fieldset>

      {products.map((product) => {
        const draft = drafts[product.id] ?? { rating: 0, content: "" };
        const isLocked = locked.has(product.id);
        return (
          <fieldset key={product.id} className="rounded-2xl bg-card p-5 shadow-card">
            <legend className="sr-only">{product.namePl}</legend>
            <div className="flex items-center gap-4">
              {product.image && (
                <div className="relative size-16 shrink-0">
                  <Image src={product.image} alt="" fill sizes="64px" className="object-contain" />
                </div>
              )}
              <p className="font-medium text-foreground">{product.namePl}</p>
            </div>
            {isLocked ? (
              <p className="mt-3 text-sm text-muted-foreground">Ten produkt został już oceniony.</p>
            ) : (
              <>
                <RatingStars
                  name={`rating-${product.id}`}
                  value={draft.rating}
                  onChange={(rating) => setDraft(product.id, { rating })}
                />
                <textarea
                  value={draft.content}
                  onChange={(e) => setDraft(product.id, { content: e.target.value })}
                  rows={3}
                  maxLength={2000}
                  placeholder="Jak sprawdza się produkt? Smak, forma, wygoda stosowania…"
                  aria-label={`Opinia o produkcie ${product.namePl}`}
                  className="mt-3 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </>
            )}
          </fieldset>
        );
      })}

      {result.serverError && <p className="text-sm text-destructive">{result.serverError}</p>}
      {result.validationErrors && (
        <p className="text-sm text-destructive">
          Sprawdź formularz – opinia o produkcie musi mieć ocenę i co najmniej {REVIEW_MIN_LENGTH}{" "}
          znaków; komentarz o zakupach – co najmniej {REVIEW_MIN_LENGTH} znaków albo pusty.
        </p>
      )}

      <button
        type="submit"
        disabled={isPending || total === 0 || authorName.trim().length < 2}
        className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-deep disabled:opacity-50"
      >
        {isPending ? "Wysyłanie…" : `Wyślij opinie (${total})`}
      </button>
      <p className="text-xs text-muted-foreground">
        Opinie publikujemy po weryfikacji. Pod opinią pokażemy wyłącznie podany podpis — nie wpisuj
        pełnego nazwiska.
      </p>
      <PrivacyNote
        consent
        purpose="Wysyłając opinię, zgadzasz się na jej publikację z podpisem; dane z zamówienia służą tylko do potwierdzenia, że opinia pochodzi od kupującego."
      />
    </form>
  );
}
