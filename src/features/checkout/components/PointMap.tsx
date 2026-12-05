"use client";

import "leaflet/dist/leaflet.css";
import "./point-map.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import Supercluster, { type ClusterProperties } from "supercluster";
import type { Bbox, PickupPoint } from "../lib/points";

const POLAND_CENTER: L.LatLngTuple = [52.07, 19.48];
/** From this zoom on every point gets its own pin (city blocks — pins rarely overlap). */
const CLUSTER_MAX_ZOOM = 15;

export type MapView = { lat: number; lon: number; zoom: number; bounds: Bbox };

export type MapMove =
  | { kind: "fit"; bbox: Bbox; maxZoom: number }
  | { kind: "center"; lat: number; lon: number; zoom: number };

/** Where the picker wants the map to go. A new `key` runs the move again. */
export type MapTarget = MapMove & { key: number };

type Props = {
  points: PickupPoint[];
  selectedId: string | null;
  target: MapTarget | null;
  /** Carrier logo shown in each pin. */
  logo: string | null;
  /** The customer's position, after "W pobliżu mnie". */
  origin: { lat: number; lon: number } | null;
  onMarkerClick: (id: string) => void;
  /** Fires once the map is ready and after every pan/zoom, the user's or the picker's. */
  onViewChange: (view: MapView) => void;
};

type PointProps = { id: string };

function viewOf(map: L.Map): MapView {
  const c = map.getCenter();
  const b = map.getBounds();
  return {
    lat: c.lat,
    lon: c.lng,
    zoom: map.getZoom(),
    bounds: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
  };
}

function escapeAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "%27")
    .replace(/</g, "&lt;");
}

function pinIcon(logo: string | null, selected: boolean): L.DivIcon {
  const inner = logo
    ? // A background, not <img>: leaflet.css lifts max-width/height off marker-pane images
      `<span class="point-pin-logo" style="background-image:url('${escapeAttr(logo)}')"></span>`
    : '<span class="point-pin-dot"></span>';
  return L.divIcon({
    className: "",
    html: `<div class="point-pin${selected ? " point-pin-selected" : ""}">${inner}</div>`,
    // Tag (30/36 px) plus its pointer; anchored at the pointer's tip
    iconSize: selected ? [52, 44] : [44, 37],
    iconAnchor: selected ? [26, 44] : [22, 37],
  });
}

function clusterIcon(count: number): L.DivIcon {
  const size = count < 10 ? 34 : count < 100 ? 40 : 46;
  return L.divIcon({
    className: "",
    html: `<div class="point-cluster" style="width:${size}px;height:${size}px">${count}</div>`,
    iconSize: [size, size],
  });
}

/** Leaflet map with a logo pin per point, grouped into numbered clusters when zoomed out.
 *  Loaded only when the point dialog opens. */
