"use client";

import { Dialog } from "@base-ui/react/dialog";
import { CircleCheck, LoaderCircle, LocateFixed, MapPin, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type Bbox,
  bboxContains,
  distanceKm,
  hoursLabel,
  isSamePointCode,
  type PickupPoint,
} from "../lib/points";
import { carrierLogo, type PointService } from "../lib/shipping";
import type { MapMove, MapTarget, MapView } from "./PointMap";

// Leaflet touches `window` on import and weighs ~40 KB — load it with the dialog only
const PointMap = dynamic(() => import("./PointMap"), {
  ssr: false,
  loading: () => <div className="h-full min-h-56 w-full animate-pulse bg-muted" />,
});

type Props = {
  service: PointService;
  pointName: string;
  onSelect: (code: string, name: string) => void;
};

/** Below this map zoom an area holds thousands of points — ask to zoom in instead. */
const MIN_AREA_ZOOM = 11;
/** Points kept on the map; past this the cache keeps only what is in view. */
const MAX_CACHED = 4000;
const LIST_LIMIT = 50;
const AREA_DEBOUNCE_MS = 250;
const TYPING_DEBOUNCE_MS = 500;

type PointsResponse = { points: PickupPoint[]; bbox: Bbox | null; complete: boolean };

function inBounds(p: PickupPoint, [s, w, n, e]: Bbox): boolean {
  return p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e;
}

