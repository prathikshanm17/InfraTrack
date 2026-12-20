"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  BENGALURU_CENTER,
  DUPLICATE_BLOCK_METERS,
  EXIF_MISMATCH_METERS,
  FUTURE_CLOCK_SKEW_MS,
  MAX_CAPTURE_AGE_MS,
  MAX_GPS_ACCURACY_METERS,
  MAX_PIN_ADJUST_METERS,
  MAX_REPORTS_PER_24H,
  isWithinServiceArea,
} from "@/lib/constants/geo";
import {
  SERVED_TALUKS_LIST_TEXT,
  detectTalukForCoordinates,
} from "@/lib/constants/taluks";
import {
  findNearbyOpenComplaints,
  haversineMeters,
} from "@/lib/data/complaints";
import {
  createNotificationRecord,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/lib/data/notifications";
import { verifyActionRole } from "@/lib/data/profiles";
import { extractJpegExifGps } from "@/lib/location/exif";
import { canTransitionStatus } from "@/lib/status";
import { createAdminServiceClient } from "@/lib/supabase/admin-client";
import { createClient } from "@/lib/supabase/server";
import {
  ASSET_CATEGORIES,
  MAX_COMPLAINT_PHOTOS,
  rateComplaintSchema,
  reopenComplaintSchema,
  submitComplaintSchema,
  validatePhotoFile,
} from "@/lib/validations/complaints";
import type { ActionResult } from "@/types/action";
import type {
  AssetCategory,
  ComplaintStatus,
  ExifStatus,
  LocationStatus,
} from "@/types/domain";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function generateComplaintCode(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `INF-${year}-${suffix}`;
}

export async function checkNearbyDuplicatesAction(input: {
  category: AssetCategory;
  lat: number;
  lng: number;
}): Promise<
  ActionResult<
    Array<{
      id: string;
      code: string;
      title: string;
      distanceMeters: number;
      isOwn: boolean;
    }>
  >
> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!ASSET_CATEGORIES.includes(input.category)) {
    return { ok: false, error: "Invalid category." };
  }

  const matches = await findNearbyOpenComplaints(
    input.category,
    input.lat,
    input.lng,
    100,
    auth.profile.id
  );
  return { ok: true, data: matches };
}

export async function createDraftPhotoUploadUrlAction(input: {
  draftId: string;
  mimeType: string;
}): Promise<
  ActionResult<{ path: string; signedUrl: string; token: string }>
> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(input.draftId)) {
    return { ok: false, error: "Invalid draft session." };
  }

  const ext = MIME_TO_EXT[input.mimeType];
  if (!ext) {
    return {
      ok: false,
      error: "Unsupported image format. Use JPG, PNG, WebP, or GIF.",
    };
  }

  const path = `${auth.profile.id}/drafts/${input.draftId}/${crypto.randomUUID()}.${ext}`;
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("complaint-photos")
    .createSignedUploadUrl(path);

  if (error || !data) {
    console.error("[Citizen:draftUploadUrl]", error?.message);
    return {
      ok: false,
      error: "Could not initialize photo upload. Please try again.",
    };
  }

  return {
    ok: true,
    data: {
      path,
      signedUrl: data.signedUrl,
      token: data.token,
    },
  };
}

export async function deleteDraftPhotoAction(
  path: string
): Promise<ActionResult<null>> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const expectedPrefix = `${auth.profile.id}/drafts/`;
  if (!path.startsWith(expectedPrefix) || path.includes("..")) {
    return { ok: false, error: "Invalid draft photo path." };
  }

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("complaint-photos")
    .remove([path]);

  if (error) {
    console.error("[Citizen:deleteDraftPhoto]", error.message);
    return { ok: false, error: "Could not remove photo." };
  }

  return { ok: true, data: null };
}

export async function cleanupOrphanedDraftsAction(): Promise<
  ActionResult<{ deletedCount: number }>
