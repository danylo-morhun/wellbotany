// UI audit (docs/ui-rules.md): screenshot and measure shop pages in the browser.
// Usage: BASE=http://localhost:3300 node scripts/ui/measure.mjs <outDir>
// Needs a running build on the dev DB (DATABASE_URL = wellbotany_dev): it adds a test customer.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const BASE = process.env.BASE ?? "http://localhost:3300";
const out = process.argv[2];
const P = "witamina-d3-vegan-2000-iu";
const EMAIL = "gestalt-audit@example.com";
const PASS = "GestaltAudit123!";

if (!out) throw new Error("usage: node scripts/ui/measure.mjs <outDir>");
if (!process.env.DATABASE_URL?.includes("wellbotany_dev"))
  throw new Error("set DATABASE_URL to the dev DB");
mkdirSync(out, { recursive: true });
const prisma = new PrismaClient();
await prisma.customer.upsert({
  where: { email: EMAIL },
  update: {},
  create: {
    email: EMAIL,
    firstName: "Anna",
    lastName: "Testowa",
    passwordHash: await bcrypt.hash(PASS, 10),
  },
});
await prisma.$disconnect();

const PAGES = [
  ["home", "/"],
  ["category", "/kategoria/suplementy-weganskie"],
  ["product", `/produkt/${P}`],
  ["search", "/katalog?szukaj=witamina"],
  ["poradnik", "/poradnik"],
  ["article", "/poradnik/melatonina-jak-stosowac"],
  ["kategorie", "/kategorie"],
  ["marki", "/marki"],
  ["brand", "/marki/yango"],
  ["skladniki", "/skladniki"],
  ["ingredient", "/skladniki/witamina-k2"],
  ["gifts", "/zestawy-prezentowe"],
  ["gift", "/zestawy-prezentowe/zimowa-szafka"],
  ["gift-builder", "/zestawy-prezentowe/stworz"],
  ["przepisy", "/przepisy"],
  ["faq", "/faq"],
  ["dostawa", "/dostawa"],
  ["login", "/logowanie"],
  ["register", "/rejestracja"],
  ["wishlist", "/ulubione"],
  ["cart-empty", "/koszyk"],
  ["404", "/nie-ma-takiej-strony"],
];

