"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoJsonObject } from "geojson";
import talukBoundaries from "@/lib/constants/taluk-boundaries.json";
import { CATEGORY_LABELS, STATUS_META } from "@/lib/status";
import type { MapIssuePin } from "@/types/domain";

const BENGALURU_CENTER: [number, number] = [13.06, 77.62];

function createSinglePinIcon(isAlert: boolean) {
  const color = isAlert ? "hsl(var(--alert-orange))" : "hsl(var(--brand-teal))";
  return L.divIcon({
    className: "infratrack-issue-pin",
    html: `<div style="width:14px;height:14px;border-radius:4px;background:${color};border:2px solid hsl(var(--bg-surface));box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

function createClusterIcon(count: number) {
  return L.divIcon({
    className: "infratrack-cluster-pin",
    html: `<div style="min-width:26px;height:26px;padding:0 6px;border-radius:4px;background:hsl(var(--brand-teal));color:hsl(var(--primary-foreground));border:2px solid hsl(var(--bg-surface));display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:12px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,0.28);">${count}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function IssueMapInner({
  pins,
  heightClass = "h-[420px]",
  zoom = 12,
  onSelectPin,
}: {
  pins: MapIssuePin[];
  heightClass?: string;
  zoom?: number;
  onSelectPin?: (pin: MapIssuePin) => void;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const layerRef = React.useRef<L.LayerGroup | null>(null);
  const onSelectRef = React.useRef(onSelectPin);
  onSelectRef.current = onSelectPin;

  const renderClusters = React.useCallback(
    (map: L.Map, layer: L.LayerGroup, items: MapIssuePin[]) => {
      layer.clearLayers();
      const currentZoom = map.getZoom();

      // Cluster grid cell size shrinks as zoom increases; disable clustering at zoom >= 14
      if (currentZoom >= 14 || items.length <= 1) {
        for (const pin of items) {
          const isAlert =
            pin.priority === "critical" || pin.priority === "high";
          const marker = L.marker([pin.lat, pin.lng], {
            icon: createSinglePinIcon(isAlert),
          });
          const statusLabel = STATUS_META[pin.status].label;
          const catLabel = CATEGORY_LABELS[pin.category];
          marker.bindPopup(
            `<div style="font-family:var(--font-sans);min-width:180px;">
              <div style="font-family:var(--font-mono);font-size:11px;color:hsl(var(--ink-muted));">${escapeHtml(pin.code)}</div>
              <div style="font-weight:600;font-size:13px;margin:2px 0;color:hsl(var(--ink-primary));">${escapeHtml(pin.title)}</div>
              <div style="font-size:12px;color:hsl(var(--ink-secondary));">${escapeHtml(catLabel)} · ${escapeHtml(statusLabel)}</div>
              <div style="font-size:11px;color:hsl(var(--ink-muted));margin-top:2px;">${escapeHtml(pin.area)}</div>
            </div>`
          );
          marker.on("click", () => {
            onSelectRef.current?.(pin);
          });
          marker.addTo(layer);
        }
        return;
      }

      const cellDegrees = 0.025 * Math.pow(0.55, Math.max(0, currentZoom - 11));
      const buckets = new Map<string, MapIssuePin[]>();

      for (const pin of items) {
        const gx = Math.floor(pin.lat / cellDegrees);
        const gy = Math.floor(pin.lng / cellDegrees);
        const key = `${gx}:${gy}`;
        const existing = buckets.get(key) ?? [];
        existing.push(pin);
        buckets.set(key, existing);
      }

      for (const group of buckets.values()) {
        if (group.length === 1) {
          const pin = group[0];
          const isAlert =
            pin.priority === "critical" || pin.priority === "high";
          const marker = L.marker([pin.lat, pin.lng], {
            icon: createSinglePinIcon(isAlert),
          });
          marker.bindPopup(
            `<div style="font-family:var(--font-sans);min-width:180px;">
              <div style="font-family:var(--font-mono);font-size:11px;color:hsl(var(--ink-muted));">${escapeHtml(pin.code)}</div>
              <div style="font-weight:600;font-size:13px;margin:2px 0;color:hsl(var(--ink-primary));">${escapeHtml(pin.title)}</div>
              <div style="font-size:12px;color:hsl(var(--ink-secondary));">${escapeHtml(CATEGORY_LABELS[pin.category])} · ${escapeHtml(STATUS_META[pin.status].label)}</div>
              <div style="font-size:11px;color:hsl(var(--ink-muted));margin-top:2px;">${escapeHtml(pin.area)}</div>
            </div>`
          );
          marker.on("click", () => {
            onSelectRef.current?.(pin);
          });
          marker.addTo(layer);
        } else {
          const avgLat =
            group.reduce((sum, p) => sum + p.lat, 0) / group.length;
          const avgLng =
            group.reduce((sum, p) => sum + p.lng, 0) / group.length;
          const cluster = L.marker([avgLat, avgLng], {
            icon: createClusterIcon(group.length),
          });
          cluster.on("click", () => {
            map.setView([avgLat, avgLng], Math.min(16, currentZoom + 2));
          });
          cluster.addTo(layer);
        }
      }
    },
    []
  );

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const center: [number, number] =
      pins.length > 0 ? [pins[0].lat, pins[0].lng] : BENGALURU_CENTER;

    const map = L.map(containerRef.current, {
      center,
      zoom,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const boundaryLayer = L.geoJSON(talukBoundaries as unknown as GeoJsonObject, {
      style: {
        color: "#0F5C5C",
        weight: 1.5,
        opacity: 0.7,
        fillColor: "#0F5C5C",
        fillOpacity: 0.04,
      },
      onEachFeature: (feature, featureLayer) => {
        const name = (feature.properties as { name?: string } | undefined)?.name;
        if (name) {
          featureLayer.bindTooltip(`${name} taluk`, { sticky: true });
        }
      },
    }).addTo(map);

    if (pins.length === 0) {
      const bounds = boundaryLayer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [16, 16] });
      }
    }

    renderClusters(map, layer, pins);

    map.on("zoomend", () => {
      renderClusters(map, layer, pins);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!mapRef.current || !layerRef.current) return;
    renderClusters(mapRef.current, layerRef.current, pins);
  }, [pins, renderClusters]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-md border border-border ${heightClass}`}
      aria-label="Public infrastructure issues map"
    />
  );
}
