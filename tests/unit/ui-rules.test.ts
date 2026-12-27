import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The checkable rules of docs/ui-rules.md (Gestalt): one role has one look, so the buyer
// reads likeness as meaning. Each rule lists the only files allowed to break it, and why.
// Scope: every .tsx the shop renders, found by following imports from the shop's routes.
const SRC = path.resolve(__dirname, "../../src");

function tsxIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return tsxIn(full);
    return /\.tsx$/.test(e.name) ? [full] : [];
  });
}

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const c of [base, `${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** Shop files: the shop routes, root layout and error pages, and everything they import. */
function shopFiles(): string[] {
  const roots = [
    ...tsxIn(path.join(SRC, "app/(shop)")),
    path.join(SRC, "app/layout.tsx"),
    path.join(SRC, "app/not-found.tsx"),
    path.join(SRC, "app/error.tsx"),
  ];
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length) {
    const file = queue.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) {
      const next = resolveImport(file, m[1]);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return [...seen].filter((f) => f.endsWith(".tsx"));
}

const SOURCES = shopFiles()
  .map((file) => ({ file: path.relative(SRC, file), text: readFileSync(file, "utf8") }))
  // shadcn primitives keep their upstream classes
  .filter((s) => !s.file.startsWith("components/ui/"));

/** Every match of `pattern` in files not allowed to have it, as "file: match". */
function breaks(pattern: RegExp, allowed: string[], keep: (m: string) => boolean = () => true) {
  return SOURCES.filter((s) => !allowed.includes(s.file)).flatMap((s) =>
    [...s.text.matchAll(pattern)]
      .map((m) => m[0])
      .filter(keep)
      .map((m) => `${s.file}: ${m.slice(0, 90)}`),
  );
}

/** Class strings of a file: "…", `…` and cn("…") arguments after className. */
const CLASS = /className=(?:"[^"]*"|\{`[^`]*`\}|\{cn\([^)]*\)\})/g;