// Runs in the page. Returns measurements of the current view.
function measure() {
  const cvs = document.createElement("canvas");
  cvs.width = cvs.height = 1;
  const ctx = cvs.getContext("2d", { willReadFrequently: true });
  const rgba = (c) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const lum = ([r, g, b]) => {
    const f = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const blend = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
  const bgOf = (el) => {
    let e = el;
    while (e) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== "none") return null; // image/gradient: unknown
      const c = rgba(s.backgroundColor);
      if (c[3] > 0.5) return c;
      e = e.parentElement;
    }
    return [255, 255, 255, 1];
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 0 &&
      r.height > 0 &&
      s.visibility !== "hidden" &&
      s.display !== "none" &&
      s.opacity !== "0"
    );
  };
  const txt = (el) =>
    (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 50);
  const absTop = (r) => Math.round(r.top + scrollY);
  const main = document.querySelector("main") || document.body;

  const headings = [...main.querySelectorAll("h1,h2,h3")].filter(visible).map((h) => {
    const s = getComputedStyle(h);
    const r = h.getBoundingClientRect();
    // distance from heading block to the next visible element below it
    let next = h.parentElement?.nextElementSibling ?? null;
    if (h.nextElementSibling) next = h.nextElementSibling;
    const nr = next && visible(next) ? next.getBoundingClientRect() : null;
    return {
      tag: h.tagName.toLowerCase(),
      text: txt(h),
      font: s.fontFamily.split(",")[0].replace(/"/g, ""),
      size: Number.parseFloat(s.fontSize),
      weight: Number(s.fontWeight),
      x: Math.round(r.left),
      y: absTop(r),
      toNext: nr ? Math.round(nr.top - r.bottom) : null,
    };
  });

  // Top-level sections: <section> not inside another <section>
  const secs = [...main.querySelectorAll("section")]
    .filter((s) => visible(s) && !s.parentElement.closest("section"))
    .map((s) => {
      const r = s.getBoundingClientRect();
      return {
        label: txt(s.querySelector("h2,h3") || s).slice(0, 30) || s.getAttribute("aria-label"),
        top: absTop(r),
        bottom: absTop(r) + Math.round(r.height),
        x: Math.round(r.left),
        w: Math.round(r.width),
      };
    })
    .sort((a, b) => a.top - b.top);
  const gaps = secs
    .slice(1)
    .map((s, i) => ({ from: secs[i].label, to: s.label, gap: s.top - secs[i].bottom }));

  const edge = (sel) => {
    const el = document.querySelector(sel);
    if (!el || !visible(el)) return null;
    return Math.round(el.getBoundingClientRect().left);
  };
  const edges = {
    logo: edge("header a[href='/']"),
    breadcrumb: edge(
      "nav[aria-label*='ruszk' i], nav[aria-label*='breadcrumb' i], nav[aria-label*='cieżk' i]",
    ),
    h1: edge("main h1:not(.sr-only)"),
    footer: edge("footer a[href='/'], footer img, footer p"),
  };

  // Buttons and button-like links (have a background or a border and padding)
  const btns = [...document.querySelectorAll("button, a, [role=button], input[type=submit]")]
    .filter(visible)
    .map((b) => {
      const s = getComputedStyle(b);
      const bg = rgba(s.backgroundColor);
      const bordered = Number.parseFloat(s.borderTopWidth) > 0 && rgba(s.borderTopColor)[3] > 0.1;
      const r = b.getBoundingClientRect();
      return { b, s, bg, bordered, r };
    });
  const buttonLike = btns
    .filter(({ bg, bordered, r }) => (bg[3] > 0.1 || bordered) && r.height >= 28 && r.width >= 40)
    .map(({ b, s, bg, r }) => ({
      text: txt(b),
      radius: s.borderTopLeftRadius,
      h: Math.round(r.height),
      weight: Number(s.fontWeight),
      size: Number.parseFloat(s.fontSize),
      bg: `rgb(${bg.slice(0, 3).join(",")})`,
      y: absTop(r),
    }));

  // Touch targets
  const small = btns
    .filter(
      ({ r, b }) =>
        ((r.width < 24 || r.height < 24) && !b.closest("footer") && b.tagName !== "A") ||
        (b.tagName === "A" && r.height < 24 && !b.closest("p,li,footer")),
    )
    .map(({ b, r }) => ({
      text: txt(b) || b.getAttribute("href"),
      w: Math.round(r.width),
      h: Math.round(r.height),
    }));
  const under44 = btns.filter(
    ({ r, b }) => (r.height < 44 || r.width < 44) && b.tagName === "BUTTON",
  ).length;

  // Contrast of text leaves
  const low = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.textContent.trim() || !visible(el)) continue;
    if (el.closest("svg,[aria-hidden=true],.sr-only")) continue;
    seen.add(el);
    const s = getComputedStyle(el);
    const bg = bgOf(el);
    if (!bg) continue;
    const fg = blend(rgba(s.color), bg);
    const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const size = Number.parseFloat(s.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5) && !el.closest("button:disabled, [disabled]")) {
      low.push({
        text: n.textContent.trim().slice(0, 40),
        ratio: Math.round(ratio * 100) / 100,
        size,
      });
    }
  }

  // Filled primary (teal) buttons in the first viewport
  const primary = rgba(
    getComputedStyle(document.documentElement).getPropertyValue("--primary") || "#000",
  );
  const filledPrimaryInView = btns
    .filter(
      ({ bg, r }) =>
        r.top < innerHeight &&
        r.bottom > 0 &&
        Math.abs(bg[0] - primary[0]) + Math.abs(bg[1] - primary[1]) + Math.abs(bg[2] - primary[2]) <
          12,
    )
    .map(({ b }) => txt(b));

  return {
    url: location.pathname + location.search,
    height: document.documentElement.scrollHeight,
    edges,
    headings,
    gaps,
    sections: secs.length,
    buttonLike,
    small,
    under44,
    lowContrast: low,
    filledPrimaryInView,
  };
}