> {
  const auth = await verifyActionRole(["admin", "citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  const toDelete: string[] = [];

  const targetUserIds =
    auth.profile.role === "admin"
      ? ((
          await supabase.storage
            .from("complaint-photos")
            .list("", { limit: 200 })
        ).data?.map((entry) => entry.name) ?? [])
      : [auth.profile.id];

  for (const userId of targetUserIds) {
    const { data: draftFolders } = await supabase.storage
      .from("complaint-photos")
      .list(`${userId}/drafts`, { limit: 200 });

    for (const folder of draftFolders ?? []) {
      const { data: files } = await supabase.storage
        .from("complaint-photos")
        .list(`${userId}/drafts/${folder.name}`, { limit: 50 });

      for (const file of files ?? []) {
        const ts = new Date(
          file.created_at ?? file.updated_at ?? 0
        ).getTime();
        if (ts > 0 && ts < cutoffMs) {
          toDelete.push(`${userId}/drafts/${folder.name}/${file.name}`);
        }
      }
    }
  }

  if (toDelete.length > 0) {
    await supabase.storage.from("complaint-photos").remove(toDelete);
  }

  return { ok: true, data: { deletedCount: toDelete.length } };
}

export async function submitComplaintAction(
  formData: FormData
): Promise<ActionResult<{ id: string; code: string; message?: string }>> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const rawPayload = formData.get("payload");
  if (typeof rawPayload !== "string") {
    return { ok: false, error: "Invalid submission payload." };
  }

  let jsonPayload: unknown;
  try {
    jsonPayload = JSON.parse(rawPayload);
  } catch {
    return { ok: false, error: "Malformed submission payload." };
  }

  const parsed = submitComplaintSchema.safeParse(jsonPayload);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Please complete all required fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    talukSlug,
    category,
    assetId,
    title,
    description,
    area,
    locationSource,
    lat,
    lng,
    gpsLat,
    gpsLng,
    accuracyMeters,
    capturedAt,
    landmark,
    draftId,
    draftPhotoPaths = [],
  } = parsed.data;

  let finalLat = lat ?? BENGALURU_CENTER.lat;
  let finalLng = lng ?? BENGALURU_CENTER.lng;
  const finalGpsLat =
    locationSource === "gps" ? lat : (gpsLat ?? null);
  const finalGpsLng =
    locationSource === "gps" ? lng : (gpsLng ?? null);
  let pinDistanceMeters: number | null = null;
  let locationStatus: LocationStatus = "unverified";
  let confidenceReason =
    "Unverified location: GPS unavailable or denied; typed address submitted.";

  if (locationSource === "gps") {
    if (lat === null || lng === null || !capturedAt) {
      return {
        ok: false,
        error: "GPS coordinates and capture timestamp are required.",
      };
    }

    if (!isWithinServiceArea(lat, lng)) {
      return {
        ok: false,
        error: "Coordinates are outside the Bengaluru service area.",
      };
    }

    const capMs = new Date(capturedAt).getTime();
    const nowMs = Date.now();
    if (
      !Number.isFinite(capMs) ||
      nowMs - capMs > MAX_CAPTURE_AGE_MS ||
      capMs > nowMs + FUTURE_CLOCK_SKEW_MS
    ) {
      return {
        ok: false,
        error:
          "Location reading expired or invalid. Refresh your GPS location and try again.",
      };
    }

    if (
      accuracyMeters !== null &&
      accuracyMeters !== undefined &&
      accuracyMeters > MAX_GPS_ACCURACY_METERS
    ) {
      return {
        ok: false,
        error: "Move outdoors or turn on precise location, then try again.",
      };
    }

    finalLat = lat;
    finalLng = lng;
    pinDistanceMeters = 0;
    locationStatus = "verified";
    confidenceReason =
      accuracyMeters !== null && accuracyMeters !== undefined
        ? `Device GPS verified (+/-${Math.round(accuracyMeters)} m).`
        : "Device GPS verified.";
  } else if (locationSource === "map_pin") {
    if (lat === null || lng === null) {
      return {
        ok: false,
        error: "Tap the map to place a pin before continuing.",
      };
    }

    if (!isWithinServiceArea(lat, lng)) {
      return {
        ok: false,
        error: "Map pin is outside the Bengaluru service area.",
      };
    }

    finalLat = lat;
    finalLng = lng;

    if (
      finalGpsLat !== null &&
      finalGpsLng !== null &&
      capturedAt
    ) {
      const capMs = new Date(capturedAt).getTime();
      const nowMs = Date.now();
      if (
        !Number.isFinite(capMs) ||
        nowMs - capMs > MAX_CAPTURE_AGE_MS ||
        capMs > nowMs + FUTURE_CLOCK_SKEW_MS
      ) {
        return {
          ok: false,
          error:
            "GPS anchor expired (older than 5 minutes). Refresh your GPS location and try again.",
        };
      }

      const dist = Math.round(
        haversineMeters(finalGpsLat, finalGpsLng, lat, lng)
      );
      if (dist > MAX_PIN_ADJUST_METERS) {
        return {
          ok: false,
          error: `Map pin cannot be more than ${MAX_PIN_ADJUST_METERS} m from your device GPS fix.`,
        };
      }
      pinDistanceMeters = dist;
      locationStatus = dist > 5 ? "pin_adjusted" : "verified";
      confidenceReason =
        dist > 5
          ? `Pin adjusted ${dist} m from device GPS fix (+/-${Math.round(
              accuracyMeters ?? 0
            )} m).`
          : `Device GPS verified (+/-${Math.round(accuracyMeters ?? 0)} m).`;
    } else {
      locationStatus = "unverified";
      confidenceReason =
        "Unverified location: placed on map without a device GPS fix.";
    }
  }

  const photoEntries = formData
    .getAll("photos")
    .filter((item): item is File => item instanceof File && item.size > 0);

  const totalPhotos = draftPhotoPaths.length + photoEntries.length;
  if (totalPhotos < 1) {
    return {
      ok: false,
      error: "Attach at least 1 photo before submitting.",
    };
  }

  if (totalPhotos > MAX_COMPLAINT_PHOTOS) {
    return {
      ok: false,
      error: `At most ${MAX_COMPLAINT_PHOTOS} photos are allowed.`,
    };
  }

  const expectedDraftPrefix = draftId
    ? `${auth.profile.id}/drafts/${draftId}/`
    : `${auth.profile.id}/drafts/`;

  for (const draftPath of draftPhotoPaths) {
    if (!draftPath.startsWith(expectedDraftPrefix) || draftPath.includes("..")) {
      return {
        ok: false,
        error: "Invalid draft photo reference.",
      };
    }
  }

  for (const file of photoEntries) {
    const err = validatePhotoFile(file);
    if (err) return { ok: false, error: err };
  }

  const supabase = await createClient();

  const { data: talukRow, error: talukError } = await supabase
    .from("taluks")
    .select("id, name, slug, is_active")
    .eq("slug", talukSlug)
    .eq("is_active", true)
    .single();

  if (talukError || !talukRow) {
    return {
      ok: false,
      error: `InfraTrack serves only ${SERVED_TALUKS_LIST_TEXT}.`,
    };
  }

  if (locationSource === "gps" || locationSource === "map_pin") {
    const detectedTaluk = detectTalukForCoordinates(finalLat, finalLng);
    if (!detectedTaluk) {
      return {
        ok: false,
        error: `InfraTrack serves only ${SERVED_TALUKS_LIST_TEXT}.`,
      };
    }
    if (detectedTaluk.slug !== talukSlug) {
      locationStatus = "taluk_mismatch";
      confidenceReason = `Coordinates are inside ${detectedTaluk.name} taluk, while report was filed under ${talukRow.name}.`;
    }
  }

  // Server-side rate limit: max 5 reports per user per 24 hours
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: recentCount } = await supabase
    .from("complaints")
    .select("id", { count: "exact", head: true })
    .eq("citizen_id", auth.profile.id)
    .gte("created_at", since24h);

  if ((recentCount ?? 0) >= MAX_REPORTS_PER_24H) {
    return {
      ok: false,
      error:
        "Rate limit reached: you can submit at most 5 reports per 24 hours.",
    };
  }

  // Block duplicate open report by same user in same category within 50 m
  if (locationSource === "gps" || locationSource === "map_pin") {
    const { data: userOpen } = await supabase
      .from("complaints")
      .select("id, code, lat, lng")
      .eq("citizen_id", auth.profile.id)
      .eq("category", category)
      .in("status", ["pending", "verified", "assigned", "in_progress"]);

    const dup50m = (userOpen ?? []).find(
      (row) =>
        haversineMeters(
          finalLat,
          finalLng,
          Number(row.lat),
          Number(row.lng)
        ) <= DUPLICATE_BLOCK_METERS
    );

    if (dup50m) {
      return {
        ok: false,
        error: `You already have an open report (${dup50m.code}) in this category within 50 m.`,
      };
    }
  }

  // Soft IP region check (flag only, never hard block)
  let ipRegionFlag: string | null = null;
  try {
    const hdrs = await headers();
    const ipCity = hdrs.get("x-vercel-ip-city") ?? "";
    const ipRegion = hdrs.get("x-vercel-ip-country-region") ?? "";
    const ipCountry = hdrs.get("x-vercel-ip-country") ?? "";
    if (
      ipCountry &&
      ipCountry !== "IN" &&
      !ipCity.toLowerCase().includes("bengaluru") &&
      !ipCity.toLowerCase().includes("bangalore")
    ) {
      ipRegionFlag = `IP region mismatch (${[ipCity, ipRegion, ipCountry]
        .filter(Boolean)
        .join(", ")})`;
    }
  } catch {
    ipRegionFlag = null;
  }

  const uploadedPaths: string[] = [];
  const attachedPaths: string[] = [];
  let exifLat: number | null = null;
  let exifLng: number | null = null;
  let exifStatus: ExifStatus = "no_exif";

  const inspectExifBuffer = (buffer: Uint8Array) => {
    const exifGps = extractJpegExifGps(buffer);
    if (!exifGps) return;
    if (exifLat === null && exifLng === null) {
      exifLat = exifGps.lat;
      exifLng = exifGps.lng;
    }
    if (
      (locationSource === "gps" || locationSource === "map_pin") &&
      haversineMeters(finalLat, finalLng, exifGps.lat, exifGps.lng) >
        EXIF_MISMATCH_METERS
    ) {
      locationStatus = "photo_mismatch";
      exifStatus = "mismatch";
      confidenceReason =
        "Photo EXIF GPS is more than 300 m from submitted GPS point.";
    } else if (exifStatus === "no_exif") {
      exifStatus = "matched";
    }
  };

  try {
    // 1. Verify and inspect already-uploaded draft photos
    for (const draftPath of draftPhotoPaths) {
      const { data: blob, error: downloadError } = await supabase.storage
        .from("complaint-photos")
        .download(draftPath);

      if (downloadError || !blob) {
        return {
          ok: false,
          error:
            "One or more uploaded draft photos could not be verified. Please re-upload.",
        };
      }

      const buffer = new Uint8Array(await blob.arrayBuffer());
      inspectExifBuffer(buffer);
      attachedPaths.push(draftPath);
    }

    // 2. Upload any direct File entries (fallback / tests)
    for (const file of photoEntries) {
      const buffer = Buffer.from(await file.arrayBuffer());
      inspectExifBuffer(new Uint8Array(buffer));

      const ext = MIME_TO_EXT[file.type] ?? "jpg";
      const storagePath = `${auth.profile.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("complaint-photos")
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        console.error("[Citizen:submitComplaint:upload]", uploadError.message);
        if (uploadedPaths.length > 0) {
          await supabase.storage.from("complaint-photos").remove(uploadedPaths);
        }
        return {
          ok: false,
          error: "Could not upload photo. Please try again.",
        };
      }
      uploadedPaths.push(storagePath);
      attachedPaths.push(storagePath);
    }

    if (
      (locationSource === "gps" || locationSource === "map_pin") &&
      exifStatus === "no_exif"
    ) {
      confidenceReason = `${confidenceReason} No EXIF GPS in uploaded photos.`;
    }

    const code = generateComplaintCode();

    const { data: inserted, error: insertError } = await supabase
      .from("complaints")
      .insert({
        code,
        citizen_id: auth.profile.id,
        taluk_id: talukRow.id,
        asset_id: assetId ?? null,
        category,
        title,
        description,
        area,
        landmark: landmark ?? null,
        draft_id: draftId ?? null,
        lat: finalLat,
        lng: finalLng,
        gps_latitude: finalGpsLat,
        gps_longitude: finalGpsLng,
        pin_distance_m: pinDistanceMeters,
        accuracy_meters: accuracyMeters ?? null,
        location_source: locationSource,
        captured_at: capturedAt ?? null,
        location_status: locationStatus,
        exif_lat: exifLat,
        exif_lng: exifLng,
        exif_status: exifStatus,
        location_confidence_reason: confidenceReason,
        ip_region_flag: ipRegionFlag,
        status: "pending",
        priority: "medium",
      })
      .select("id, code")
      .single();

    if (insertError || !inserted) {
      console.error("[Citizen:submitComplaint:insert]", insertError?.message);
      if (uploadedPaths.length > 0) {
        await supabase.storage.from("complaint-photos").remove(uploadedPaths);
      }
      return {
        ok: false,
        error: "Failed to create complaint. Please try again.",
      };
    }

    if (attachedPaths.length > 0) {
      await supabase.from("complaint_photos").insert(
        attachedPaths.map((storagePath) => ({
          complaint_id: inserted.id,
          storage_path: storagePath,
          kind: "before",
          uploaded_by: auth.profile.id,
        }))
      );
    }

    await supabase.from("status_history").insert({
      complaint_id: inserted.id,
      from_status: null,
      to_status: "pending",
      changed_by: auth.profile.id,
      note: "Submitted by citizen.",
    });

    const adminLookupClient = createAdminServiceClient() ?? supabase;
    const { data: talukAdmins } = await adminLookupClient
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .eq("taluk_id", talukRow.id)
      .eq("is_super_admin", false)
      .eq("is_active", true);

    const hasActiveAdmin = (talukAdmins?.length ?? 0) > 0;
    const citizenMessage = hasActiveAdmin
      ? `Your issue "${title}" in ${talukRow.name} taluk (${area}) is awaiting assignment.`
      : `Your report is received. It will be reviewed as soon as an admin is assigned to ${talukRow.name}.`;

    await Promise.all([
      createNotificationRecord({
        userId: auth.profile.id,
        title: `${inserted.code} received`,
        body: citizenMessage,
        href: `/citizen/complaints/${inserted.id}`,
      }),
      ...(talukAdmins ?? []).map((adm) =>
        createNotificationRecord({
          userId: String(adm.id),
          title: `New report ${inserted.code} (${talukRow.name})`,
          body: `${title} in ${area}.`,
          href: `/admin/complaints`,
        })
      ),
    ]);

    revalidatePath("/citizen");
    revalidatePath("/citizen/complaints");
    revalidatePath("/issues");

    return {
      ok: true,
      data: {
        id: String(inserted.id),
        code: String(inserted.code),
        message: hasActiveAdmin ? undefined : citizenMessage,
      },
    };
  } catch (err) {
    console.error("[Citizen:submitComplaint:exception]", err);
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("complaint-photos").remove(uploadedPaths);
    }
    return {
      ok: false,
      error: "Unexpected error while submitting complaint.",
    };
  }
}

export async function citizenCloseComplaintAction(
  complaintId: string
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { data: complaint, error } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id")
    .eq("id", complaintId)
    .eq("citizen_id", auth.profile.id)
    .single();

  if (error || !complaint) {
    return { ok: false, error: "Complaint not found." };
  }

  const currentStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(currentStatus, "closed", "citizen")) {
    return {
      ok: false,
      error: `Cannot close a complaint in '${currentStatus}' status.`,
    };
  }

  const { error: updateError } = await supabase
    .from("complaints")
    .update({ status: "closed" })
    .eq("id", complaintId)
    .eq("citizen_id", auth.profile.id);

  if (updateError) {
    console.error("[Citizen:close]", updateError.message);
    return { ok: false, error: "Could not close complaint." };
  }

  await supabase.from("status_history").insert({
    complaint_id: complaintId,
    from_status: currentStatus,
    to_status: "closed",
    changed_by: auth.profile.id,
    note: "Resolution confirmed and closed by citizen.",
  });

  await createNotificationRecord({
    userId: auth.profile.id,
    title: `${complaint.code} closed`,
    body: "You confirmed the repair and closed this complaint.",
    href: `/citizen/complaints/${complaintId}`,
  });

  revalidatePath(`/citizen/complaints/${complaintId}`);
  revalidatePath("/citizen/complaints");
  revalidatePath("/citizen");
  return { ok: true, data: { message: "Complaint closed." } };
}

export async function citizenReopenComplaintAction(input: {
  complaintId: string;
  reason: string;
}): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = reopenComplaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Provide a valid reason.",
    };
  }

  const supabase = await createClient();
  const { data: complaint, error } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, taluk_id, closed_at, updated_at")
    .eq("id", parsed.data.complaintId)
    .eq("citizen_id", auth.profile.id)
    .single();

  if (error || !complaint) {
    return { ok: false, error: "Complaint not found." };
  }

  const currentStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(currentStatus, "pending", "citizen")) {
    return {
      ok: false,
      error: `Only closed complaints can be reopened (current: ${currentStatus}).`,
    };
  }

  const closedTimestamp = new Date(
    String(complaint.closed_at ?? complaint.updated_at)
  ).getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (Number.isFinite(closedTimestamp) && Date.now() - closedTimestamp > sevenDaysMs) {
    return {
      ok: false,
      error: "Reopen window expired. Closed issues can only be reopened within 7 days.",
    };
  }

  const { error: updateError } = await supabase
    .from("complaints")
    .update({ status: "pending" })
    .eq("id", parsed.data.complaintId)
    .eq("citizen_id", auth.profile.id);

  if (updateError) {
    console.error("[Citizen:reopen]", updateError.message);
    return { ok: false, error: "Could not reopen complaint." };
  }

  await supabase.from("status_history").insert({
    complaint_id: parsed.data.complaintId,
    from_status: currentStatus,
    to_status: "pending",
    changed_by: auth.profile.id,
    note: `Reopened by citizen: ${parsed.data.reason}`,
  });

  const adminLookupClient = createAdminServiceClient() ?? supabase;
  const { data: admins } = await adminLookupClient
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .or(
      complaint.taluk_id
        ? `taluk_id.eq.${complaint.taluk_id},is_super_admin.eq.true`
        : "is_super_admin.eq.true"
    );

  await Promise.all([
    createNotificationRecord({
      userId: auth.profile.id,
      title: `${complaint.code} reopened`,
      body: "Your complaint has been returned to the admin queue.",
      href: `/citizen/complaints/${parsed.data.complaintId}`,
    }),
    ...(admins ?? []).map((adminRow) =>
      createNotificationRecord({
        userId: String(adminRow.id),
        title: `${complaint.code} reopened by citizen`,
        body: parsed.data.reason,
        href: `/admin/complaints`,
      })
    ),
  ]);

  revalidatePath(`/citizen/complaints/${parsed.data.complaintId}`);
  revalidatePath("/citizen/complaints");
  revalidatePath("/citizen");
  return { ok: true, data: { message: "Complaint reopened for review." } };
}

export async function rateComplaintAction(input: {
  complaintId: string;
  score: number;
  comment?: string;
}): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["citizen"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = rateComplaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid rating.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, taluk_id, assigned_worker_id")
    .eq("id", parsed.data.complaintId)
    .eq("citizen_id", auth.profile.id)
    .single();

  if (!complaint) {
    return { ok: false, error: "Complaint not found." };
  }

  if (complaint.status !== "closed") {
    return {
      ok: false,
      error: "You can only rate a complaint after it is closed.",
    };
  }

  const { count: closedCount } = await supabase
    .from("status_history")
    .select("id", { count: "exact", head: true })
    .eq("complaint_id", parsed.data.complaintId)
    .eq("to_status", "closed");

  const closureSeq = Math.max(1, closedCount ?? 1);

  const { data: existingForClosure } = await supabase
    .from("ratings")
    .select("id")
    .eq("complaint_id", parsed.data.complaintId)
    .eq("closure_seq", closureSeq)
    .maybeSingle();

  if (existingForClosure) {
    return {
      ok: false,
      error: "You have already rated this closure.",
    };
  }

  const { error } = await supabase.from("ratings").insert({
    complaint_id: parsed.data.complaintId,
    citizen_id: auth.profile.id,
    score: parsed.data.score,
    comment: parsed.data.comment,
    closure_seq: closureSeq,
  });

  if (error) {
    console.error("[Citizen:rate]", error.message);
    return { ok: false, error: "Could not save rating." };
  }

  await supabase.from("status_history").insert({
    complaint_id: parsed.data.complaintId,
    from_status: "closed",
    to_status: "closed",
    changed_by: auth.profile.id,
    note: parsed.data.comment
      ? `Citizen rated repair ${parsed.data.score} of 5: "${parsed.data.comment}"`
      : `Citizen rated repair ${parsed.data.score} of 5.`,
  });

  const adminLookupClient = createAdminServiceClient() ?? supabase;
  const { data: admins } = await adminLookupClient
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .or(
      complaint.taluk_id
        ? `taluk_id.eq.${complaint.taluk_id},is_super_admin.eq.true`
        : "is_super_admin.eq.true"
    );

  const notifications = (admins ?? []).map((adminRow) =>
    createNotificationRecord({
      userId: String(adminRow.id),
      title: `${complaint.code} was rated ${parsed.data.score} of 5`,
      body: parsed.data.comment ?? "Citizen submitted feedback on closed issue.",
      href: `/admin/complaints`,
    })
  );

  if (complaint.assigned_worker_id) {
    notifications.push(
      createNotificationRecord({
        userId: String(complaint.assigned_worker_id),
        title: `${complaint.code} rated ${parsed.data.score} of 5`,
        body: parsed.data.comment ?? "Citizen rated your completed repair.",
        href: `/worker/tasks/${parsed.data.complaintId}`,
      })
    );
  }

  await Promise.all(notifications);

  revalidatePath(`/citizen/complaints/${parsed.data.complaintId}`);
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/analytics");
  revalidatePath(`/worker/tasks/${parsed.data.complaintId}`);
  return { ok: true, data: { message: "Rating submitted. Thank you." } };
}

export async function markNotificationReadAction(
  notificationId: string
): Promise<ActionResult> {
  const auth = await verifyActionRole(["citizen", "admin", "worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await markNotificationAsRead(notificationId, auth.profile.id);
  if (!res.ok) return { ok: false, error: res.error };

  revalidatePath("/citizen/notifications");
  return { ok: true, data: undefined };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const auth = await verifyActionRole(["citizen", "admin", "worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await markAllNotificationsAsRead(auth.profile.id);
  if (!res.ok) return { ok: false, error: res.error };

  revalidatePath("/citizen/notifications");
  return { ok: true, data: undefined };
}