/** "419 m", "1,2 km", "12 km". */
function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  if (km < 10) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km)} km`;
}

function boundsOf(points: PickupPoint[]): Bbox {
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  return [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)];
}

/** Pickup-point finder: the map loads points by itself as it moves; search by city/street/code. */
export function PointPicker({ service, pointName, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const [view, setView] = useState<MapView | null>(null);
  const [target, setTarget] = useState<MapTarget | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [areaLoading, setAreaLoading] = useState(false);
  const [areaError, setAreaError] = useState(false);
  const [searchStatus, setSearchStatus] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const [locating, setLocating] = useState(false);
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const cacheRef = useRef(new Map<string, PickupPoint>());
  // Areas whose every point is already in the cache — moving inside one fetches nothing
  const coveredRef = useRef<Bbox[]>([]);
  const areaAbortRef = useRef<AbortController | null>(null);
  const areaTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchAbortRef = useRef<AbortController | null>(null);
  const targetKeyRef = useRef(0);

  const moveMap = useCallback((move: MapMove) => {
    setTarget({ ...move, key: ++targetKeyRef.current });
  }, []);

  // Another carrier has other points — start over
  useEffect(() => {
    if (!service) return;
    cacheRef.current.clear();
    coveredRef.current = [];
    setPoints([]);
    setSelectedId(null);
  }, [service]);

  useEffect(
    () => () => {
      clearTimeout(areaTimerRef.current);
      areaAbortRef.current?.abort();
      searchAbortRef.current?.abort();
    },
    [],
  );

  const addPoints = useCallback((found: PickupPoint[], keepIn: Bbox | null) => {
    const cache = cacheRef.current;
    if (cache.size + found.length > MAX_CACHED && keepIn) {
      for (const [id, p] of cache) if (!inBounds(p, keepIn)) cache.delete(id);
      coveredRef.current = [];
    }
    for (const p of found) cache.set(p.id, p);
    setPoints([...cache.values()]);
  }, []);

  const fetchPoints = useCallback(
    async (params: Record<string, string>, signal: AbortSignal) => {
      const res = await fetch(`/api/points?${new URLSearchParams({ service, ...params })}`, {
        signal,
      });
      if (!res.ok) throw new Error(`points ${res.status}`);
      return (await res.json()) as PointsResponse;
    },
    [service],
  );

  const loadArea = useCallback(
    async (v: MapView) => {
      if (v.zoom < MIN_AREA_ZOOM) return;
      if (coveredRef.current.some((b) => bboxContains(b, v.bounds))) return;
      areaAbortRef.current?.abort();
      const controller = new AbortController();
      areaAbortRef.current = controller;
      setAreaLoading(true);
      setAreaError(false);
      try {
        const data = await fetchPoints(
          { lat: v.lat.toFixed(3), lon: v.lon.toFixed(3), zoom: String(v.zoom) },
          controller.signal,
        );
        addPoints(data.points, v.bounds);
        if (data.complete && data.bbox) coveredRef.current.push(data.bbox);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("[point-picker]", err);
        setAreaError(true);
      }
      if (areaAbortRef.current === controller) setAreaLoading(false);
    },
    [fetchPoints, addPoints],
  );

  const handleViewChange = useCallback(
    (v: MapView) => {
      setView(v);
      clearTimeout(areaTimerRef.current);
      areaTimerRef.current = setTimeout(() => loadArea(v), AREA_DEBOUNCE_MS);
    },
    [loadArea],
  );

  const search = useCallback(
    async (q: string) => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setSearchStatus("loading");
      try {
        const data = await fetchPoints({ q }, controller.signal);
        if (data.points.length === 0) {
          setSearchStatus("empty");
          return;
        }
        setSearchStatus("idle");
        addPoints(data.points, null);
        // A search by point code returns that point first — select it and zoom in on it
        const first = data.points[0];
        if (isSamePointCode(first.id, q)) {
          setSelectedId(first.id);
          moveMap({ kind: "center", lat: first.lat, lon: first.lon, zoom: 16 });
        } else {
          moveMap({ kind: "fit", bbox: boundsOf(data.points.slice(0, 30)), maxZoom: 15 });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("[point-picker]", err);
        setSearchStatus("error");
      }
    },
    [fetchPoints, addPoints, moveMap],
  );

  // Search as the customer types — no button needed
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const timer = setTimeout(() => search(q), TYPING_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, search]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setOrigin(here);
        moveMap({ kind: "center", ...here, zoom: 15 });
      },
      () => setLocating(false),
      { timeout: 10000, maximumAge: 300000 },
    );
  }, [moveMap]);

  // Location already allowed earlier → start at the customer's place, no prompt shown
  useEffect(() => {
    if (!open || target) return;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((s) => {
        if (s.state === "granted") locate();
      })
      .catch(() => {});
  }, [open, target, locate]);

  // Points in view, nearest to the map centre first
  const visible = useMemo(() => {
    if (!view) return [];
    return points
      .filter((p) => inBounds(p, view.bounds))
      .map((p) => ({ p, d: distanceKm(view.lat, view.lon, p.lat, p.lon) }))
      .sort((a, b) => a.d - b.d)
      .map(({ p }) => p);
  }, [points, view]);
  const nearest = visible.slice(0, LIST_LIMIT);
  // A pin clicked further out than the 50 nearest still gets its row (at the end)
  const selectedFar =
    selectedId && !nearest.some((p) => p.id === selectedId)
      ? visible.find((p) => p.id === selectedId)
      : undefined;
  const listed = selectedFar ? [...nearest, selectedFar] : nearest;
  const zoomedOut = !view || view.zoom < MIN_AREA_ZOOM;

  function highlight(id: string) {
    setSelectedId(id);
  }

  // Scroll the chosen row into view once it is rendered (a far pin's row appears only now)
  useEffect(() => {
    if (!selectedId) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    listRef.current
      ?.querySelector(`[data-point-id="${CSS.escape(selectedId)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [selectedId]);

  function choose(point: PickupPoint) {
    const label = point.address ? `${point.id} — ${point.address}` : point.name;
    onSelect(point.id, label);
    setOpen(false);
  }

  let message = "";
  if (searchStatus === "empty")
    message = "Nie znaleziono punktów. Spróbuj innej nazwy miejscowości.";
  else if (searchStatus === "error" || (areaError && listed.length === 0))
    message = "Nie udało się pobrać punktów. Spróbuj ponownie lub wpisz kod punktu ręcznie.";
  else if (listed.length === 0) {
    if (searchStatus === "loading" || areaLoading) message = "Szukam punktów…";
    else if (zoomedOut)
      message = "Wpisz miasto, ulicę lub kod punktu, użyj swojej lokalizacji albo przybliż mapę.";
    else message = "Brak punktów w tym obszarze. Oddal mapę lub wpisz inną miejscowość.";
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors duration-200 hover:bg-primary-deep motion-reduce:transition-none">
        <MapPin className="size-4" aria-hidden />
        Wybierz na mapie
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-300 ease-out-strong data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup className="fixed inset-0 z-50 flex flex-col bg-background outline-none sm:inset-6 sm:mx-auto sm:max-w-5xl sm:rounded-xl sm:shadow-float transition-[opacity,scale,translate] spring data-[ending-style]:translate-y-4 data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[ending-style]:ease-out-strong data-[starting-style]:translate-y-4 data-[starting-style]:opacity-0 sm:data-[ending-style]:translate-y-0 sm:data-[ending-style]:scale-[0.97] sm:data-[starting-style]:translate-y-0 sm:data-[starting-style]:scale-[0.97] motion-reduce:transition-none">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <Dialog.Title className="text-base font-semibold">Wybierz {pointName}</Dialog.Title>
            <Dialog.Close
              className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Zamknij"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
            <form
              className="relative flex min-w-0 flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                // React events bubble through the portal — keep this submit out of the checkout form
                e.stopPropagation();
                if (query.trim().length >= 2) search(query.trim());
              }}
            >
              <label htmlFor="point-query" className="sr-only">
                Miasto, ulica lub kod punktu
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                id="point-query"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (searchStatus !== "loading") setSearchStatus("idle");
                }}
                placeholder="Miasto, ulica lub kod punktu"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border border-border py-2 pr-9 pl-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {searchStatus === "loading" && (
                <LoaderCircle
                  className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground motion-reduce:animate-none"
                  aria-hidden
                />
              )}
            </form>
            <button
              type="button"
              onClick={locate}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted/50 disabled:opacity-50"
            >
              <LocateFixed className="size-4" aria-hidden />
              {locating ? "Ustalam położenie…" : "W pobliżu mnie"}
            </button>
          </div>

          <div className="grid min-h-0 flex-1 grid-rows-[minmax(14rem,40%)_1fr] md:grid-cols-[22rem_1fr] md:grid-rows-1">
            <div className="relative min-h-0 md:order-2">
              <PointMap
                points={points}
                selectedId={selectedId}
                target={target}
                logo={carrierLogo(service)}
                origin={origin}
                onMarkerClick={highlight}
                onViewChange={handleViewChange}
              />
              {(areaLoading || (zoomedOut && view && points.length > 0)) && (
                <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-background px-3 py-1.5 text-xs font-medium shadow-float">
                  {areaLoading ? (
                    <span className="inline-flex items-center gap-1.5">
                      <LoaderCircle
                        className="size-3.5 animate-spin motion-reduce:animate-none"
                        aria-hidden
                      />
                      Wczytuję punkty…
                    </span>
                  ) : (
                    "Przybliż mapę, aby zobaczyć więcej punktów"
                  )}
                </div>
              )}
            </div>

            <div className="min-h-0 overflow-y-auto border-t border-border md:order-1 md:border-t-0 md:border-r">
              {/* One region that stays mounted; only its text changes, so each status is announced */}
              <p
                aria-live="polite"
                className={`p-4 text-sm empty:p-0 ${message.startsWith("Nie udało") ? "text-destructive" : "text-muted-foreground"}`}
              >
                {message}
              </p>
              {listed.length > 0 && (
                <>
                  <p className="px-4 pt-3 pb-1 text-xs text-muted-foreground">
                    {visible.length > LIST_LIMIT
                      ? `${LIST_LIMIT} najbliższych z ${visible.length} w tym obszarze`
                      : `${visible.length} w tym obszarze`}
                  </p>
                  <ul ref={listRef} className="divide-y divide-border">
                    {listed.map((point) => {
                      const selected = point.id === selectedId;
                      return (
                        <li
                          key={point.id}
                          data-point-id={point.id}
                          className={`flex items-start justify-between gap-3 px-4 py-3 transition-colors duration-150 motion-reduce:transition-none ${
                            selected ? "bg-primary/10 ring-2 ring-inset ring-primary" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => highlight(point.id)}
                            aria-pressed={selected}
                            className="min-w-0 text-left text-sm"
                          >
                            <span
                              className={`flex items-center gap-1.5 font-medium ${selected ? "text-primary-deep" : ""}`}
                            >
                              {selected && <CircleCheck className="size-4 shrink-0" aria-hidden />}
                              {point.id}
                            </span>
                            <span className="block text-muted-foreground">{point.address}</span>
                            {point.description && (
                              <span className="block text-xs text-muted-foreground">
                                {point.description}
                              </span>
                            )}
                            {origin && (
                              <span className="block text-xs font-medium">
                                {formatDistance(
                                  distanceKm(origin.lat, origin.lon, point.lat, point.lon),
                                )}{" "}
                                od Ciebie
                              </span>
                            )}
                            {point.openHours && (
                              <span className="block text-xs text-muted-foreground">
                                {hoursLabel(point.openHours)}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => choose(point)}
                            className={`shrink-0 rounded-full border border-primary px-3 py-1 text-sm font-medium ${
                              selected
                                ? "bg-primary text-primary-foreground hover:bg-primary-deep"
                                : "text-primary hover:bg-primary hover:text-primary-foreground"
                            }`}
                          >
                            Wybierz
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
