import { z } from "zod";

/** Tags that filter /przepisy; the label is what the shop shows. */
export const RECIPE_TAGS = {
  napoje: "Napoje",
  sniadania: "Śniadania",
  desery: "Desery",
  przekaski: "Przekąski",
} as const;
export type RecipeTag = keyof typeof RECIPE_TAGS;

const minutes = z
  .number()
  .int()
  .min(0)
  .max(24 * 60)
  .optional();

export const saveRecipeSchema = z
  .object({
    id: z.string().optional(),
    slug: z
      .string()
      .min(3)
      .max(120)
      .regex(/^[a-z0-9-]+$/, "Tylko małe litery, cyfry i myślniki"),
    titlePl: z.string().trim().min(3).max(200),
    excerptPl: z.string().trim().min(20).max(300),
    metaTitlePl: z.string().trim().max(70).optional(),
    metaDescPl: z.string().trim().max(170).optional(),
    introPl: z.string().max(20000),
    ingredients: z
      .array(
        z.object({
          amountPl: z.string().trim().max(60).optional(),
          namePl: z.string().trim().min(1).max(160),
          productId: z.string().optional(),
        }),
      )
      .min(1, "Dodaj co najmniej jeden składnik")
      .max(40),
    steps: z
      .array(z.object({ text: z.string().trim().min(3).max(2000) }))
      .min(1, "Dodaj co najmniej jeden krok")
      .max(30),
    prepMinutes: minutes,
    cookMinutes: minutes,
    servings: z.number().int().min(1).max(100).optional(),
    yieldPl: z.string().trim().max(60).optional(),
    images: z.array(z.string().url()).max(10),
    tags: z.array(z.enum(Object.keys(RECIPE_TAGS) as [RecipeTag, ...RecipeTag[]])).max(4),
    faqPl: z
      .array(z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(2000) }))
      .max(20),
    isPublished: z.boolean(),
  })
  // Google shows a recipe rich result only with a photo; we publish only real dish photos
  .refine((r) => !r.isPublished || r.images.length > 0, {
    message: "Przepis bez zdjęcia nie może być opublikowany",
    path: ["images"],
  });

export const deleteRecipeSchema = z.object({ id: z.string().min(1) });

export type SaveRecipeInput = z.input<typeof saveRecipeSchema>;

export type RecipeStep = { text: string };

export function readSteps(value: unknown): RecipeStep[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (s): s is RecipeStep => typeof s === "object" && s !== null && typeof s.text === "string",
  );
}
