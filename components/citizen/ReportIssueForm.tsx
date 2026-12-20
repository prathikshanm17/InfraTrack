"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  LocateFixed,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  checkNearbyDuplicatesAction,
  submitComplaintAction,
} from "@/app/citizen/actions";
import {
  DraftPhotoUploader,
  type DraftPhotoItem,
} from "@/components/citizen/DraftPhotoUploader";
import { MapPicker } from "@/components/shared/MapPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_GPS_ACCURACY_METERS,
  MAX_PIN_ADJUST_METERS,
  clampPinToRadius,
} from "@/lib/constants/geo";
import {
  SERVED_TALUKS_LIST_TEXT,
  TALUK_NAMES,
  TALUK_SLUGS,
  detectTalukForCoordinates,
  type TalukSlug,
} from "@/lib/constants/taluks";
import { CATEGORY_LABELS } from "@/lib/status";
import { generateUuid } from "@/lib/utils";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";
import type { AssetCategory, AssetRecord, LocationSource } from "@/types/domain";

const STEPS = [
  "Taluk",
  "Category",
  "Photos",
  "Location",
  "Details",
  "Review",
] as const;

const LAST_TALUK_KEY = "infratrack_last_taluk";

interface NearbyMatch {
  id: string;
  code: string;
  title: string;
  distanceMeters: number;
  isOwn: boolean;
}

function readCurrentGpsPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });
}

