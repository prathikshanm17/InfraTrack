"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const MapPickerInner = dynamic(
  () => import("./MapPickerInner").then((mod) => mod.MapPickerInner),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-[60dvh] w-full rounded-[4px] sm:h-72" />
    ),
  }
);

export function MapPicker(props: {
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
  return <MapPickerInner {...props} />;
}
