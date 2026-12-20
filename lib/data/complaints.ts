import { getSupabaseEnv } from "@/lib/env";
import { createAdminServiceClient } from "@/lib/supabase/admin-client";
import { createClient } from "@/lib/supabase/server";
import type {
  AssetCategory,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintSummary,
  ComplaintStatus,
  MapIssuePin,
  PhotoItem,
  StatusHistoryEntry,
  UserRole,
} from "@/types/domain";

export interface PublicLandingMetrics {
  openCount: number;
  resolvedThisMonth: number;
  avgFixHours: number;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function mapSummaryRow(row: Record<string, unknown>): ComplaintSummary {
  const asset = row.assets as { name?: string } | null;
  const taluk = row.taluks as { name?: string } | null;
  return {
    id: String(row.id),
    code: String(row.code ?? ""),
    title: String(row.title ?? ""),
    category: (row.category as AssetCategory) ?? "road",
    status: (row.status as ComplaintStatus) ?? "pending",
    priority: (row.priority as ComplaintPriority) ?? "medium",
    area: String(row.area ?? ""),
    talukId: typeof row.taluk_id === "string" ? row.taluk_id : null,
    talukName: taluk?.name ?? null,
    lat: Number(row.lat ?? 12.9716),
    lng: Number(row.lng ?? 77.5946),
    slaDueAt: typeof row.sla_due_at === "string" ? row.sla_due_at : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    assetName: asset?.name ?? null,
  };
}

export async function listPublicMapPins(): Promise<MapIssuePin[]> {
  if (!getSupabaseEnv().isConfigured) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("complaints")
    .select("id, code, title, category, status, priority, area, taluk_id, taluks!complaints_taluk_id_fkey ( name ), lat, lng")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error || !data) {
    return [];
  }

  return data.map((r) => {
    const taluk = r.taluks as { name?: string } | null;
    return {
      id: String(r.id),
      code: String(r.code),
      title: String(r.title),
      category: r.category as AssetCategory,
      status: r.status as ComplaintStatus,
      priority: r.priority as ComplaintPriority,
      area: String(r.area),
      talukId: typeof r.taluk_id === "string" ? r.taluk_id : null,
      talukName: taluk?.name ?? null,
      lat: Number(r.lat),
      lng: Number(r.lng),
    };
  });
}

