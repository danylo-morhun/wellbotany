import { afterEach, describe, expect, it, vi } from "vitest";
import { getEpakaSenderPoints } from "@/features/shipping/lib/epaka";
import { SENDER_LOCATION } from "@/features/shipping/lib/shipment";

const point = (pointId: string, lat: unknown, lon: unknown, number: string, description = "") => ({
  pointId,
  lat,
  lon,
  description,
  address: { city: "Kalisz", street: "Polna", buildingNumber: number },
});

function respondWith(points: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ points })),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("getEpakaSenderPoints", () => {
  it("puts the point nearest to the shop first, not the first one on the street", async () => {
    respondWith([
      point("NOWHERE", null, undefined, "1"),
      point("POP-KAL52", 51.74961, 18.08008, "33", "PRALNIA CHEMICZNA EXPRESS"),
      point("KAL02N", "51.74051", "18.08906", "106", "Przy markecie POLOmarket"),
    ]);
    const points = await getEpakaSenderPoints(6, "Kalisz", SENDER_LOCATION);
    expect(points.map((p) => p.id)).toEqual(["KAL02N", "POP-KAL52", "NOWHERE"]);
    expect(points[0].description).toBe("Polna 106 — Przy markecie POLOmarket — KAL02N");
  });

  it("keeps a point at the shop's own address first", async () => {
    respondWith([
      point("PL82184", 51.7432, 18.0903, "49"),
      point("PL83854", String(SENDER_LOCATION.lat), String(SENDER_LOCATION.lon), "102"),
    ]);
    const points = await getEpakaSenderPoints(20, "Kalisz", SENDER_LOCATION);
    expect(points[0].id).toBe("PL83854");
  });

  it("keeps a long description within the form's limit, code included", async () => {
    respondWith([point("PL16384", 51.7, 18, "116", "x".repeat(300))]);
    const [p] = await getEpakaSenderPoints(20, "Kalisz", SENDER_LOCATION);
    expect(p.description.length).toBeLessThanOrEqual(200);
    expect(p.description).toMatch(/— PL16384$/);
  });
});
