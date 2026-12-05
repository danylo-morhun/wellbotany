/** Pickup point as returned by /api/points. `id` is the carrier's own code (e.g. "KAL06M"). */
export type PickupPoint = {
  id: string;
  name: string;
  address: string;
  /** Where exactly the point is, e.g. "w sklepie Żabka" — null when the carrier gives none. */
  description: string | null;
  /** Opening hours by JS weekday (0 = Sunday): "8:00–20:00", "całą dobę" or "nieczynne";
   *  null when the carrier gives none. Turned into "today" on the client (pages are cached). */
  openHours: string[] | null;
  lat: number;
  lon: number;
};

/** Same code ignoring case, spaces and leading zeros (FedEx shows "048906" for id "48906"). */
export function isSamePointCode(id: string, query: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\s+/g, "")
      .toUpperCase()
      .replace(/^0+(?=\d)/, "");
  return norm(id) === norm(query);
}

/** epaka finds FedEx points by the 6-digit code in their name, not by the shorter id. */
export function epakaPointQuery(service: string, query: string): string {
  return service === "FEDEX_POINT" && /^\d{1,5}$/.test(query) ? query.padStart(6, "0") : query;
}

/** Puts the point whose code is the query first, so a code search lands on it. */
export function exactCodeFirst<T extends { id: string }>(points: T[], query: string): T[] {
  const i = points.findIndex((p) => isSamePointCode(p.id, query));
  return i <= 0 ? points : [points[i], ...points.slice(0, i), ...points.slice(i + 1)];
}

/** One point from epaka GET /v2/points (only the fields the checkout uses). */
export type EpakaV2Point = {
  pointId: string | number;
  name: string;
  /** A number, or a decimal string for some carriers (Orlen). */
  lat: number | string;
  lon: number | string;
  description?: string | null;
  address?: {
    postalCode?: string | null;
    city?: string | null;
    street?: string | null;
    buildingNumber?: string | null;
    localeNumber?: string | null;
  } | null;
  openHours?: { dayOfWeek: string; openFrom: string | null; openTo: string | null }[] | null;
};

const DAYS_PL = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const ALL_DAY = "całą dobę";
const CLOSED = "nieczynne";

/** epaka's day list → 7 labels indexed by JS weekday, or null when it gives no hours. */
export function weekHours(hours: EpakaV2Point["openHours"]): string[] | null {
  if (!hours || hours.length === 0) return null;
  const trim = (t: string) => t.replace(/^0(\d)/, "$1");
  return DAYS_PL.map((day) => {
    const h = hours.find((x) => x.dayOfWeek.toLowerCase() === day);
    if (!h?.openFrom || !h.openTo) return CLOSED;
    if (h.openFrom === "00:00" && (h.openTo === "24:00" || h.openTo === "23:59")) return ALL_DAY;
    return `${trim(h.openFrom)}–${trim(h.openTo)}`;
  });
}

/** "Czynne 24/7" or "Dziś: 8:00–20:00" for the list; null when hours are unknown. */
export function hoursLabel(openHours: string[] | null, today: Date = new Date()): string | null {
  if (!openHours) return null;
  if (openHours.every((h) => h === ALL_DAY)) return "Czynne 24/7";
  return `Dziś: ${openHours[today.getDay()]}`;
}

/** Maps an epaka v2 point to the checkout's PickupPoint. */
export function fromEpakaV2(p: EpakaV2Point): PickupPoint {
  const a = p.address ?? {};
  const number = [a.buildingNumber, a.localeNumber].filter(Boolean).join("/");
  const street = [a.street, number].filter(Boolean).join(" ");
  const city = [a.postalCode, a.city].filter(Boolean).join(" ");
  const id = String(p.pointId);
  const description = p.description?.trim() || null;
  return {
    id,
    name: p.name,
    address: [street, city].filter(Boolean).join(", "),
    description: description && description !== id ? description : null,
    openHours: weekHours(p.openHours),
    lat: Number(p.lat),
    lon: Number(p.lon),
  };
}

/** epaka v2 searches an area that grows as the zoom drops: one level closer than the map
 *  keeps the area near the visible one, so dense cities don't hit the result limit. */
export function epakaAreaZoom(mapZoom: number): number {
  return Math.min(18, Math.max(6, Math.round(mapZoom) + 1));
}

/** Map bounds as [south, west, north, east] — the order epaka returns its `bbox` in. */
export type Bbox = [number, number, number, number];

export function bboxContains(outer: Bbox, inner: Bbox): boolean {
  return (
    inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3]
  );
}

/** Great-circle distance in km (for sorting the list by distance from the map centre). */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
