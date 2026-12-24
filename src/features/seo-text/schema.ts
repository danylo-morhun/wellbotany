import { z } from "zod";

// What the daily SEO job may change, and nothing else: no prices, stock, URLs or page text
const MAX = { title: 70, desc: 170, brand: 600 };

// Medicinal claims are illegal for food supplements (Reg. 1169/2011 art. 7)
const MEDICINAL =
  /(?<!\p{L})(wy|u)?(lecz(y|ą|yć|enie|enia|niczy|nicze)|zapobiega|uzdrawia)(?!\p{L})/iu;

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(20)
    .max(max)
    .refine((s) => !/[<>\r\n]/.test(s), "Plain text on one line only")
    .refine((s) => !MEDICINAL.test(s), "Medicinal claim");

const slug = z.string().regex(/^[a-z0-9-]+$/);
/** The text now on the site; the edit is refused if it no longer matches. */
const before = z.string().nullable();
const title = z.object({ field: z.literal("metaTitlePl"), before, after: text(MAX.title) });
const desc = z.object({ field: z.literal("metaDescPl"), before, after: text(MAX.desc) });

export const seoTextEdit = z.union([
  z.object({ type: z.enum(["product", "post"]), slug }).and(z.union([title, desc])),
  z.object({
    type: z.literal("brand"),
    slug,
    field: z.literal("description"),
    before,
    after: text(MAX.brand),
  }),
]);

export const seoTextTarget = z.object({ type: z.enum(["product", "post", "brand"]), slug });