const browser = await chromium.launch({ headless: true });
const result = {};
for (const [vw, vh, tag] of [
  [1440, 900, "d"],
  [390, 844, "m"],
]) {
  const ctx = await browser.newContext({
    viewport: { width: vw, height: vh },
    reducedMotion: "reduce",
    locale: "pl-PL",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const settle = async () => {
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(async () => {
      for (let y = 0; y < Math.min(document.body.scrollHeight, 20000); y += 700) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 50));
      }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
  };
  const hideBanners = () =>
    page
      .addStyleTag({
        content: "[data-cookie-banner],[aria-label*='cookie' i]{display:none!important}",
      })
      .catch(() => {});
  const run = async (name, { shot = "full" } = {}) => {
    result[`${name}-${tag}`] = await page.evaluate(measure);
    if (shot)
      await page.screenshot({ path: `${out}/${name}-${tag}.png`, fullPage: shot === "full" });
  };

  for (const [name, path] of PAGES) {
    await page.goto(BASE + path);
    await settle();
    await hideBanners();
    await run(name, { shot: name === "gift-builder" ? "view" : "full" });
  }

  // States
  await page.goto(`${BASE}/`);
  await settle();
  await hideBanners();
  if (tag === "d") {
    await page
      .getByRole("button", { name: /^Suplementy/ })
      .first()
      .hover()
      .catch(() => {});
    await page.waitForTimeout(600);
    await run("state-megamenu", { shot: "view" });
  } else {
    await page
      .getByRole("button", { name: /menu/i })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(600);
    await run("state-mobilemenu", { shot: "view" });
    await page.keyboard.press("Escape");
  }
  await page.goto(`${BASE}/`);
  await settle();
  const search = page
    .getByRole("combobox")
    .or(page.getByPlaceholder(/Szukaj/))
    .first();
  await search.click().catch(() => {});
  await search.fill("magnez").catch(() => {});
  await page.waitForTimeout(1500);
  await run("state-search-dropdown", { shot: "view" });

  if (tag === "m") {
    await page.goto(`${BASE}/kategoria/suplementy-weganskie`);
    await settle();
    await page
      .getByRole("button", { name: /Filtruj/ })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(700);
    await run("state-filter-drawer", { shot: "view" });
  }

  // Add to cart → sheet
  await page.goto(`${BASE}/produkt/${P}`);
  await settle();
  await hideBanners();
  await page.getByRole("button", { name: "Dodaj do koszyka" }).first().click();
  await page.waitForTimeout(1200);
  await run("state-cart-after-add", { shot: "view" });
  await page.goto(`${BASE}/koszyk`);
  await settle();
  await run("cart");

  // Checkout steps
  await page.goto(`${BASE}/zamowienie`);
  await settle();
  await run("checkout-1");
  await page.locator("#co-firstName").fill("Jan");
  await page.locator("#co-lastName").fill("Testowy");
  await page.locator("#co-email").fill("jan@example.com");
  await page.locator("#co-phone").fill("500600700");
  await page.getByRole("button", { name: /Dalej: Dostawa/ }).click();
  await page.waitForTimeout(1200);
  await run("checkout-2");
  await page
    .getByText(/Kurier/)
    .first()
    .click()
    .catch(() => {});
  await page
    .locator("#co-street")
    .fill("Testowa 1")
    .catch(() => {});
  await page
    .locator("#co-postalCode")
    .fill("00-001")
    .catch(() => {});
  await page
    .locator("#co-city")
    .fill("Warszawa")
    .catch(() => {});
  await page
    .getByRole("button", { name: /Dalej: Płatność/ })
    .click()
    .catch(() => {});
  await page.waitForTimeout(1200);
  await run("checkout-3");

  // Account
  await page.goto(`${BASE}/logowanie`);
  await page
    .getByLabel(/e-?mail/i)
    .first()
    .fill(EMAIL);
  await page.getByLabel(/hasło/i).first().fill(PASS);
  await page
    .getByRole("button", { name: /zaloguj/i })
    .first()
    .click();
  await page.waitForURL(/konto/, { timeout: 15000 }).catch(() => {});
  for (const [name, path] of [
    ["account", "/konto"],
    ["account-orders", "/konto/zamowienia"],
    ["account-addresses", "/konto/adresy"],
  ]) {
    await page.goto(BASE + path);
    await settle();
    await run(name);
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/measure.json`, JSON.stringify(result, null, 1));
console.log("pages measured:", Object.keys(result).length);
