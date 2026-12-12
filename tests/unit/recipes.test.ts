import { describe, expect, it } from "vitest";
import { readSteps, saveRecipeSchema } from "@/features/recipes/schema";
import { buildRecipeJsonLd } from "@/lib/seo";

const base = {
  slug: "matcha-latte",
  titlePl: "Matcha latte",
  excerptPl: "Kremowa matcha latte na ciepło w pięć minut, z mlekiem roślinnym.",
  introPl: "",
  ingredients: [{ namePl: "matcha", amountPl: "1 łyżeczka" }],
  steps: [{ text: "Roztrzep matchę z wodą." }],
  images: [],
  tags: ["napoje" as const],
  faqPl: [],
  isPublished: false,
};

describe("saveRecipeSchema", () => {
  it("accepts a draft without a photo", () => {
    expect(saveRecipeSchema.safeParse(base).success).toBe(true);
  });

  it("refuses to publish without a photo", () => {
    const result = saveRecipeSchema.safeParse({ ...base, isPublished: true });
    expect(result.success).toBe(false);
  });

  it("publishes with a photo", () => {
    const result = saveRecipeSchema.safeParse({
      ...base,
      isPublished: true,
      images: ["https://res.cloudinary.com/x/image/upload/v1/a.jpg"],
    });
    expect(result.success).toBe(true);
  });
});

describe("readSteps", () => {
  it("keeps only well-formed steps", () => {
    expect(readSteps([{ text: "a" }, { nope: 1 }, null])).toEqual([{ text: "a" }]);
    expect(readSteps("x")).toEqual([]);
  });
});

describe("buildRecipeJsonLd", () => {
  const ld = buildRecipeJsonLd({
    name: "Matcha latte",
    description: "Opis",
    path: "/przepisy/matcha-latte",
    images: ["/images/a.jpg"],
    datePublished: new Date("2026-12-12T10:00:00Z"),
    prepMinutes: 5,
    cookMinutes: 0,
    recipeYield: "1 kubek",
    ingredients: ["1 łyżeczka matcha"],
    steps: ["Roztrzep", "Dolej mleko"],
    category: "Napoje",
  });

  it("uses ISO durations and numbered steps", () => {
    expect(ld["@type"]).toBe("Recipe");
    expect(ld.prepTime).toBe("PT5M");
    expect(ld.cookTime).toBe("PT0M");
    expect(ld.totalTime).toBe("PT5M");
    expect(ld.recipeInstructions).toHaveLength(2);
    expect(ld.recipeInstructions[1]).toMatchObject({ "@type": "HowToStep", position: 2 });
    expect(ld.recipeIngredient).toEqual(["1 łyżeczka matcha"]);
  });
});
