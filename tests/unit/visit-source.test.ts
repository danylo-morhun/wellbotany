import { describe, expect, it } from "vitest";
import {
  channelOf,
  groupByChannel,
  sourceFromPage,
  sourceLabel,
} from "@/features/analytics/lib/visit-source";

const src = (over: Partial<Parameters<typeof channelOf>[0] & object> = {}) => ({
  referrer: null,
  utmSource: null,
  utmMedium: null,
  utmCampaign: null,
  clickId: null,
  ...over,
});

describe("sourceFromPage", () => {
  it("reads referrer host, utm and click id from the landing page", () => {
    expect(
      sourceFromPage(
        "https://wellbotany.pl/produkt/burak?utm_source=chatgpt.com&srsltid=x",
        "https://www.chatgpt.com/",
      ),
    ).toEqual({
      referrer: "chatgpt.com",
      utmSource: "chatgpt.com",
      utmMedium: null,
      utmCampaign: null,
      landing: "/produkt/burak",
      clickId: "srsltid",
    });
  });

  it("ignores returns from our own site and the payment gateway", () => {
    expect(sourceFromPage("https://wellbotany.pl/x", "https://wellbotany.pl/y")).toBeNull();
    expect(sourceFromPage("https://wellbotany.pl/x", "https://go.przelewy24.pl/")).toBeNull();
  });

  it("treats no referrer as a direct visit", () => {
    expect(sourceFromPage("https://wellbotany.pl/", "")?.referrer).toBeNull();
  });
});

describe("channelOf", () => {
  it.each([
    [src({ referrer: "chatgpt.com" }), "ai"],
    [src({ utmSource: "chatgpt.com" }), "ai"],
    [src({ referrer: "perplexity.ai" }), "ai"],
    [src({ referrer: "gemini.google.com" }), "ai"],
    [src({ referrer: "google.pl" }), "search"],
    [src({ referrer: "google.com" }), "search"],
    [src({ referrer: "bing.com" }), "search"],
    [src({ referrer: "google.com", clickId: "srsltid" }), "google-shopping"],
    [src({ referrer: "google.com", clickId: "gclid" }), "google-ads"],
    [src({ referrer: "l.instagram.com" }), "social"],
    [src({ referrer: "m.facebook.com" }), "social"],
    [src({ utmSource: "instagram", utmMedium: "social" }), "social"],
    [src({ utmMedium: "email", utmSource: "stock-alert" }), "email"],
    [src({ referrer: "mail.google.com" }), "email"],
    [src({ referrer: "forum.example.pl" }), "referral"],
    [src(), "direct"],
  ] as const)("%o → %s", (source, channel) => {
    expect(channelOf(source)).toBe(channel);
  });

  it("is unknown without a stored source", () => {
    expect(channelOf(null)).toBe("unknown");
  });

  it("does not take googleblog-like hosts for Google", () => {
    expect(channelOf(src({ referrer: "notgoogle.pl" }))).toBe("referral");
  });
});

describe("sourceLabel", () => {
  it("names the channel and the referring host", () => {
    expect(sourceLabel(src({ referrer: "chatgpt.com" }))).toBe("Asystenci AI · chatgpt.com");
    expect(sourceLabel(src())).toBe("Bezpośrednio");
  });
});

describe("groupByChannel", () => {
  const row = (over: object) => ({
    sourceReferrer: null,
    sourceUtmSource: null,
    sourceUtmMedium: null,
    sourceUtmCampaign: null,
    sourceClickId: null,
    sourceCapturedAt: new Date(),
    totalPln: 1000,
    ...over,
  });

  it("sums orders and revenue per channel, biggest revenue first", () => {
    expect(
      groupByChannel([
        row({ sourceReferrer: "chatgpt.com", totalPln: 8099 }),
        row({ sourceReferrer: "google.pl" }),
        row({ sourceReferrer: "google.com" }),
        row({ sourceCapturedAt: null, sourceReferrer: "chatgpt.com" }),
      ]),
    ).toEqual([
      { channel: "ai", orders: 1, revenuePln: 8099 },
      { channel: "search", orders: 2, revenuePln: 2000 },
      { channel: "unknown", orders: 1, revenuePln: 1000 },
    ]);
  });
});
