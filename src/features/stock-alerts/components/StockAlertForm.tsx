"use client";

import { Bell } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useId, useState } from "react";
import { PrivacyNote } from "@/components/PrivacyNote";
import { toast } from "@/lib/toast";
import { subscribeToStockAlert } from "../actions";

/** Shown in place of the quantity picker when the chosen variant is sold out. */
export function StockAlertForm({ variantId }: { variantId: string }) {
  const inputId = useId();
  const [email, setEmail] = useState("");
  // Keyed by variant: switching to another sold-out variant shows the form again
  const [doneFor, setDoneFor] = useState<{ id: string; confirmed: boolean } | null>(null);

  const { execute, isExecuting } = useAction(subscribeToStockAlert, {
    onSuccess: ({ data, input }) =>
      setDoneFor({ id: input.variantId, confirmed: data?.confirmed ?? false }),
    onError: ({ error }) => {
      toast.error("Błąd", {
        description:
          error.validationErrors?.email?._errors?.[0] ??
          error.serverError ??
          "Spróbuj ponownie później",
      });
    },
  });

  if (doneFor?.id === variantId) {
    return (
      <p
        role="status"
        className="rounded-lg bg-primary/10 px-4 py-3 text-sm animate-pop-in motion-reduce:animate-none"
      >
        {doneFor.confirmed
          ? "✓ Gotowe! Napiszemy, gdy produkt wróci do sprzedaży."
          : "✓ Sprawdź e-mail i potwierdź powiadomienie — zajrzyj też do folderu Oferty lub Spam."}
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        execute({ variantId, email });
      }}
      className="space-y-2"
    >
      <label htmlFor={inputId} className="block text-sm font-medium">
        Powiadom mnie, gdy będzie dostępny
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="twoj@email.pl"
          className="min-w-0 flex-1 rounded-lg border border-input bg-background px-4 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <button
          type="submit"
          disabled={isExecuting}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary px-4 py-2.5 text-sm font-medium text-primary transition-press hover:bg-primary/10 active:scale-[0.97] disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          <Bell className="size-4" aria-hidden />
          {isExecuting ? "Zapisywanie…" : "Powiadom mnie"}
        </button>
      </div>
      <PrivacyNote
        consent
        purpose="Dane przetwarzamy, aby wysłać Ci jedną wiadomość, gdy produkt wróci do sprzedaży."
      />
    </form>
  );
}
