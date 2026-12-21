import { describe, expect, it } from "vitest";
import { sellableStock } from "@/features/products/lib/availability";

describe("sellableStock", () => {
  it("returns the real stock when the variant is available", () => {
    expect(sellableStock({ stock: 7, isUnavailable: false })).toBe(7);
  });

  it("returns 0 when the admin marked the variant unavailable", () => {
    expect(sellableStock({ stock: 7, isUnavailable: true })).toBe(0);
  });
});
