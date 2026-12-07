import { z } from "zod";
import type { Tier } from "./tiered";

// Validation for stored and submitted cart-value tiers. Kept apart from
// ./tiered.ts so the cart's client bundle does not pull in zod.

export const tierSchema = z.object({
  minPln: z.number().int().min(100),
  percent: z.number().int().min(1).max(50),
}) satisfies z.ZodType<Tier>;
export const tiersSchema = z.array(tierSchema).max(3);

/** Parses the stored JSON; anything malformed means no promotion. */
export function parseTiers(raw: unknown): Tier[] {
  const parsed = tiersSchema.safeParse(raw);
  return parsed.success ? [...parsed.data].sort((a, b) => a.minPln - b.minPln) : [];
}
