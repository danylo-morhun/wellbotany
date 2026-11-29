import { describe, expect, it } from "vitest";
import { isBannedByGoogle } from "@/lib/google-policy";

describe("isBannedByGoogle", () => {
  it.each([
    "Melatonina 1 mg – 90 kaps.",
    "Sen kompleks Superior – ekstrakt z ashwagandhy, melatoniny, 30 kaps.",
    "Dobra Noc – MELATONINA 1 mg",
  ])("bans %s", (name) => {
    expect(isBannedByGoogle(name)).toBe(true);
  });

  it("keeps other sleep products", () => {
    expect(isBannedByGoogle("Ekstrakt z kozłka lekarskiego 420 mg – 90 kaps.")).toBe(false);
  });
});
