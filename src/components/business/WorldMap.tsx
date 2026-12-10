/**
 * Reusable global creator map (Leaflet + OpenStreetMap, clustered markers).
 * Browser-only: load via React.lazy behind <ClientOnly> (see CreatorMap).
 */
import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.Default.css";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";

import type { Creator } from "@/data/mock";

export interface WorldMapProps {
  creators: Creator[];
  center?: { lat: number; lng: number } | null;
  radiusKm?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

function sanitizeImageUrl(url: string | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    // Invalid URL
  }
  return "";
}

function avatarIcon(c: Creator, active: boolean) {
  const wrapper = document.createElement("div");
  wrapper.style.width = "44px";
  wrapper.style.height = "44px";
  wrapper.style.borderRadius = "9999px";
  wrapper.style.overflow = "hidden";
  wrapper.style.border = `3px solid ${active ? "var(--accent)" : "var(--card)"}`;
  wrapper.style.boxShadow = "0 6px 16px rgb(0 0 0 / .25)";
  wrapper.style.background = "var(--secondary)";
  wrapper.style.display = "grid";
  wrapper.style.placeItems = "center";

  const safeSrc = sanitizeImageUrl(c.avatar);
  if (safeSrc) {
    const img = document.createElement("img");
    img.src = safeSrc;
    img.alt = c.name || "";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "cover";
    wrapper.appendChild(img);
  } else {
    const span = document.createElement("span");
    span.textContent = (c.name || "C").slice(0, 1).toUpperCase();
    span.style.fontWeight = "600";
    span.style.fontSize = "14px";
    wrapper.appendChild(span);
  }

  return L.divIcon({
    className: "",
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: wrapper,
  });
}

function hasValidCoords(c: Creator): c is Creator & { geo: { lat: number; lng: number } } {
  return (
    c.geo.lat != null &&
    c.geo.lng != null &&
    Number.isFinite(c.geo.lat) &&
    Number.isFinite(c.geo.lng)
  );
}

function FitView({ creators, center, radiusKm }: WorldMapProps) {
  const map = useMap();
  useEffect(() => {
    if (center && radiusKm) {
      map.fitBounds(L.latLng(center.lat, center.lng).toBounds(radiusKm * 2000), { maxZoom: 12 });
      return;
    }
    const located = creators.filter(hasValidCoords);
    if (!located.length) {
      map.setView([20, 10], 2);
      return;
    }
    const b = L.latLngBounds(located.map((c) => [c.geo.lat, c.geo.lng] as [number, number]));
    map.fitBounds(b, { padding: [40, 40], maxZoom: 10 });
  }, [map, creators, center, radiusKm]);
  return null;
}

export default function WorldMap(props: WorldMapProps) {
  const { creators, center, radiusKm, selectedId, onSelect } = props;
  const validItems = useMemo(() => creators.filter(hasValidCoords), [creators]);
  const markers = useMemo(
    () =>
      validItems.map((c) => (
        <Marker
          key={c.id}
          position={[c.geo.lat, c.geo.lng]}
          icon={avatarIcon(c, c.id === selectedId)}
          title={c.name || "Creator location"}
          alt={c.name || "Creator location"}
          keyboard
          eventHandlers={{ click: () => onSelect?.(c.id) }}
        >
          <Popup>
            <strong>{c.name}</strong>
            <br />
            {c.category}
            {c.geo.city || c.geo.country
              ? ` · ${[c.geo.city, c.geo.country].filter(Boolean).join(", ")}`
              : ""}
          </Popup>
        </Marker>
      )),
    [validItems, selectedId, onSelect],
  );

  return (
    <div className="relative size-full">
      <MapContainer
        center={[20, 10]}
        zoom={2}
        minZoom={2}
        worldCopyJump
        scrollWheelZoom
        className="size-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MarkerClusterGroup chunkedLoading>{markers}</MarkerClusterGroup>
        {center && radiusKm ? (
          <Circle
            center={[center.lat, center.lng]}
            radius={radiusKm * 1000}
            pathOptions={{ color: "var(--primary)", weight: 1.5, fillOpacity: 0.08 }}
          />
        ) : null}
        <FitView {...props} />
      </MapContainer>
      {validItems.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center p-4">
          <div className="rounded-xl border border-border bg-card/95 px-4 py-2.5 text-center text-xs text-muted-foreground shadow-soft backdrop-blur">
            No creators with mapped coordinates match your current filters.
          </div>
        </div>
      )}
    </div>
  );
}
