import { describe, expect, it } from "vitest";
import {
  contractInfoAttachment,
  contractInfoFilename,
  contractInfoPdf,
  contractInfoSections,
  contractInfoSummaryHtml,
} from "@/lib/email/contract-info";
import { SELLER } from "@/lib/seller";

const ORDER = "WB-2026-00042";
const text = contractInfoSections(ORDER)
  .flatMap((s) => [s.title, ...s.blocks.map((b) => (typeof b === "string" ? b : b.bold))])
  .join("\n");

describe("contract information (UPK art. 21 → art. 12 ust. 1)", () => {
  it("identifies the seller (art. 12 ust. 1 pkt 2–3)", () => {
    for (const value of [
      SELLER.legalName,
      SELLER.registry,
      SELLER.address,
      SELLER.email,
      SELLER.phone,
    ])
      expect(text).toContain(value);
  });

  it("carries the statutory withdrawal notice and form (zał. 1 and 2)", () => {
    expect(text).toContain("Mają Państwo prawo odstąpić od niniejszej umowy w terminie 14 dni");
    expect(text).toContain("Możemy wstrzymać się ze zwrotem płatności");
    expect(text).toContain(`Adresat: ${SELLER.legalName}, ${SELLER.address}, ${SELLER.email}`);
    expect(text).toContain("(*) Niepotrzebne skreślić.");
  });

  it("states payment, delivery and complaint terms", () => {
    expect(text).toContain("wysyłamy w ciągu 2 dni roboczych od zaksięgowania płatności");
    expect(text).toContain("przez 2 lata od dostarczenia");
    expect(text).toContain("odpowiemy w ciągu 14 dni");
  });

  it("links the online withdrawal form for this order", () => {
    expect(text).toContain(`/odstapienie?zamowienie=${ORDER}`);
    const html = contractInfoSummaryHtml(ORDER);
    expect(html).toContain(`/odstapienie?zamowienie=${ORDER}`);
    expect(html).toContain("Odstąp od umowy");
    expect(html).toContain(contractInfoFilename(ORDER));
  });

  it("builds a PDF with Polish glyphs", async () => {
    const pdf = await contractInfoPdf(ORDER, new Date("2026-12-20T10:00:00Z"));
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(5_000);
  });

  it("attaches the PDF to the confirmation", async () => {
    const info = await contractInfoAttachment(ORDER, new Date());
    expect(info.attachments?.[0].filename).toBe(`Informacje-o-umowie-${ORDER}.pdf`);
    expect(info.html).toContain("Masz 14 dni na odstąpienie od umowy");
  });
});
