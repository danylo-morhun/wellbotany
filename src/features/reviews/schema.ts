import { z } from "zod";

export const REVIEW_MIN_LENGTH = 10;

const storeReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  // Optional: stars alone are enough for the shop rating
  content: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v.length === 0 || v.length >= REVIEW_MIN_LENGTH, {
      message: `Napisz co najmniej ${REVIEW_MIN_LENGTH} znaków lub zostaw pole puste`,
    }),
});

export const submitReviewsSchema = z
  .object({
    token: z.string().min(20).max(100),
    authorName: z.string().trim().min(2, "Podaj imię").max(40),
    store: storeReviewSchema.optional(),
    reviews: z
      .array(
        z.object({
          productId: z.string().min(1),
          rating: z.number().int().min(1).max(5),
          content: z
            .string()
            .trim()
            .min(REVIEW_MIN_LENGTH, `Napisz co najmniej ${REVIEW_MIN_LENGTH} znaków`)
            .max(2000),
        }),
      )
      .max(50),
  })
  .refine((v) => v.reviews.length > 0 || v.store, {
    message: "Oceń zakupy albo co najmniej jeden produkt",
  });

export const moderateReviewSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["product", "store"]).default("product"),
  status: z.enum(["APPROVED", "REJECTED"]),
});

export const requestReviewSchema = z.object({ orderId: z.string().min(1) });

export type SubmitReviewsInput = z.input<typeof submitReviewsSchema>;