export function ReportIssueForm({
  assets,
  initialAssetId,
  initialCategory,
}: {
  assets: AssetRecord[];
  initialAssetId?: string;
  initialCategory?: AssetCategory;
}) {
  const router = useRouter();
  const [draftId, setDraftId] = React.useState("");
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    setDraftId((prev) => prev || generateUuid());
    try {
      const saved = window.localStorage.getItem(LAST_TALUK_KEY);
      if (saved && (TALUK_SLUGS as readonly string[]).includes(saved)) {
        setTalukSlug(saved as TalukSlug);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Step 1: Taluk
  const [talukSlug, setTalukSlug] = React.useState<TalukSlug>("yelahanka");
  const [detectedTaluk, setDetectedTaluk] = React.useState<{
    slug: TalukSlug;
    name: string;
  } | null>(null);
  const [outsideAllTaluks, setOutsideAllTaluks] = React.useState(false);

  // Step 2: Category & asset
  const [category, setCategory] = React.useState<AssetCategory>(
    initialCategory ?? "road"
  );
  const [assetId, setAssetId] = React.useState<string>(initialAssetId ?? "none");

  // Step 2: Immediate draft photos
  const [photoItems, setPhotoItems] = React.useState<DraftPhotoItem[]>([]);

  // Step 3: Location ("Use my current location" vs "Set on map")
  const [locationMode, setLocationMode] = React.useState<"gps" | "map_pin">(
    "gps"
  );
  const [locationSource, setLocationSource] =
    React.useState<LocationSource>("gps");
  const [lat, setLat] = React.useState<number | null>(null);
  const [lng, setLng] = React.useState<number | null>(null);
  const [gpsLat, setGpsLat] = React.useState<number | null>(null);
  const [gpsLng, setGpsLng] = React.useState<number | null>(null);
  const [pinDistanceMeters, setPinDistanceMeters] = React.useState<
    number | null
  >(null);
  const [accuracyMeters, setAccuracyMeters] = React.useState<number | null>(
    null
  );
  const [capturedAt, setCapturedAt] = React.useState<string | null>(null);
  const [gpsAttempted, setGpsAttempted] = React.useState(false);
  const [insecureContextBlocked, setInsecureContextBlocked] =
    React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [geoNotice, setGeoNotice] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchingAddress, setSearchingAddress] = React.useState(false);
  const [viewCenter, setViewCenter] = React.useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [area, setArea] = React.useState("");
  const [nearbyMatches, setNearbyMatches] = React.useState<NearbyMatch[]>([]);

  // Step 4: Details
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [landmark, setLandmark] = React.useState("");

  // Form state
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const filteredAssets = React.useMemo(
    () => assets.filter((a) => a.category === category),
    [assets, category]
  );

  const uploadedPhotoPaths = React.useMemo(
    () =>
      photoItems
        .filter((item) => item.status === "uploaded" && item.storagePath)
        .map((item) => item.storagePath as string),
    [photoItems]
  );

  const hasUploadingPhotos = React.useMemo(
    () =>
      photoItems.some(
        (item) => item.status === "compressing" || item.status === "uploading"
      ),
    [photoItems]
  );

  React.useEffect(() => {
    if (lat === null || lng === null) {
      return;
    }
    let active = true;
    checkNearbyDuplicatesAction({ category, lat, lng }).then((res) => {
      if (active && res.ok) {
        setNearbyMatches(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [category, lat, lng]);

  function handleAssetChange(value: string) {
    setAssetId(value);
    const chosen = assets.find((a) => a.id === value);
    if (chosen && !area.trim()) {
      setArea(chosen.ward);
    }
  }

  async function reverseGeocode(nextLat: number, nextLng: number) {
    try {
      const res = await fetch(
        `/api/geocode?lat=${encodeURIComponent(nextLat)}&lng=${encodeURIComponent(
          nextLng
        )}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as { address?: string; area?: string };
      if (data.area || data.address) {
        setArea(data.area ?? data.address ?? "");
      }
    } catch {
      // Keep typed address if reverse geocoding fails
    }
  }

  const requestGpsLocation = React.useCallback(async () => {
    setError(null);
    setGeoNotice(null);
    setLocationMode("gps");
    setGpsAttempted(true);

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setInsecureContextBlocked(true);
      setLocationSource("manual");
      setGeoNotice(
        "Geolocation is blocked because this page is not on HTTPS."
      );
      return;
    }
    setInsecureContextBlocked(false);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationSource("manual");
      setGeoNotice(
        "This browser does not support GPS geolocation. Switch to Set on map or enter the street address manually below."
      );
      return;
    }

    if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
      try {
        const perm = await navigator.permissions.query({
          name: "geolocation",
        });
        if (perm.state === "denied") {
          setLocationSource("manual");
          setGeoNotice(
            "Location permission is denied. Browser: click the lock/info icon in the address bar -> Site settings -> Location -> Allow. Phone: Settings -> Location -> App permissions -> Browser -> Allow, then tap Retry."
          );
          return;
        }
      } catch {
        // Ignore browsers that reject permissions.query("geolocation")
      }
    }

    setLocating(true);
    try {
      const position = await readCurrentGpsPosition();
      const nextLat = Number(position.coords.latitude.toFixed(6));
      const nextLng = Number(position.coords.longitude.toFixed(6));
      const nextAcc = Math.round(position.coords.accuracy);
      const nextCapturedAt = new Date().toISOString();

      if (nextAcc > MAX_GPS_ACCURACY_METERS) {
        setLat(null);
        setLng(null);
        setGpsLat(null);
        setGpsLng(null);
        setPinDistanceMeters(null);
        setAccuracyMeters(nextAcc);
        setCapturedAt(null);
        setLocationSource("gps");
        setGeoNotice(
          `GPS accuracy is +/-${nextAcc} m (must be <= 100 m). Move outdoors or turn on precise location, then tap Retry.`
        );
        return;
      }

      const detected = detectTalukForCoordinates(nextLat, nextLng);
      if (!detected) {
        setDetectedTaluk(null);
        setOutsideAllTaluks(true);
        setLat(null);
        setLng(null);
        setGpsLat(null);
        setGpsLng(null);
        setPinDistanceMeters(null);
        setAccuracyMeters(nextAcc);
        setCapturedAt(null);
        setError(
          `Your GPS reading is outside the served area. InfraTrack serves only ${SERVED_TALUKS_LIST_TEXT}.`
        );
        return;
      }

      setOutsideAllTaluks(false);
      setDetectedTaluk(detected);
      setLat(nextLat);
      setLng(nextLng);
      setGpsLat(nextLat);
      setGpsLng(nextLng);
      setPinDistanceMeters(0);
      setAccuracyMeters(nextAcc);
      setCapturedAt(nextCapturedAt);
      setLocationSource("gps");
      setGeoNotice(
        `Device GPS locked in ${detected.name} taluk (+/-${nextAcc} m accuracy).`
      );
      void reverseGeocode(nextLat, nextLng);
    } catch (err) {
      const geoErr = err as GeolocationPositionError;
      if (geoErr?.code === 1) {
        setLocationSource("manual");
        setGeoNotice(
          "Location permission was denied. Browser: Site settings -> Location -> Allow. Phone: Settings -> Location -> Browser permissions -> Allow, then tap Retry, or use Set on map."
        );
      } else if (geoErr?.code === 2) {
        setLocationSource("manual");
        setGeoNotice(
          "Device GPS position is currently unavailable. Turn on device location services or switch to Set on map."
        );
      } else {
        setLocationSource("manual");
        setGeoNotice(
          "GPS request timed out after 15 seconds. Move outdoors and tap Retry, or switch to Set on map."
        );
      }
    } finally {
      setLocating(false);
    }
  }, []);

  // Automatically request GPS when entering Step 4 (Location) for the first time
  React.useEffect(() => {
    if (step === 3 && !gpsAttempted && !locating) {
      void requestGpsLocation();
    }
  }, [step, gpsAttempted, locating, requestGpsLocation]);

  function handleSelectMapMode() {
    setError(null);
    setLocationMode("map_pin");
    setLocationSource("map_pin");
    if (gpsLat !== null && gpsLng !== null) {
      setGeoNotice(
        `Tap the map or drag the pin within ${MAX_PIN_ADJUST_METERS} m of your GPS fix.`
      );
    } else {
      setGeoNotice(
        "Unverified location: tap the map inside Bengaluru to place a pin."
      );
    }
  }

  function handleMapPinChange(coords: { lat: number; lng: number }) {
    setError(null);
    setLocationMode("map_pin");
    setLocationSource("map_pin");

    if (gpsLat !== null && gpsLng !== null) {
      const result = clampPinToRadius(
        gpsLat,
        gpsLng,
        coords.lat,
        coords.lng,
        MAX_PIN_ADJUST_METERS
      );
      setLat(result.lat);
      setLng(result.lng);
      setPinDistanceMeters(result.distanceMeters);
      if (result.clamped) {
        setGeoNotice(
          `Pin clamped to ${MAX_PIN_ADJUST_METERS} m maximum distance from your GPS fix.`
        );
      } else {
        setGeoNotice(
          `Pin set ${result.distanceMeters} m from your GPS fix.`
        );
      }
      void reverseGeocode(result.lat, result.lng);
      return;
    }

    const detected = detectTalukForCoordinates(coords.lat, coords.lng);
    if (!detected) {
      setDetectedTaluk(null);
      setOutsideAllTaluks(true);
      setError(
        `Pin is outside all served taluks. InfraTrack serves only ${SERVED_TALUKS_LIST_TEXT}.`
      );
      return;
    }

    setOutsideAllTaluks(false);
    setDetectedTaluk(detected);
    setLat(coords.lat);
    setLng(coords.lng);
    setPinDistanceMeters(null);
    setGeoNotice(`Unverified location: manual pin placed in ${detected.name} taluk.`);
    void reverseGeocode(coords.lat, coords.lng);
  }

  async function handleAddressSearch() {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    setSearchingAddress(true);
    setError(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {
        lat?: number;
        lng?: number;
        error?: string;
      };
      if (!res.ok || typeof data.lat !== "number" || typeof data.lng !== "number") {
        setError(data.error ?? "Address not found in served taluks.");
        return;
      }
      // Recenter map only; never move the pin without the citizen's tap.
      setViewCenter({ lat: data.lat, lng: data.lng });
      setGeoNotice(
        "Map centered on search result. Tap the map to place or move your pin."
      );
    } catch {
      setError("Could not search address right now.");
    } finally {
      setSearchingAddress(false);
    }
  }

  const ownDup50m = nearbyMatches.find((m) => m.isOwn && m.distanceMeters <= 50);
  const similarOther100m = nearbyMatches.filter(
    (m) => !m.isOwn && m.distanceMeters <= 100
  );

  function validateStep(currentStep: number): boolean {
    setError(null);
    if (currentStep === 2) {
      if (hasUploadingPhotos) {
        setError("Wait for photo uploads to finish before continuing.");
        return false;
      }
      if (uploadedPhotoPaths.length < 1) {
        setError("Upload at least 1 photo of the issue before continuing.");
        return false;
      }
    }
    if (currentStep === 3) {
      if (outsideAllTaluks) {
        setError(
          `InfraTrack serves only ${SERVED_TALUKS_LIST_TEXT}.`
        );
        return false;
      }
      if (locationSource === "gps") {
        if (lat === null || lng === null || !capturedAt) {
          setError(
            "GPS location is required. Tap Retry or switch to Set on map."
          );
          return false;
        }
        if (accuracyMeters !== null && accuracyMeters > MAX_GPS_ACCURACY_METERS) {
          setError(
            "Move outdoors or turn on precise location, then try again."
          );
          return false;
        }
      }
      if (locationSource === "map_pin" && (lat === null || lng === null)) {
        setError("Tap the map to place the issue pin.");
        return false;
      }
      if (ownDup50m) {
        setError(
          `You already have an open report (${ownDup50m.code}) in this category within 50 m.`
        );
        return false;
      }
      if (area.trim().length < 2) {
        setError("Enter the street address or ward name (at least 2 characters).");
        return false;
      }
    }
    if (currentStep === 4) {
      if (title.trim().length < 6) {
        setError("Issue title must be at least 6 characters.");
        return false;
      }
      if (description.trim().length < 15) {
        setError("Description must be at least 15 characters.");
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    if (validateStep(step)) {
      setStep((s) => Math.min(STEPS.length - 1, s + 1));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateStep(2) || !validateStep(3) || !validateStep(4)) return;

    setSubmitting(true);
    setError(null);

    let submitLat = lat;
    let submitLng = lng;
    let submitAcc = accuracyMeters;
    let submitCapturedAt = capturedAt;
    let submitSource: LocationSource = locationSource;

    // On Step 5 submit, read GPS position again for a fresh reading when using GPS
    if (
      locationSource === "gps" &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator &&
      window.isSecureContext
    ) {
      try {
        const freshPos = await readCurrentGpsPosition();
        const freshAcc = Math.round(freshPos.coords.accuracy);
        if (freshAcc <= MAX_GPS_ACCURACY_METERS) {
          submitLat = Number(freshPos.coords.latitude.toFixed(6));
          submitLng = Number(freshPos.coords.longitude.toFixed(6));
          submitAcc = freshAcc;
          submitCapturedAt = new Date().toISOString();
          setLat(submitLat);
          setLng(submitLng);
          setAccuracyMeters(submitAcc);
          setCapturedAt(submitCapturedAt);
        } else {
          setSubmitting(false);
          setError("Move outdoors or turn on precise location, then try again.");
          return;
        }
      } catch {
        // Keep existing reading if still valid within 5 minutes
        if (!submitCapturedAt || submitLat === null || submitLng === null) {
          submitSource = "manual";
        }
      }
    }

    const formData = new FormData();
    formData.set(
      "payload",
      JSON.stringify({
        talukSlug,
        category,
        assetId: assetId === "none" ? undefined : assetId,
        title: title.trim(),
        description: description.trim(),
        area: area.trim(),
        landmark: landmark.trim() || undefined,
        locationSource: submitSource,
        lat: submitSource === "manual" ? null : submitLat,
        lng: submitSource === "manual" ? null : submitLng,
        gpsLat: submitSource === "gps" ? submitLat : gpsLat,
        gpsLng: submitSource === "gps" ? submitLng : gpsLng,
        pinDistanceMeters: submitSource === "map_pin" ? pinDistanceMeters : 0,
        accuracyMeters: submitSource === "manual" ? null : submitAcc,
        capturedAt: submitSource === "manual" ? null : submitCapturedAt,
        draftId,
        draftPhotoPaths: uploadedPhotoPaths,
      })
    );

    const result = await submitComplaintAction(formData);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      toast.error(result.error);
      return;
    }

    toast.success(
      result.data.message ?? `Complaint ${result.data.code} submitted`
    );
    router.push(`/citizen/complaints/${result.data.id}`);
    router.refresh();
  }

  const chosenAsset = assets.find((a) => a.id === assetId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-24 sm:pb-6">
      {/* Progress indicator */}
      <div className="rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--ink)]">
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </span>
          <span className="font-mono text-[var(--muted-text)]">
            {Math.round(((step + 1) / STEPS.length) * 100)}%
          </span>
        </div>
        <div className="mt-2 grid grid-cols-6 gap-1">
          {STEPS.map((label, idx) => (
            <div
              key={label}
              className={
                idx <= step
                  ? "h-1.5 rounded-[4px] bg-[var(--primary)]"
                  : "h-1.5 rounded-[4px] bg-[var(--border)]"
              }
              aria-hidden="true"
            />
          ))}
        </div>
      </div>

      {/* Main step card */}
      <div className="rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-[4px] border border-[var(--status-rejected-border)] bg-[var(--status-rejected-bg)] px-3 py-2 text-sm text-[var(--status-rejected-fg)]"
          >
            {error}
          </div>
        )}

        {/* Step 1: Select your taluk */}
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)]">
                Select your taluk
              </h2>
              <p className="mt-1 text-xs text-[var(--muted-text)]">
                Choose the taluk where the problem is. Your report goes to the
                admin of that taluk.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TALUK_SLUGS.map((slug) => {
                const selected = talukSlug === slug;
                return (
                  <button
                    key={slug}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setTalukSlug(slug);
                      try {
                        window.localStorage.setItem(LAST_TALUK_KEY, slug);
                      } catch {
                        // Ignore storage errors
                      }
                    }}
                    className={
                      selected
                        ? "flex min-h-[48px] items-center justify-between rounded-[4px] border border-[var(--primary)] bg-[var(--status-verified-bg)] px-3 py-3 text-left text-sm font-semibold text-[var(--primary)]"
                        : "flex min-h-[48px] items-center justify-between rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-left text-sm text-[var(--ink)] hover:bg-[var(--background)]"
                    }
                  >
                    <span>{TALUK_NAMES[slug]}</span>
                    {selected ? (
                      <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Category and optional asset */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Issue Category</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ASSET_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setAssetId("none");
                    }}
                    className={
                      category === cat
                        ? "flex min-h-[44px] items-center justify-between rounded-[4px] border border-[var(--primary)] bg-[var(--status-verified-bg)] px-3 py-2.5 text-left text-sm font-medium text-[var(--primary)]"
                        : "flex min-h-[44px] items-center justify-between rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left text-sm text-[var(--ink)] hover:bg-[var(--background)]"
                    }
                  >
                    <span>{CATEGORY_LABELS[cat]}</span>
                    {category === cat && (
                      <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-select">
                Linked Infrastructure Asset (optional)
              </Label>
              <Select value={assetId} onValueChange={handleAssetChange}>
                <SelectTrigger id="asset-select" className="min-h-[44px]">
                  <SelectValue placeholder="Select nearby asset if known" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    No specific asset (general street issue)
                  </SelectItem>
                  {filteredAssets.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.code} : {a.name} ({a.ward})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-[var(--muted-text)]">
                Linking an asset logs this report against its maintenance record.
              </p>
            </div>
          </div>
        )}

        {/* Step 3: Immediate draft photo upload */}
        {step === 2 && (
          <DraftPhotoUploader
            draftId={draftId}
            items={photoItems}
            onChange={setPhotoItems}
            maxFiles={4}
          />
        )}

        {/* Step 4: Location ("Use my current location" vs "Set on map") */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant={locationMode === "gps" ? "default" : "outline"}
                onClick={() => void requestGpsLocation()}
                disabled={locating}
                className="min-h-[44px] w-full"
              >
                {locating ? (
                  <RefreshCw
                    className="mr-2 h-4 w-4 animate-spin"
                    strokeWidth={1.75}
                  />
                ) : (
                  <LocateFixed className="mr-2 h-4 w-4" strokeWidth={1.75} />
                )}
                {locating
                  ? "Reading GPS..."
                  : gpsAttempted && lat === null
                    ? "Retry current location"
                    : "Use my current location"}
              </Button>
              <Button
                type="button"
                variant={locationMode === "map_pin" ? "default" : "outline"}
                onClick={handleSelectMapMode}
                className="min-h-[44px] w-full"
              >
                Set on map
              </Button>
            </div>

            {geoNotice && (
              <div className="space-y-2 rounded-[4px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--ink)]">
                <p>{geoNotice}</p>
                {insecureContextBlocked ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button asChild size="sm" variant="outline" className="min-h-[40px]">
                      <a
                        href={
                          process.env.NEXT_PUBLIC_SITE_URL
                            ? `${process.env.NEXT_PUBLIC_SITE_URL}/citizen/report`
                            : "http://localhost:3000/citizen/report"
                        }
                      >
                        Use the secure link
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSelectMapMode}
                      className="min-h-[40px]"
                    >
                      Set on map
                    </Button>
                  </div>
                ) : null}
              </div>
            )}

            {locationMode === "map_pin" && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAddressSearch();
                    }
                  }}
                  placeholder="Search Bengaluru street or locality to center map"
                  className="min-h-[44px] flex-1 text-base"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleAddressSearch()}
                  disabled={searchingAddress}
                  className="min-h-[44px]"
                >
                  {searchingAddress ? "Searching..." : "Center map"}
                </Button>
              </div>
            )}

            <MapPicker
              lat={lat}
              lng={lng}
              accuracyMeters={accuracyMeters}
              gpsAnchorLat={gpsLat}
              gpsAnchorLng={gpsLng}
              maxPinRadiusMeters={
                locationMode === "map_pin" && gpsLat !== null
                  ? MAX_PIN_ADJUST_METERS
                  : undefined
              }
              viewCenter={viewCenter}
              interactive={locationMode === "map_pin"}
              onChange={handleMapPinChange}
            />

            <div className="grid grid-cols-1 gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs sm:grid-cols-3">
              <div>
                <span className="text-[var(--muted-text)]">Mode: </span>
                <span className="font-mono font-medium text-[var(--ink)]">
                  {locationSource === "gps"
                    ? "Device GPS"
                    : locationSource === "map_pin"
                      ? gpsLat !== null
                        ? "Map pin (GPS-anchored)"
                        : "Unverified location"
                      : "Manual address"}
                </span>
              </div>
              <div>
                <span className="text-[var(--muted-text)]">Accuracy: </span>
                <span className="font-mono font-medium text-[var(--ink)]">
                  {accuracyMeters !== null ? `+/-${accuracyMeters} m` : "N/A"}
                </span>
              </div>
              <div>
                <span className="text-[var(--muted-text)]">Pin offset: </span>
                <span className="font-mono font-medium text-[var(--ink)]">
                  {pinDistanceMeters !== null
                    ? `${pinDistanceMeters} m`
                    : "Unverified"}
                </span>
              </div>
            </div>

            {detectedTaluk && detectedTaluk.slug !== talukSlug ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] px-3 py-2.5 text-xs text-[var(--status-progress-fg)]">
                <span>
                  Your location is in {detectedTaluk.name}. Change taluk?
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTalukSlug(detectedTaluk.slug);
                    try {
                      window.localStorage.setItem(
                        LAST_TALUK_KEY,
                        detectedTaluk.slug
                      );
                    } catch {
                      // Ignore storage errors
                    }
                  }}
                  className="min-h-[36px]"
                >
                  Switch to {detectedTaluk.name}
                </Button>
              </div>
            ) : null}

            {ownDup50m && (
              <div
                role="alert"
                className="rounded-[4px] border border-[var(--status-rejected-border)] bg-[var(--status-rejected-bg)] p-3 text-sm text-[var(--status-rejected-fg)]"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.75}
                  />
                  <div>
                    <p className="font-medium">
                      You already reported this issue within 50 m (
                      {ownDup50m.code}).
                    </p>
                    <Link
                      href={`/citizen/complaints/${ownDup50m.id}`}
                      className="mt-1 inline-flex min-h-[44px] items-center text-xs font-medium underline"
                    >
                      View your existing report {ownDup50m.code}
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {similarOther100m.length > 0 && (
              <div className="rounded-[4px] border border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] p-3 text-sm text-[var(--status-progress-fg)]">
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.75}
                  />
                  <div className="space-y-1">
                    <p className="font-medium">
                      Similar issue already reported nearby
                    </p>
                    <ul className="space-y-1 text-xs">
                      {similarOther100m.map((d) => (
                        <li key={d.id}>
                          <Link
                            href={`/track?code=${encodeURIComponent(d.code)}`}
                            className="font-mono underline"
                          >
                            {d.code}
                          </Link>{" "}
                          : {d.title} ({d.distanceMeters} m away)
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="issue-area">
                {locationSource === "manual"
                  ? "Street Address / Ward (Manual Fallback)"
                  : "Address / Locality (editable without changing GPS pin)"}
              </Label>
              <Input
                id="issue-area"
                type="text"
                autoComplete="street-address"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. 100 Feet Road, Indiranagar"
                className="min-h-[44px] text-base"
              />
            </div>
          </div>
        )}

        {/* Step 5: Details */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="issue-title">Issue Title</Label>
              <Input
                id="issue-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deep pothole near Metro pillar 42"
                maxLength={120}
                className="min-h-[44px] text-base"
              />
              <p className="text-xs text-[var(--muted-text)]">
                Short summary (6 to 120 characters).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="issue-desc">Detailed Description</Label>
              <Textarea
                id="issue-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe severity, safety hazard, and exact spot..."
                rows={4}
                maxLength={1000}
                className="text-base"
              />
              <p className="text-xs text-[var(--muted-text)]">
                {description.trim().length}/1000 characters (minimum 15).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="issue-landmark">
                Nearby Landmark (optional)
              </Label>
              <Input
                id="issue-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Opposite Metro station Gate 2"
                maxLength={200}
                className="min-h-[44px] text-base"
              />
            </div>
          </div>
        )}

        {/* Step 6: Review and submit */}
        {step === 5 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)]">
                Review and submit
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted-text)]">
                Verify your report details. When you submit, your device GPS
                position will be read again to confirm your location.
              </p>
            </div>

            <dl className="divide-y divide-[var(--border)] rounded-[4px] border border-[var(--border)] bg-[var(--background)] text-sm">
              <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
                <dt className="text-[var(--muted-text)]">Taluk</dt>
                <dd className="col-span-2 font-medium text-[var(--ink)]">
                  {TALUK_NAMES[talukSlug]}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
                <dt className="text-[var(--muted-text)]">Category</dt>
                <dd className="col-span-2 font-medium text-[var(--ink)]">
                  {CATEGORY_LABELS[category]}
                  {chosenAsset ? ` (${chosenAsset.code})` : ""}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
                <dt className="text-[var(--muted-text)]">Address</dt>
                <dd className="col-span-2 text-[var(--ink)]">{area}</dd>
              </div>
              <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
                <dt className="text-[var(--muted-text)]">Title</dt>
                <dd className="col-span-2 font-medium text-[var(--ink)]">
                  {title}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
                <dt className="text-[var(--muted-text)]">Description</dt>
                <dd className="col-span-2 text-[var(--ink)]">{description}</dd>
              </div>
              {landmark.trim() && (
                <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
                  <dt className="text-[var(--muted-text)]">Landmark</dt>
                  <dd className="col-span-2 text-[var(--ink)]">{landmark}</dd>
                </div>
              )}
            </dl>

            <div>
              <p className="mb-2 text-xs font-medium text-[var(--muted-text)]">
                Attached photos ({uploadedPhotoPaths.length})
              </p>
              <div className="grid grid-cols-4 gap-2">
                {photoItems
                  .filter((p) => p.status === "uploaded")
                  .map((p, i) => (
                    <div
                      key={p.localId}
                      className="h-20 overflow-hidden rounded-[4px] border border-[var(--border)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.previewUrl}
                        alt={`Review thumbnail ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
              </div>
            </div>

            {(locationSource === "gps" || locationSource === "map_pin") &&
              lat !== null &&
              lng !== null && (
                <div>
                  <p className="mb-2 text-xs font-medium text-[var(--muted-text)]">
                    Location Pin Preview (
                    {locationSource === "gps"
                      ? `GPS +/-${accuracyMeters ?? "?"} m`
                      : pinDistanceMeters !== null
                        ? `${pinDistanceMeters} m from GPS fix`
                        : "Unverified location"}
                    )
                  </p>
                  <MapPicker
                    lat={lat}
                    lng={lng}
                    accuracyMeters={accuracyMeters}
                    gpsAnchorLat={gpsLat}
                    gpsAnchorLng={gpsLng}
                    interactive={false}
                  />
                </div>
              )}
          </div>
        )}
      </div>

      {/* Sticky bottom action bar (Back / Next / Submit) */}
      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:static sm:rounded-[4px] sm:border sm:p-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(0, s - 1));
            }}
            disabled={step === 0 || submitting}
            className="min-h-[44px] flex-1 sm:flex-initial"
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] flex-1 sm:flex-initial"
            >
              Next
              <ArrowRight className="ml-1.5 h-4 w-4" strokeWidth={1.75} />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] flex-1 sm:flex-initial"
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
