import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  AssetCategory,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintSummary,
  PhotoItem,
  StatusHistoryEntry,
  UserRole,
} from "@/types/domain";

export async function listWorkerTasks(
  workerId: string
): Promise<ComplaintSummary[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("complaints")
    .select(
      `
      id, code, title, category, status, priority, area, taluk_id, lat, lng,
      sla_due_at, created_at, updated_at,
      taluks!complaints_taluk_id_fkey ( name ),
      assets ( name )
    `
    )
    .eq("assigned_worker_id", workerId)
    .order("sla_due_at", { ascending: true, nullsFirst: false });

  if (error || !data) return [];

  return data.map((row) => {
    const asset = row.assets as { name?: string } | null;
    const taluk = row.taluks as { name?: string } | null;

    return {
      id: String(row.id),
      code: String(row.code),
      title: String(row.title),
      category: row.category as AssetCategory,
      status: row.status as ComplaintStatus,
      priority: row.priority as ComplaintPriority,
      area: String(row.area),
      talukId: typeof row.taluk_id === "string" ? row.taluk_id : null,
      talukName: taluk?.name ?? null,
      lat: Number(row.lat),
      lng: Number(row.lng),
      slaDueAt: typeof row.sla_due_at === "string" ? row.sla_due_at : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      assetName: asset?.name ?? null,
    };
  });
}

export async function getWorkerTaskDetail(
  complaintId: string,
  workerId: string
): Promise<(ComplaintDetail & { assetId: string | null }) | null> {
  if (!getSupabaseEnv().isConfigured) return null;

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("complaints")
    .select(
      `
      id, code, title, description, category, status, priority, area, taluk_id, lat, lng,
      sla_due_at, created_at, updated_at, citizen_id, assigned_worker_id, asset_id,
      work_notes,
      taluks!complaints_taluk_id_fkey ( name ),
      assets ( name ),
      citizen:profiles!complaints_citizen_id_fkey ( full_name )
    `
    )
    .eq("id", complaintId)
    .eq("assigned_worker_id", workerId)
    .single();

  if (error || !row) return null;

  const [photosRes, historyRes, ratingsRes] = await Promise.all([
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
      .from("worker_task_ratings")
      .select("score, comment, created_at")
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
    const url = signedMap.get(String(p.storage_path));
    if (!url) continue;
    photos.push({
      id: String(p.id),
      url,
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
      changedByRole: actor?.role ?? "worker",
      note: typeof h.note === "string" ? h.note : null,
      createdAt: String(h.created_at),
    };
  });

  const asset = row.assets as { name?: string } | null;
  const taluk = row.taluks as { name?: string } | null;
  const citizen = row.citizen as { full_name?: string } | null;

  const rawRatings = Array.isArray(ratingsRes.data) ? ratingsRes.data : [];
  const ratingsHistory = rawRatings.map((r) => ({
    score: Number(r.score),
    comment: typeof r.comment === "string" ? r.comment : null,
    createdAt: String(r.created_at),
  }));

  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title),
    description: String(row.description ?? ""),
    category: row.category as AssetCategory,
    status: row.status as ComplaintStatus,
    priority: row.priority as ComplaintPriority,
    area: String(row.area),
    talukId: typeof row.taluk_id === "string" ? row.taluk_id : null,
    talukName: taluk?.name ?? null,
    lat: Number(row.lat),
    lng: Number(row.lng),
    slaDueAt: typeof row.sla_due_at === "string" ? row.sla_due_at : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    assetId: typeof row.asset_id === "string" ? row.asset_id : null,
    assetName: asset?.name ?? null,
    citizenId: String(row.citizen_id),
    citizenName: citizen?.full_name ?? "Citizen",
    assignedWorkerId: workerId,
    assignedWorkerName: "You",
    rejectionReason: null,
    internalNote: null,
    workNotes: typeof row.work_notes === "string" ? row.work_notes : null,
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
    rating: ratingsHistory[0] ?? null,
    ratingsHistory,
  };
}