export async function getPublicLandingMetrics(): Promise<PublicLandingMetrics> {
  if (!getSupabaseEnv().isConfigured) {
    return { openCount: 0, resolvedThisMonth: 0, avgFixHours: 0 };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("complaints")
    .select("status, created_at, updated_at");

  if (!data || data.length === 0) {
    return { openCount: 0, resolvedThisMonth: 0, avgFixHours: 0 };
  }

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let openCount = 0;
  let resolvedThisMonth = 0;
  let totalFixHours = 0;
  let fixedCount = 0;

  for (const row of data) {
    const status = row.status as ComplaintStatus;
    if (
      status === "pending" ||
      status === "verified" ||
      status === "assigned" ||
      status === "in_progress"
    ) {
      openCount += 1;
    }
    if (status === "completed" || status === "closed") {
      const updatedMs = new Date(String(row.updated_at)).getTime();
      const createdMs = new Date(String(row.created_at)).getTime();
      if (updatedMs >= monthStart) resolvedThisMonth += 1;
      if (updatedMs > createdMs) {
        totalFixHours += (updatedMs - createdMs) / (1000 * 60 * 60);
        fixedCount += 1;
      }
    }
  }

  return {
    openCount,
    resolvedThisMonth,
    avgFixHours: fixedCount > 0 ? Math.round(totalFixHours / fixedCount) : 24,
  };
}

export async function trackComplaintByCode(
  rawCode: string
): Promise<ComplaintDetail | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;

  if (!getSupabaseEnv().isConfigured) {
    return null;
  }

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("complaints")
    .select(
      `
      id, code, title, description, category, status, priority, area, taluk_id, lat, lng,
      sla_due_at, created_at, updated_at, citizen_id, assigned_worker_id,
      rejection_reason,
      taluks!complaints_taluk_id_fkey ( name ),
      assets ( name )
    `
    )
    .eq("code", code)
    .single();

  if (error || !row) return null;

  const { data: historyRows } = await supabase
    .from("status_history")
    .select(
      "id, from_status, to_status, event_type, note, created_at, profiles ( full_name, role )"
    )
    .eq("complaint_id", row.id)
    .order("created_at", { ascending: true });

  const history: StatusHistoryEntry[] = (historyRows ?? []).map((h) => {
    const actor = h.profiles as { full_name?: string; role?: UserRole } | null;
    return {
      id: String(h.id),
      fromStatus: (h.from_status as ComplaintStatus | null) ?? null,
      toStatus: h.to_status as ComplaintStatus,
      eventType: h.event_type === "transferred" ? "transferred" : "status",
      changedByName: actor?.full_name ?? "System",
      changedByRole: actor?.role ?? "admin",
      note: typeof h.note === "string" ? h.note : null,
      createdAt: String(h.created_at),
    };
  });

  const closedEvents = history.filter((h) => h.toStatus === "closed");
  const lastClosedAt =
    closedEvents.length > 0
      ? closedEvents[closedEvents.length - 1].createdAt
      : null;

  const summary = mapSummaryRow(row as Record<string, unknown>);
  return {
    ...summary,
    description: String(row.description ?? ""),
    citizenId: String(row.citizen_id ?? ""),
    citizenName: "Verified Citizen",
    assignedWorkerId:
      typeof row.assigned_worker_id === "string" ? row.assigned_worker_id : null,
    assignedWorkerName: null,
    rejectionReason:
      typeof row.rejection_reason === "string" ? row.rejection_reason : null,
    closedAt: lastClosedAt,
    internalNote: null,
    workNotes: null,
    accuracyMeters: null,
    locationSource: "gps",
    capturedAt: null,
    locationStatus: "unverified",
    exifLat: null,
    exifLng: null,
    locationConfidenceReason: null,
    ipRegionFlag: null,
    photos: [],
    history,
    rating: null,
  };
}

export async function listCitizenComplaints(
  citizenId: string
): Promise<ComplaintSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("complaints")
    .select(
      `
      id, code, title, category, status, priority, area, taluk_id, lat, lng,
      sla_due_at, created_at, updated_at,
      taluks!complaints_taluk_id_fkey ( name ),
      assets ( name ),
      ratings ( id )
    `
    )
    .eq("citizen_id", citizenId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data.map((row) => {
    const summary = mapSummaryRow(row as Record<string, unknown>);
    const ratingsList = Array.isArray(row.ratings)
      ? row.ratings
      : row.ratings
        ? [row.ratings]
        : [];
    return {
      ...summary,
      hasRating: ratingsList.length > 0,
    };
  });
}

