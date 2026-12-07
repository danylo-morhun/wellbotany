import { z } from "zod";

export const subscribeSchema = z.object({
  variantId: z.string().min(1).max(40),
  email: z.string().email("Podaj poprawny adres e-mail"),
});

export const linkSchema = z.object({
  id: z.string().min(1).max(40),
  token: z.string().min(10).max(100),
});
