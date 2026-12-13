import { expect, type Page, test } from "@playwright/test";
import { seedActiveProduct } from "./helpers";

// Browser checks of docs/ui-rules.md that need rendered size and colour (decisions D10, D11).
// The static rules are in tests/unit/ui-rules.test.ts.

/** Dismiss the cookie banner so it does not count as part of the page. */
async function open(page: Page, url: string) {
  await page.goto(url);
  const reject = page.getByRole("button", { name: "Odrzucam" });
  if (await reject.isVisible().catch(() => false)) await reject.click();
}

/**
 * Text links and buttons under 24×24 px that have no 24 px spacing around them
 * (WCAG 2.2 SC 2.5.8). Inline links inside a sentence are exempt, as in the SC.
 */
function smallTargets(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("main a[href], main button")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden") continue;
      const inSentence =
        el.tagName === "A" && style.display === "inline" && el.parentElement?.tagName === "P";
      if (inSentence) continue;
      if (r.height < 24 || r.width < 24)
        out.push(
          `${el.textContent?.trim().slice(0, 40)} ${Math.round(r.width)}×${Math.round(r.height)}`,
        );
    }
    return out;
  });
}

/** Text under 4.5:1 against the nearest solid background (WCAG 1.4.3), large text 3:1. */
function lowContrast(page: Page) {
  return page.evaluate(() => {
    const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
    const rgba = (c: string): number[] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el: Element | null): number[] | null => {
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage !== "none") return null; // photo or gradient: cannot judge
        const c = rgba(s.backgroundColor);
        if (c[3] === 255) return c;
      }
      return [255, 255, 255, 255];
    };
    const out: string[] = [];
    const walker = document.createTreeWalker(
      document.querySelector("main") ?? document.body,
      NodeFilter.SHOW_TEXT,
    );
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim()) continue;
      seen.add(el);
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || s.visibility === "hidden" || Number(s.opacity) < 1) continue;
      if (el.closest("[disabled],[aria-disabled=true],.sr-only,.line-through,del,s")) continue;
      const bg = bgOf(el);
      if (!bg) continue;
      const fg = rgba(s.color);
      if (fg[3] < 255) {
        const a = fg[3] / 255;
        for (let i = 0; i < 3; i++) fg[i] = fg[i] * a + bg[i] * (1 - a);
      }
      const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const size = Number.parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5))
        out.push(`${n.textContent.trim().slice(0, 40)} ${ratio.toFixed(2)}`);
    }
    return out;
  });
}

/** Filled teal buttons and links in the first screen (D10: one primary action per view). */
function filledTealInView(page: Page) {
  return page.evaluate(() => {
    const teal = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
    const probe = document.createElement("span");
    probe.style.backgroundColor = teal;
    document.body.append(probe);
    const tealRgb = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll<HTMLElement>("main a, main button")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.top < window.innerHeight &&
          r.bottom > 0 &&
          getComputedStyle(el).backgroundColor === tealRgb
        );
      })
      .map((el) => el.textContent?.trim().slice(0, 40));
  });
}

test.describe("ui rules @mobile", () => {
  test("product page: one filled button around the buy button, targets, contrast", async ({
    page,
  }) => {
    const product = await seedActiveProduct();
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, `/produkt/${product.slug}`);
    // The photo comes first on a phone; the screen that holds the buy button is the one to judge.
    await page
      .getByRole("button", { name: /Dodaj do koszyka/ })
      .first()
      .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    expect(await filledTealInView(page)).toHaveLength(1);
    expect(await smallTargets(page)).toEqual([]);
    expect(await lowContrast(page)).toEqual([]);
  });

  for (const url of ["/katalog", "/koszyk", "/poradnik", "/zestawy-prezentowe/stworz"]) {
    test(`${url}: at most one filled button in the first screen, targets, contrast`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, url);
      expect((await filledTealInView(page)).length).toBeLessThanOrEqual(1);
      expect(await smallTargets(page)).toEqual([]);
      expect(await lowContrast(page)).toEqual([]);
    });
  }
});
