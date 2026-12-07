import { beforeAll, describe, expect, it } from "vitest";
import { variantLabel } from "@/features/stock-alerts/lib/label";
import {
  cancelAlertUrl,
  confirmAlertUrl,
  isValidAlertToken,
} from "@/features/stock-alerts/lib/link";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret";
});

describe("stock alert links", () => {
  it("are signed for the alert", () => {
    const url = new URL(confirmAlertUrl("alert1"));
    expect(url.pathname).toBe("/powiadomienie");
    expect(url.searchParams.get("id")).toBe("alert1");
    expect(isValidAlertToken("alert1", url.searchParams.get("t") ?? "")).toBe(true);
  });

  it("reject a token for another alert or a forged one", () => {
    const token = new URL(confirmAlertUrl("alert1")).searchParams.get("t") ?? "";
    expect(isValidAlertToken("alert2", token)).toBe(false);
    expect(isValidAlertToken("alert1", "forged-token")).toBe(false);
  });

  it("cancel link is the confirm link with anuluj=1", () => {
    const url = new URL(cancelAlertUrl("alert1"));
    expect(url.searchParams.get("anuluj")).toBe("1");
    expect(isValidAlertToken("alert1", url.searchParams.get("t") ?? "")).toBe(true);
  });
});

describe("variantLabel", () => {
  it("adds the option in brackets when there is one", () => {
    expect(variantLabel("Magnez ATA", "60 kaps.")).toBe("Magnez ATA (60 kaps.)");
    expect(variantLabel("Magnez ATA", null)).toBe("Magnez ATA");
  });
});
