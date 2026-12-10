import { describe, expect, it } from "vitest";
import { baseScore, RANK, type RankInput, rankScores } from "@/features/catalog/lib/rank";

const now = new Date("2026-12-10T12:00:00Z");
const old = new Date("2026-01-01T00:00:00Z");
const p = (over: Partial<RankInput> = {}): RankInput => ({
  id: "p",
  brandId: null,
  createdAt: old,
  hasImage: true,
  inShop: false,
  onPromo: false,
  views: 0,
  ownSet: false,
  ...over,
});

describe("baseScore", () => {
  it("is 0 for an old on-demand product with a photo and no views", () => {
    expect(baseScore(p(), now)).toBe(0);
  });

  it("puts shelf stock above a fresh import", () => {
    const shelf = baseScore(p({ inShop: true }), now);
    const freshImport = baseScore(p({ createdAt: now }), now);
    expect(freshImport).toBe(RANK.freshMax);
    expect(shelf).toBeGreaterThan(freshImport);
  });

  it("caps views and sinks products without a photo", () => {
    expect(baseScore(p({ views: 1_000_000 }), now)).toBe(RANK.viewsMax);
    expect(baseScore(p({ hasImage: false, inShop: true }), now)).toBeLessThan(0);
  });

  it("puts own gift sets first", () => {
    expect(baseScore(p({ ownSet: true }), now)).toBeGreaterThan(
      baseScore(p({ inShop: true, onPromo: true, views: 1000, createdAt: now }), now),
    );
  });
});

describe("rankScores", () => {
  it("spreads a big brand: each next product of the brand loses a step, up to the cap", () => {
    const big = Array.from({ length: 30 }, (_, i) => p({ id: `b${i}`, brandId: "big" }));
    const solo = p({ id: "solo", brandId: "small" });
    const s = rankScores([...big, solo], now);
    expect(s.get("solo")).toBe(0);
    expect(
      [...big.map((x) => s.get(x.id))].sort((a, b) => (b ?? 0) - (a ?? 0)).slice(0, 3),
    ).toEqual([0, -RANK.brandStep, -2 * RANK.brandStep]);
    expect(Math.min(...big.map((x) => s.get(x.id) ?? 0))).toBe(-RANK.brandMax);
  });

  it("keeps the best product of a brand on top of that brand", () => {
    const s = rankScores(
      [p({ id: "a", brandId: "x" }), p({ id: "b", brandId: "x", inShop: true })],
      now,
    );
    expect(s.get("b")).toBe(RANK.inShop);
    expect(s.get("a")).toBe(-RANK.brandStep);
  });
});
