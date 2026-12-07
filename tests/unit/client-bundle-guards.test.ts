import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Heavy libraries that once leaked into every page's first-load JS. Each is
// still used, but loaded on demand; these checks keep the static imports out.

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const files = sourceFiles("src").map((path) => ({ path, text: readFileSync(path, "utf8") }));
const importing = (pattern: RegExp) =>
  files.filter((f) => pattern.test(f.text)).map((f) => f.path.replaceAll("\\", "/"));

describe("client bundle guards", () => {
  it("imports sonner only through src/lib/toast.ts", () => {
    expect(importing(/^import (?!type )[^;]*from "sonner";/m)).toEqual([
      "src/components/ui/sonner.tsx",
    ]);
  });

  it("keeps zod out of the cart-discount rules the cart drawer imports", () => {
    expect(readFileSync("src/features/promotions/lib/tiered.ts", "utf8")).not.toMatch(/"zod"/);
  });

  it("loads the Sentry SDK on demand in client code", () => {
    const clientStatic = files
      .filter((f) => /^"use client"/.test(f.text) && /from "@sentry\//.test(f.text))
      .map((f) => f.path);
    expect(clientStatic).toEqual([]);
  });

  it("loads the dialogs on every page (drawers, newsletter) on demand", () => {
    for (const path of [
      "src/features/cart/components/CartIconClient.tsx",
      "src/features/wishlist/components/WishlistIconClient.tsx",
      "src/components/layout/MobileMenu.tsx",
      "src/features/newsletter/components/NewsletterPrompt.tsx",
    ]) {
      expect(readFileSync(path, "utf8"), path).not.toMatch(/components\/ui\/sheet"|@base-ui\//);
    }
  });
});
