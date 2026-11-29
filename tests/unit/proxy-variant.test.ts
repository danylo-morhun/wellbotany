import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { variantRewrite } from "@/proxy";

const rewrite = (path: string) =>
  variantRewrite(new NextRequest(`https://wellbotany.pl${path}`))?.toString() ?? null;

describe("variantRewrite", () => {
  it("serves ?wariant= from the per-variant render, keeping other params", () => {
    expect(rewrite("/produkt/kurkuma?wariant=cmtrblqly003hemfnykmczz8h&utm_source=google")).toBe(
      "https://wellbotany.pl/produkt/kurkuma/wariant/cmtrblqly003hemfnykmczz8h?utm_source=google",
    );
  });

  it("leaves other URLs alone", () => {
    expect(rewrite("/produkt/kurkuma")).toBeNull();
    expect(rewrite("/produkt/kurkuma?wariant=../../admin")).toBeNull();
    expect(rewrite("/katalog?wariant=cmtrblqly003hemfnykmczz8h")).toBeNull();
    expect(rewrite("/produkt/kurkuma/wariant/x?wariant=cmtrblqly003hemfnykmczz8h")).toBeNull();
  });
});
