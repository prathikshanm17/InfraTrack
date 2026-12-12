import { NextResponse, type NextRequest } from "next/server";
import { BENGALURU_BOUNDS } from "@/lib/constants/geo";

const reverseCache = new Map<
  string,
  { address: string; area: string; expiresAt: number }
>();
const forwardCache = new Map<
  string,
  { lat: number; lng: number; address: string; area: string; expiresAt: number }
>();
const CACHE_TTL_MS = 1000 * 60 * 30;
let lastRequestAt = 0;

async function throttleNominatim() {
  const now = Date.now();
  const waitMs = Math.max(0, 1000 - (now - lastRequestAt));
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastRequestAt = Date.now();
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();

  if (query) {
    const cacheKey = query.toLowerCase();
    const cached = forwardCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json({
        lat: cached.lat,
        lng: cached.lng,
        address: cached.address,
        area: cached.area,
        cached: true,
      });
    }

    await throttleNominatim();

    try {
      const viewbox = `${BENGALURU_BOUNDS.minLng},${BENGALURU_BOUNDS.maxLat},${BENGALURU_BOUNDS.maxLng},${BENGALURU_BOUNDS.minLat}`;
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        query
      )}&viewbox=${encodeURIComponent(viewbox)}&bounded=1&limit=1&addressdetails=1`;

      const res = await fetch(searchUrl, {
        headers: {
          "User-Agent":
            "InfraTrack-Bengaluru-CivicApp/1.0 (https://github.com/vishnud2006/InfraTrack)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });

      if (!res.ok) {
        return NextResponse.json(
          { error: `Geocoder returned HTTP ${res.status}` },
          { status: 502 }
        );
      }

      const items = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name?: string;
        address?: {
          suburb?: string;
          neighbourhood?: string;
          quarter?: string;
          city?: string;
        };
      }>;

      const first = items[0];
      if (!first) {
        return NextResponse.json(
          { error: "Location not found. Click on the map to pin manually." },
          { status: 404 }
        );
      }

      const lat = Number(Number(first.lat).toFixed(6));
      const lng = Number(Number(first.lon).toFixed(6));
      const addr = first.address ?? {};
      const area =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.city ||
        query;
      const address = first.display_name || area;

      forwardCache.set(cacheKey, {
        lat,
        lng,
        address,
        area,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return NextResponse.json({ lat, lng, address, area, cached: false });
    } catch {
      return NextResponse.json(
        { error: "Address search failed. Click on the map to pin manually." },
        { status: 502 }
      );
    }
  }

  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = reverseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({
      address: cached.address,
      area: cached.area,
      cached: true,
    });
  }

  await throttleNominatim();

  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;

    const res = await fetch(nominatimUrl, {
      headers: {
        "User-Agent": "InfraTrack-Bengaluru-CivicApp/1.0 (https://github.com/vishnud2006/InfraTrack)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Geocoder returned HTTP ${res.status}` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        quarter?: string;
        road?: string;
        city_district?: string;
        city?: string;
      };
    };

    const addr = data.address ?? {};
    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      addr.city ||
      "Bengaluru";
    const address =
      data.display_name || [addr.road, area].filter(Boolean).join(", ") || area;

    reverseCache.set(key, {
      address,
      area,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return NextResponse.json({ address, area, cached: false });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Reverse geocoding failed. Enter address manually.",
      },
      { status: 502 }
    );
  }
}
