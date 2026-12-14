import { describe, expect, it, vi } from "vitest";

// The real unstable_cache stores results as JSON, so a cache hit returns Dates as strings.
vi.mock("next/cache", () => ({
  unstable_cache:
    <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> =>
      JSON.parse(JSON.stringify(await fn(...args))),
}));

const createdAt = new Date("2026-12-12T12:00:00Z");
const row = { id: "r1", authorName: "Anna K.", rating: 5, content: "Super", createdAt };

vi.mock("@/lib/prisma", () => ({
  prisma: {
    review: {
      findMany: vi.fn(async () => [{ ...row, product: null }]),
      aggregate: vi.fn(async () => ({ _avg: { rating: 5 }, _count: 1 })),
    },
    storeReview: {
      findMany: vi.fn(async () => [{ ...row, id: "s1" }]),
      aggregate: vi.fn(async () => ({ _avg: { rating: 5 }, _count: 1 })),
    },
  },
}));

const { getHomeReviews, getProductReviews } = await import("@/features/reviews/lib/queries");
const format = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" });

describe("review queries after a cache hit", () => {
  it("home reviews give Date createdAt that formats", async () => {
    const { items } = await getHomeReviews();
    expect(items).toHaveLength(2);
    for (const r of items) {
      expect(r.createdAt).toBeInstanceOf(Date);
      expect(r.createdAt.getTime()).toBe(createdAt.getTime());
      expect(() => format.format(r.createdAt)).not.toThrow();
    }
  });

  it("product reviews give Date createdAt", async () => {
    const { items } = await getProductReviews("p1");
    expect(items[0]?.createdAt).toBeInstanceOf(Date);
  });
});
