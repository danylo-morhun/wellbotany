import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

// /produkt/<slug>?wariant=<id> must be an internal config rewrite, not a
// proxy.ts rewrite (that one 500s behind `next start -H 127.0.0.1`).
describe("variant rewrite", () => {
  it("maps ?wariant= to the per-variant render", async () => {
    const rewrites = await nextConfig.rewrites?.();
    const rule =
      rewrites && !Array.isArray(rewrites)
        ? rewrites.beforeFiles?.find((r) => r.source === "/produkt/:slug")
        : undefined;
    expect(rule?.destination).toBe("/produkt/:slug/wariant/:variant");
    const has = rule?.has?.[0];
    expect(has).toMatchObject({ type: "query", key: "wariant" });
    const value = new RegExp(`^${has && "value" in has ? has.value : ""}$`);
    expect(value.test("cmtrblqly003hemfnykmczz8h")).toBe(true);
    expect(value.test("../../admin")).toBe(false);
  });
});
