"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const BENGALURU_CENTER: [number, number] = [12.9716, 77.5946];

function createPinIcon(isExif = false) {
  const bg = isExif ? "hsl(var(--alert-orange))" : "hsl(var(--brand-teal))";
  return L.divIcon({
    className: isExif ? "infratrack-exif-pin" : "infratrack-pin",
    html: `<div style="width:18px;height:18px;border-radius:4px;background:${bg};border:2.5px solid hsl(var(--bg-surface));box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export function MapPickerInner({
  lat,
  lng,
  accuracyMeters,
  gpsAnchorLat,
  gpsAnchorLng,
  maxPinRadiusMeters,
  viewCenter,
  exifLat,
  exifLng,
  interactive = true,
  onChange,
  heightClass = "h-[60dvh] sm:h-72",
}: {
  lat: number | null;
  lng: number | null;
  accuracyMeters?: number | null;
  gpsAnchorLat?: number | null;
  gpsAnchorLng?: number | null;
  maxPinRadiusMeters?: number;
  viewCenter?: { lat: number; lng: number } | null;
  exifLat?: number | null;
  exifLng?: number | null;
  interactive?: boolean;
  onChange?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markerRef = React.useRef<L.Marker | null>(null);
  const exifMarkerRef = React.useRef<L.Marker | null>(null);
  const circleRef = React.useRef<L.Circle | null>(null);
  const radiusCircleRef = React.useRef<L.Circle | null>(null);
  const onChangeRef = React.useRef(onChange);
  const interactiveRef = React.useRef(interactive);
  onChangeRef.current = onChange;
  interactiveRef.current = interactive;

  const attachDragHandler = React.useCallback((marker: L.Marker) => {
    marker.on("dragend", () => {
      if (!interactiveRef.current) return;
      const pos = marker.getLatLng();
      onChangeRef.current?.({
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      });
    });
  }, []);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initial: [number, number] =
      lat !== null && lng !== null ? [lat, lng] : BENGALURU_CENTER;

    const map = L.map(containerRef.current, {
      center: initial,
      zoom: lat !== null && lng !== null ? 15 : 12,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    if (lat !== null && lng !== null) {
      const marker = L.marker([lat, lng], {
        icon: createPinIcon(false),
        draggable: interactiveRef.current,
      }).addTo(map);
      attachDragHandler(marker);
      markerRef.current = marker;
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!interactiveRef.current) return;
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      onChangeRef.current?.({ lat: nextLat, lng: nextLng });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      exifMarkerRef.current = null;
      circleRef.current = null;
      radiusCircleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!mapRef.current) return;

    if (lat !== null && lng !== null) {
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
        if (markerRef.current.dragging) {
          if (interactive) {
            markerRef.current.dragging.enable();
          } else {
            markerRef.current.dragging.disable();
          }
        }
      } else {
        const marker = L.marker([lat, lng], {
          icon: createPinIcon(false),
          draggable: interactive,
        }).addTo(mapRef.current);
        attachDragHandler(marker);
        markerRef.current = marker;
      }

      mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 15));
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }

    const circleLat = gpsAnchorLat ?? lat;
    const circleLng = gpsAnchorLng ?? lng;

    if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }
    if (
      circleLat !== null &&
      circleLat !== undefined &&
      circleLng !== null &&
      circleLng !== undefined &&
      accuracyMeters &&
      accuracyMeters > 0
    ) {
      circleRef.current = L.circle([circleLat, circleLng], {
        radius: accuracyMeters,
        color: "hsl(180 72% 21%)",
        fillColor: "hsl(180 72% 21%)",
        fillOpacity: 0.12,
        weight: 1,
      }).addTo(mapRef.current);
    }

    if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
      radiusCircleRef.current = null;
    }
    if (
      gpsAnchorLat !== null &&
      gpsAnchorLat !== undefined &&
      gpsAnchorLng !== null &&
      gpsAnchorLng !== undefined &&
      maxPinRadiusMeters &&
      maxPinRadiusMeters > 0
    ) {
      radiusCircleRef.current = L.circle([gpsAnchorLat, gpsAnchorLng], {
        radius: maxPinRadiusMeters,
        color: "hsl(215 15% 40%)",
        fill: false,
        dashArray: "4 4",
        weight: 1.5,
      }).addTo(mapRef.current);
    }

    if (exifMarkerRef.current) {
      exifMarkerRef.current.remove();
      exifMarkerRef.current = null;
    }
    if (
      exifLat !== null &&
      exifLat !== undefined &&
      exifLng !== null &&
      exifLng !== undefined
    ) {
      exifMarkerRef.current = L.marker([exifLat, exifLng], {
        icon: createPinIcon(true),
        draggable: false,
      })
        .bindPopup("Photo EXIF GPS location")
        .addTo(mapRef.current);
    }
  }, [
    lat,
    lng,
    accuracyMeters,
    gpsAnchorLat,
    gpsAnchorLng,
    maxPinRadiusMeters,
    exifLat,
    exifLng,
    interactive,
    attachDragHandler,
  ]);

  React.useEffect(() => {
    if (!mapRef.current || !viewCenter) return;
    mapRef.current.setView([viewCenter.lat, viewCenter.lng], 16);
  }, [viewCenter]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-[4px] border border-border ${heightClass}`}
        aria-label="Issue location map"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {interactive
            ? "Tap the map or drag the pin to adjust the location."
            : "Pin is locked to your device GPS reading."}
        </span>
        <span className="font-mono text-foreground">
          {lat !== null && lng !== null
            ? `${lat.toFixed(6)}, ${lng.toFixed(6)}`
            : "No pin placed yet"}
        </span>
      </div>
    </div>
  );
}
