import { describe, expect, it } from "vitest";
import {
  bboxContains,
  epakaAreaZoom,
  epakaPointQuery,
  exactCodeFirst,
  fromEpakaV2,
  hoursLabel,
  isSamePointCode,
  weekHours,
} from "@/features/checkout/lib/points";

describe("pickup point code search", () => {
  it("matches codes ignoring case, spaces and leading zeros", () => {
    expect(isSamePointCode("KAL06M", "kal06m")).toBe(true);
    expect(isSamePointCode("48906", "048906")).toBe(true);
    expect(isSamePointCode("KA-393946-W9-04", " KA-393946-W9-04")).toBe(true);
    expect(isSamePointCode("KAL06M", "KAL06")).toBe(false);
  });

  it("pads FedEx codes to the 6 digits epaka searches by", () => {
    expect(epakaPointQuery("FEDEX_POINT", "48906")).toBe("048906");
    expect(epakaPointQuery("FEDEX_POINT", "Kalisz")).toBe("Kalisz");
    expect(epakaPointQuery("DHL_POINT", "4599189")).toBe("4599189");
  });

  it("moves the exact code to the top and keeps the rest in order", () => {
    const pts = [{ id: "POP-KAL16" }, { id: "KAL05M" }, { id: "KAL06M" }];
    expect(exactCodeFirst(pts, "kal06m").map((p) => p.id)).toEqual([
      "KAL06M",
      "POP-KAL16",
      "KAL05M",
    ]);
    expect(exactCodeFirst(pts, "Kalisz")).toBe(pts);
  });
});

describe("epaka v2 points", () => {
  const point = {
    pointId: "KAL15M",
    name: "Paczkomat KAL15M",
    lat: 51.758,
    lon: 18.088,
    description: "Przy wjeździe na teren obiektu",
    address: {
      postalCode: "62-800",
      city: "Kalisz",
      street: "Pułaskiego",
      buildingNumber: "20",
      localeNumber: null,
    },
    openHours: null,
  };

  it("maps address, description and a numeric id", () => {
    expect(fromEpakaV2(point)).toEqual({
      id: "KAL15M",
      name: "Paczkomat KAL15M",
      address: "Pułaskiego 20, 62-800 Kalisz",
      description: "Przy wjeździe na teren obiektu",
      openHours: null,
      lat: 51.758,
      lon: 18.088,
    });
    expect(fromEpakaV2({ ...point, pointId: 972492, description: "972492" }).id).toBe("972492");
    expect(fromEpakaV2({ ...point, lat: "51.7615700", lon: "18.0907100" }).lat).toBe(51.76157);
    expect(fromEpakaV2({ ...point, pointId: 972492, description: "972492" }).description).toBe(
      null,
    );
  });

  it("labels 24/7 machines and today's hours", () => {
    const days = ["poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota", "niedziela"];
    const allDay = days.map((d) => ({ dayOfWeek: d, openFrom: "00:00", openTo: "24:00" }));
    expect(hoursLabel(weekHours(allDay))).toBe("Czynne 24/7");

    const shop = days
      .filter((d) => d !== "niedziela")
      .map((d) => ({ dayOfWeek: d, openFrom: "08:00", openTo: "20:00" }));
    const week = weekHours(shop);
    expect(hoursLabel(week, new Date("2026-12-07T12:00:00"))).toBe("Dziś: 8:00–20:00"); // Monday
    expect(hoursLabel(week, new Date("2026-12-06T12:00:00"))).toBe("Dziś: nieczynne"); // Sunday
    expect(weekHours([])).toBeNull();
    // epaka sends null times for a closed day
    expect(weekHours([{ dayOfWeek: "sobota", openFrom: null, openTo: null }])?.[6]).toBe(
      "nieczynne",
    );
  });

  it("asks epaka for an area one zoom level closer, within 6–18", () => {
    expect(epakaAreaZoom(13)).toBe(14);
    expect(epakaAreaZoom(4)).toBe(6);
    expect(epakaAreaZoom(18)).toBe(18);
  });

  it("tells whether a map view lies inside a loaded area", () => {
    expect(bboxContains([51, 17, 52, 19], [51.5, 18, 51.8, 18.5])).toBe(true);
    expect(bboxContains([51, 17, 52, 19], [51.5, 18, 52.1, 18.5])).toBe(false);
  });
});
