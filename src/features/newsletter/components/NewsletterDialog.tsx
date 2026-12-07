"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Check, X } from "lucide-react";
import { useRef } from "react";
import { PrivacyNote } from "@/components/PrivacyNote";
import { WELCOME_COUPON_VALID_DAYS, WELCOME_DISCOUNT_PERCENT } from "../lib/constants";
import { NewsletterForm } from "./NewsletterForm";

const PERKS = [
  "Kod rabatowy od razu na e-mail",
  "Promocje i nowości przed innymi",
  "Porady z naszego poradnika",
];

/** The welcome-discount dialog. Loaded by NewsletterPrompt when it first opens,
 * so the dialog library stays out of every page's first-load JS. */
export function NewsletterDialog({
  open,
  done,
  onClose,
  onSubscribed,
}: {
  open: boolean;
  done: boolean;
  onClose: () => void;
  onSubscribed: () => void;
}) {
  const popupRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-300 ease-out-strong data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup
          ref={popupRef}
          // Focus the dialog itself: no ring on the close button, no keyboard pop-up on phones
          initialFocus={popupRef}
          className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-card text-card-foreground shadow-float outline-none transition-[opacity,scale] spring data-[ending-style]:duration-150 data-[ending-style]:ease-out-strong data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none md:grid-cols-[5fr_6fr] print:hidden"
        >
          <div className="relative overflow-hidden bg-band px-6 py-7 text-band-foreground md:flex md:flex-col md:justify-center md:p-10">
            <div
              className="pointer-events-none absolute -right-14 -top-14 size-48 rounded-full bg-band-foreground/5"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-20 -left-12 size-56 rounded-full bg-band-foreground/5"
              aria-hidden="true"
            />
            <p className="relative font-heading text-6xl font-extrabold leading-none tracking-tight md:text-8xl">
              -{WELCOME_DISCOUNT_PERCENT}%
            </p>
            <p className="relative mt-2 text-lg font-semibold md:mt-3 md:text-xl">
              na pierwsze zakupy
            </p>
            <ul className="relative mt-8 hidden space-y-3 text-sm text-band-foreground/85 md:block">
              {PERKS.map((perk) => (
                <li key={perk} className="flex items-center gap-2.5">
                  <Check className="size-4 shrink-0" aria-hidden="true" />
                  {perk}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative px-6 py-7 md:flex md:flex-col md:justify-center md:p-10">
            <Dialog.Close
              aria-label="Zamknij"
              className="absolute right-3 top-3 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
            <Dialog.Title className="pr-8 font-heading text-2xl font-bold tracking-tight md:text-3xl">
              Zapisz się i odbierz rabat
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-muted-foreground">
              Podaj e-mail — wyślemy Ci jednorazowy kod -{WELCOME_DISCOUNT_PERCENT}% ważny{" "}
              {WELCOME_COUPON_VALID_DAYS} dni (nie łączy się z promocjami). Potem tylko promocje i
              porady, bez spamu.
            </Dialog.Description>
            <NewsletterForm variant="card" onSubscribed={onSubscribed} />
            <PrivacyNote
              consent
              purpose="Zapisując się, zgadzasz się na newsletter — e-mail przetwarzamy, aby wysyłać kod rabatowy, promocje i porady."
              className="mt-3 text-xs text-muted-foreground"
            />
            {!done && (
              <Dialog.Close className="mt-5 self-start text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Nie, dziękuję
              </Dialog.Close>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
