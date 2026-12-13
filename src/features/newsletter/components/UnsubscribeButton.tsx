"use client";

import { useAction } from "next-safe-action/hooks";
import { Cta } from "@/components/ui/cta";
import { unsubscribeFromNewsletter } from "../actions";

export function UnsubscribeButton({ email, token }: { email: string; token: string }) {
  const { execute, result, isPending } = useAction(unsubscribeFromNewsletter);

  if (result.data?.success)
    return (
      <p className="font-medium text-primary" role="status">
        ✓ Wypisaliśmy {email} z newslettera.
      </p>
    );

  return (
    <div className="space-y-3">
      <Cta onClick={() => execute({ email, token })} disabled={isPending}>
        {isPending ? "Wypisywanie…" : "Wypisz mnie z newslettera"}
      </Cta>
      {result.serverError && <p className="text-sm text-destructive">{result.serverError}</p>}
    </div>
  );
}