describe("ui rules (docs/ui-rules.md)", () => {
  it("finds the shop files", () => {
    expect(SOURCES.length).toBeGreaterThan(100);
    expect(SOURCES.some((s) => s.file.startsWith("app/admin/"))).toBe(false);
  });

  it("rule 4: a page title is PageTitle", () => {
    const found = breaks(/<h1\b[^>]*className=/g, [
      // The component itself, campaign poster type and the home page's hidden H1.
      "components/PageTitle.tsx",
      "app/(shop)/components/HomeHero.tsx",
      "app/(shop)/components/HomeIntro.tsx",
      "app/(shop)/page.tsx",
    ]);
    expect(found, "use <PageTitle> (components/PageTitle.tsx)").toEqual([]);
  });

  it("rule 5: a section title is SectionHeading", () => {
    const found = breaks(/<h2\b[^>]*className="[^"]*font-heading[^"]*"/g, [
      "components/SectionHeading.tsx",
    ]);
    expect(found, "use <SectionHeading> for top-level section titles").toEqual([]);
  });

  it("rule 7: one primary button look", () => {
    // Unprefixed tokens only: hover:bg-primary on a chip is not a filled button.
    const token = (name: string) => new RegExp(`(?<![\\w:/-])${name}(?![\\w/-])`);
    const found = breaks(
      CLASS,
      [
        // Not buttons: the announcement bar, the skip link, a filled campaign panel, active tabs.
        "components/layout/NavBar.tsx",
        "app/(shop)/layout.tsx",
        "app/(shop)/components/HomeGiftSets.tsx",
        "app/(shop)/components/HomeTabs.tsx",
      ],
      (m) =>
        token("bg-primary").test(m) &&
        token("text-primary-foreground").test(m) &&
        /(?<![\w:-])px-\d/.test(m) &&
        !/\btext-xs\b/.test(m), // badges
    );
    expect(found, "use <Cta> or ctaClass() (components/ui/cta.tsx)").toEqual([]);
  });

  it("rule 8: text sizes are the Tailwind scale", () => {
    const found = breaks(/\btext-\[(?:[0-9.]+(?:px|rem|em)|clamp\([^\]]*\))\]/g, [
      // Campaign poster type.
      "app/(shop)/components/HomeHero.tsx",
      "app/(shop)/components/HomeIntro.tsx",
      "app/(shop)/components/HomeGiftSets.tsx",
    ]);
    expect(found, "use text-xs … text-7xl").toEqual([]);
  });

  it("rule 9: radii come from tokens", () => {
    const found = breaks(
      /\brounded(?:-[a-z]{1,2})?-\[[^\]]+\]/g,
      // Concentric inner radius: the card's 2xl minus its inset.
      ["features/catalog/components/ProductCard.tsx"],
      (m) => !m.endsWith("[50%]"),
    );
    expect(found, "use rounded-md|lg|xl|2xl|3xl|full").toEqual([]);
  });

  it("rule 10: colours are tokens", () => {
    const palette =
      /\b(?:text|bg|border|ring|fill|stroke|outline|decoration|from|via|to)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/g;
    const hex = /\b[a-z-]+-\[#[0-9a-fA-F]{3,8}\]/g;
    // Black/white only as scrims over photos and dialog overlays, and white behind logos and QR codes.
    const scrim = /\b(?:bg|from|via|to|text)-(?:black|white)(?:\/\d+)?\b/g;
    const SCRIMS = [
      "features/home/components/HeroSlider.tsx",
      "features/checkout/components/PointPicker.tsx",
      "features/newsletter/components/NewsletterDialog.tsx",
      "components/layout/Footer.tsx",
      "features/checkout/components/StepShipping.tsx",
      "features/auth/components/TotpSetup.tsx",
      "app/(shop)/marki/[slug]/BrandHero.tsx",
    ];
    // D7: the Matcha palette only in campaign and gift blocks.
    const matcha = /\b[a-z-]+-matcha-[a-z-]+/g;
    const MATCHA = [
      "app/(shop)/components/HomeHero.tsx",
      "app/(shop)/components/HomeEntryTiles.tsx",
      "app/(shop)/components/HomeGiftSets.tsx",
      "app/(shop)/components/HerbalistPicks.tsx",
      "features/gift-sets/components/GiftHubLinks.tsx",
    ];
    const found = [
      ...breaks(palette, []),
      ...breaks(hex, []),
      ...breaks(scrim, SCRIMS),
      ...breaks(matcha, MATCHA),
    ];
    expect(found, "use a semantic token (primary, secondary, accent, …)").toEqual([]);
  });

  it("rule 12: a surface has a border or a resting shadow, not both", () => {
    const found = breaks(
      CLASS,
      [],
      (m) =>
        /(?:^|[\s"`])border(?=[\s"`])/.test(m) &&
        /(?:^|[\s"`])shadow-(?:card|float)(?=[\s"`])/.test(m),
    );
    expect(found, "drop the border or the shadow (DESIGN.md §4)").toEqual([]);
  });

  it("rule 14: one page edge", () => {
    const found = [
      ...breaks(/className="[^"]*\bcontainer\b[^"]*"/g, []),
      ...breaks(/className="mx-auto max-w-(?:prose|2xl|3xl|5xl|6xl) px-4[^"]*"/g, [
        // Centred single-card pages and the checkout's own chrome.
        "app/(shop)/logowanie/page.tsx",
        "app/(shop)/logowanie/2fa/page.tsx",
        "app/(shop)/rejestracja/page.tsx",
        "app/(shop)/zamowienie/page.tsx",
        "app/(shop)/zestawy-prezentowe/stworz/page.tsx", // "builder unavailable" notice
      ]),
    ];
    expect(found, "use <PageContainer> (components/PageContainer.tsx)").toEqual([]);
  });

  it("rule 20: one text field", () => {
    // A field that draws its own border is a hand-made look; inputClass carries the shop's one.
    const found = breaks(
      /<(?:input|textarea|select)\b(?![^>]*type="(?:checkbox|radio|hidden|range)")[^>]*?className="[^"]*\bborder\b[^"]*"/g,
      [
        // Pill search fields in the header and catalog, and fields on dark bands.
        "features/catalog/components/HeaderSearch.tsx",
        "features/catalog/components/SearchInput.tsx",
        "components/layout/MobileSearch.tsx",
        "features/newsletter/components/NewsletterForm.tsx",
        "components/CookieBanner.tsx",
      ],
    );
    expect(found, "use inputClass (components/ui/field.tsx)").toEqual([]);
  });
});
