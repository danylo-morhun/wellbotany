import { type NextRequest, NextResponse } from "next/server";
import {
  type Bbox,
  type EpakaV2Point,
  epakaAreaZoom,
  epakaPointQuery,
  exactCodeFirst,
  fromEpakaV2,
  type PickupPoint,
} from "@/features/checkout/lib/points";
import { CARRIERS, isPointService } from "@/features/checkout/lib/shipping";

// Pickup-point search for the checkout map. Proxied because the epaka API sends
// no CORS headers for our origin, and to trim epaka's ~800 B per point to what
// the map needs. The points endpoints need no token.
//
// v2 is epaka's map search (area around a centre + zoom, or text). Since ~12.2026
// v1 ignores `couriers[]` and returns only epaka.pl's own points — so v1 stays
// only for EPAKA_POINT, where that is exactly what we want (v2 mixes in every
// carrier for that courier id).
const EPAKA = "https://api.epaka.pl";
const AREA_LIMIT = 1000;
const QUERY_LIMIT = 100;

type EpakaV1Point = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  city: string | null;
  postCode: string | null;
  street: string | null;
  number: string | null;
};

function fromEpakaV1(p: EpakaV1Point): PickupPoint {
  const street = [p.street, p.number].filter(Boolean).join(" ");
  const city = [p.postCode, p.city].filter(Boolean).join(" ");
  return {
    id: p.id,
    name: p.name,
    address: [street, city].filter(Boolean).join(", "),
    description: null,
    openHours: null,
    lat: p.latitude,
    lon: p.longitude,
  };
}

// Values the checkout sent before every carrier got its own key — browsers
// still on the old bundle keep working through a deploy
const LEGACY_SERVICES: Record<string, string> = {
  inpost: "INPOST_PACZKOMAT",
  orlen: "ORLEN_PACZKA",
};

type Result = {
  points: PickupPoint[];
  /** Area epaka searched ([south, west, north, east]); null for a text search. */
  bbox: Bbox | null;
  /** Every point of that area is in `points` (the result limit wasn't hit). */
  complete: boolean;
};

async function epakaJson<T>(path: string, params: URLSearchParams): Promise<T> {
  const res = await fetch(`${EPAKA}${path}?${params}`, {
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`epaka ${path} ${res.status}`);
  return (await res.json()) as T;
}

async function searchV2(
  courierId: number,
  search: { query: string } | { lat: number; lon: number; zoom: number },
): Promise<Result> {
  const params = new URLSearchParams({ courier: String(courierId), function: "odbior" });
  if ("query" in search) {
    params.set("query", search.query);
    params.set("limit", String(QUERY_LIMIT));
  } else {
    params.set("latlng[lat]", search.lat.toFixed(3));
    params.set("latlng[lng]", search.lon.toFixed(3));
    params.set("zoom", String(epakaAreaZoom(search.zoom)));
    params.set("limit", String(AREA_LIMIT));
  }
  const data = await epakaJson<{ points?: EpakaV2Point[]; bbox?: number[] | null }>(
    "/v2/points",
    params,
  );
  const raw = data.points ?? [];
  const points = raw
    .map(fromEpakaV2)
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  const bbox = !("query" in search) && data.bbox?.length === 4 ? (data.bbox as Bbox) : null;
  return { points, bbox, complete: bbox !== null && raw.length < AREA_LIMIT };
}

async function searchV1(
  courierId: number,
  search: { query: string } | { lat: number; lon: number },
): Promise<Result> {
  const params = new URLSearchParams({
    "couriers[]": String(courierId),
    pointFunction: "receiver",
    limit: "60",
  });
  if ("query" in search) params.set("query", search.query);
  else {
    params.set("lat", search.lat.toFixed(3));
    params.set("lon", search.lon.toFixed(3));
  }
  const data = await epakaJson<{ points?: EpakaV1Point[] }>("/v1/points", params);
  return { points: (data.points ?? []).map(fromEpakaV1), bbox: null, complete: false };
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const raw = params.get("service");
  const service = raw && (LEGACY_SERVICES[raw] ?? raw);
  if (!isPointService(service)) {
    return NextResponse.json({ error: "Unknown service" }, { status: 400 });
  }
  const courierId = CARRIERS[service].epakaCourierId;

  const query = params.get("q")?.trim().slice(0, 80) ?? "";
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  const zoom = Number(params.get("zoom") ?? 14);
  const hasCoords =
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    (lat !== 0 || lon !== 0);
  if (!query && !hasCoords) {
    return NextResponse.json({ error: "Missing q or lat/lon" }, { status: 400 });
  }

  const search = query
    ? { query: epakaPointQuery(service, query) }
    : { lat, lon, zoom: Number.isFinite(zoom) ? zoom : 14 };

  try {
    const result =
      service === "EPAKA_POINT"
        ? await searchV1(courierId, search)
        : await searchV2(courierId, search);
    return NextResponse.json(
      { ...result, points: exactCodeFirst(result.points, query) },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch (err) {
    console.error("[points]", err);
    return NextResponse.json({ error: "Points unavailable" }, { status: 502 });
  }
}
