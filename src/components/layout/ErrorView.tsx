"use client";

import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { PageTitle } from "@/components/PageTitle";
import { Cta, ctaClass } from "@/components/ui/cta";
import { reportError } from "@/lib/report-error";

type Props = {
  error: Error & { digest?: string };
  retry: () => void;
  /** "div" inside a layout that already renders <main> */
  as?: "main" | "div";
};

/** Body of the error boundaries: 500 notice, retry and a way home. */
export function ErrorView({ error, retry, as: Root = "main" }: Props) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <Root className="flex min-h-[70dvh] flex-col items-center justify-center px-4 py-16 text-center">
      <p aria-hidden className="text-7xl font-extrabold tracking-tight text-destructive/20">
        500
      </p>
      <PageTitle className="mt-4">Coś poszło nie tak</PageTitle>
      <p className="mt-2 max-w-md text-muted-foreground">
        Wystąpił nieoczekiwany błąd. Spróbuj ponownie — jeśli problem się powtarza, skontaktuj się z
        nami.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Cta size="lg" onClick={() => retry()}>
          <RotateCcw className="size-4" aria-hidden />
          Spróbuj ponownie
        </Cta>
        <Link href="/" className={ctaClass({ tone: "secondary", size: "lg" })}>
          Strona główna
        </Link>
      </div>
    </Root>
  );
}