export default function PointMap({
  points,
  selectedId,
  target,
  logo,
  origin,
  onMarkerClick,
  onViewChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const originRef = useRef<L.CircleMarker | null>(null);
  const indexRef = useRef<Supercluster<PointProps> | null>(null);
  const byIdRef = useRef(new Map<string, PickupPoint>());
  // Markers on the map by key ("p:<id>" or "c:<cluster id>:<zoom>"); kept between renders,
  // so markers that stay in view don't blink when the map moves
  const markersRef = useRef(new Map<string, L.Marker>());
  const stateRef = useRef({ selectedId, logo });
  stateRef.current = { selectedId, logo };
  const handlersRef = useRef({ onMarkerClick, onViewChange });
  handlersRef.current = { onMarkerClick, onViewChange };

  // Draws the clusters and pins for the current view
  const renderRef = useRef(() => {});
  renderRef.current = () => {
    const map = mapRef.current;
    const layer = layerRef.current;
    const index = indexRef.current;
    if (!map || !layer) return;
    const markers = markersRef.current;
    const zoom = Math.round(map.getZoom());
    const b = map.getBounds().pad(0.2);
    const features = index
      ? index.getClusters([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom)
      : [];
    const { selectedId: selected, logo: pinLogo } = stateRef.current;

    const wanted = new Set<string>();
    for (const f of features) {
      const [lon, lat] = f.geometry.coordinates;
      const props = f.properties as PointProps | ClusterProperties;
      if ("cluster" in props && props.cluster) {
        const key = `c:${props.cluster_id}:${zoom}`;
        wanted.add(key);
        if (markers.has(key)) continue;
        const clusterId = props.cluster_id;
        const marker = L.marker([lat, lon], {
          icon: clusterIcon(props.point_count),
          keyboard: false,
        }).on("click", () => {
          const next = Math.min(index?.getClusterExpansionZoom(clusterId) ?? zoom + 2, 18);
          map.setView([lat, lon], next);
        });
        markers.set(key, marker.addTo(layer));
      } else {
        const id = (props as PointProps).id;
        const key = `p:${id}`;
        wanted.add(key);
        const isSelected = id === selected;
        if (markers.has(key)) continue;
        const point = byIdRef.current.get(id);
        const marker = L.marker([lat, lon], {
          icon: pinIcon(pinLogo, isSelected),
          zIndexOffset: isSelected ? 1000 : 0,
          title: point ? `${point.id}, ${point.address}` : id,
        }).on("click", () => handlersRef.current.onMarkerClick(id));
        markers.set(key, marker.addTo(layer));
      }
    }
    for (const [key, marker] of markers) {
      if (!wanted.has(key)) {
        layer.removeLayer(marker);
        markers.delete(key);
      }
    }
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true }).setView(POLAND_CENTER, 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    map.on("moveend", () => {
      renderRef.current();
      handlersRef.current.onViewChange(viewOf(map));
    });
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const markers = markersRef.current;
    // The dialog animates in — measure again once it has its final size
    const timer = setTimeout(() => {
      map.invalidateSize();
      renderRef.current();
      handlersRef.current.onViewChange(viewOf(map));
    }, 250);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markers.clear();
    };
  }, []);

  // New points → new cluster index; pins already on the map stay where they are
  useEffect(() => {
    byIdRef.current = new Map(points.map((p) => [p.id, p]));
    const index = new Supercluster<PointProps>({ radius: 60, maxZoom: CLUSTER_MAX_ZOOM });
    index.load(
      points.map((p) => ({
        type: "Feature" as const,
        properties: { id: p.id },
        geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
      })),
    );
    indexRef.current = index;
    // Cluster ids belong to the old index — drop those markers, keep the pins
    const layer = layerRef.current;
    for (const [key, marker] of markersRef.current) {
      if (key.startsWith("c:")) {
        layer?.removeLayer(marker);
        markersRef.current.delete(key);
      }
    }
    renderRef.current();
  }, [points]);

  // Drop the pins whose look changed (old and new selection, or all on a logo change);
  // the next draw recreates them
  const drawnRef = useRef({ selectedId, logo });
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    const markers = markersRef.current;
    const drawn = drawnRef.current;
    const stale = (key: string) =>
      key.startsWith("p:") &&
      (drawn.logo !== logo || key === `p:${drawn.selectedId}` || key === `p:${selectedId}`);
    for (const [key, marker] of markers) {
      if (stale(key)) {
        layer.removeLayer(marker);
        markers.delete(key);
      }
    }
    drawnRef.current = { selectedId, logo };
    renderRef.current();
    const point = selectedId ? byIdRef.current.get(selectedId) : undefined;
    if (point && !map.getBounds().contains([point.lat, point.lon])) {
      map.panTo([point.lat, point.lon]);
    }
  }, [selectedId, logo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    originRef.current?.remove();
    originRef.current = origin
      ? L.circleMarker([origin.lat, origin.lon], {
          radius: 7,
          weight: 3,
          className: "point-origin",
          interactive: false,
        }).addTo(map)
      : null;
  }, [origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !target) return;
    if (target.kind === "fit") {
      const [s, w, n, e] = target.bbox;
      map.fitBounds(
        [
          [s, w],
          [n, e],
        ],
        { padding: [24, 24], maxZoom: target.maxZoom },
      );
    } else {
      map.setView([target.lat, target.lon], target.zoom);
    }
  }, [target]);

  return <div ref={containerRef} className="isolate h-full min-h-56 w-full" />;
}