export async function getCitizenComplaintDetail(
  complaintId: string,
  citizenId: string
): Promise<ComplaintDetail | null> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("complaints")
    .select(
      `
      id, code, title, description, category, status, priority, area, taluk_id, lat, lng,
      sla_due_at, created_at, updated_at, citizen_id, assigned_worker_id,
      rejection_reason, work_notes,
      taluks!complaints_taluk_id_fkey ( name ),
      assets ( name ),
      worker:profiles!complaints_assigned_worker_id_fkey ( full_name )
    `
    )
    .eq("id", complaintId)
    .eq("citizen_id", citizenId)
    .single();

  if (error || !row) return null;

  const [photosRes, historyRes, ratingRes] = await Promise.all([
    supabase
      .from("complaint_photos")
      .select("id, storage_path, kind, created_at")
      .eq("complaint_id", complaintId)
      .order("created_at", { ascending: true }),
    supabase
      .from("status_history")
      .select(
        "id, from_status, to_status, event_type, note, created_at, profiles ( full_name, role )"
      )
      .eq("complaint_id", complaintId)
      .order("created_at", { ascending: true }),
    supabase
      .from("ratings")
      .select("score, comment, created_at, closure_seq")
      .eq("complaint_id", complaintId)
      .order("created_at", { ascending: false }),
  ]);

  const rawPhotos = photosRes.data ?? [];
  const paths = rawPhotos.map((p) => String(p.storage_path));
  const signedMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("complaint-photos")
      .createSignedUrls(paths, 3600);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedMap.set(item.path, item.signedUrl);
      }
    }
  }

  const photos: PhotoItem[] = [];
  for (const p of rawPhotos) {
    const signedUrl = signedMap.get(String(p.storage_path));
    if (!signedUrl) continue;
    photos.push({
      id: String(p.id),
      url: signedUrl,
      alt: `${String(row.title)} (${String(p.kind ?? "report")} photo)`,
      kind: (p.kind as PhotoItem["kind"]) ?? "report",
      uploadedAt: String(p.created_at),
    });
  }

  const history: StatusHistoryEntry[] = (historyRes.data ?? []).map((h) => {
    const actor = h.profiles as { full_name?: string; role?: UserRole } | null;
    return {
      id: String(h.id),
      fromStatus: (h.from_status as ComplaintStatus | null) ?? null,
      toStatus: h.to_status as ComplaintStatus,
      eventType: h.event_type === "transferred" ? "transferred" : "status",
      changedByName: actor?.full_name ?? "System",
      changedByRole: actor?.role ?? "admin",
      note: typeof h.note === "string" ? h.note : null,
      createdAt: String(h.created_at),
    };
  });

  const closedEvents = history.filter((h) => h.toStatus === "closed");
  const lastClosedAt =
    closedEvents.length > 0
      ? closedEvents[closedEvents.length - 1].createdAt
      : null;
  const rawRatings = Array.isArray(ratingRes.data) ? ratingRes.data : [];
  const ratingsHistory = rawRatings.map((r) => ({
    score: Number(r.score),
    comment: typeof r.comment === "string" ? r.comment : null,
    createdAt: String(r.created_at),
    closureSeq: typeof r.closure_seq === "number" ? r.closure_seq : 1,
  }));
  const currentClosureSeq = Math.max(1, closedEvents.length);
  const currentClosureRating =
    ratingsHistory.find((r) => r.closureSeq === currentClosureSeq) ??
    (lastClosedAt &&
    ratingsHistory[0] &&
    new Date(ratingsHistory[0].createdAt).getTime() >=
      new Date(lastClosedAt).getTime()
      ? ratingsHistory[0]
      : null);

  const summary = mapSummaryRow(row as Record<string, unknown>);
  const worker = row.worker as { full_name?: string } | null;
  return {
    ...summary,
    description: String(row.description ?? ""),
    citizenId: String(row.citizen_id),
    citizenName: "You",
    assignedWorkerId:
      typeof row.assigned_worker_id === "string" ? row.assigned_worker_id : null,
    assignedWorkerName: worker?.full_name ?? null,
    rejectionReason:
      typeof row.rejection_reason === "string" ? row.rejection_reason : null,
    internalNote: null,
    workNotes: typeof row.work_notes === "string" ? row.work_notes : null,
    closedAt: lastClosedAt,
    accuracyMeters: null,
    locationSource: "gps",
    capturedAt: null,
    locationStatus: "unverified",
    exifLat: null,
    exifLng: null,
    locationConfidenceReason: null,
    ipRegionFlag: null,
    photos,
    history,
    rating: currentClosureRating,
    ratingsHistory,
  };
}

export async function findNearbyOpenComplaints(
  category: AssetCategory,
  lat: number,
  lng: number,
  radiusMeters = 250,
  currentUserId?: string
): Promise<
  Array<{
    id: string;
    code: string;
    title: string;
    distanceMeters: number;
    isOwn: boolean;
  }>
> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = createAdminServiceClient() ?? (await createClient());
  const { data } = await supabase
    .from("complaints")
    .select("id, code, title, lat, lng, citizen_id")
    .eq("category", category)
    .in("status", ["pending", "verified", "assigned", "in_progress"]);

  if (!data) return [];

  return data
    .map((row) => ({
      id: String(row.id),
      code: String(row.code),
      title: String(row.title),
      isOwn: currentUserId ? String(row.citizen_id) === currentUserId : false,
      distanceMeters: Math.round(
        haversineMeters(lat, lng, Number(row.lat), Number(row.lng))
      ),
    }))
    .filter((item) => item.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 5);
}
