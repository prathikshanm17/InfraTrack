import { cookies } from "next/headers";
import type { UserProfile } from "@/lib/data/profiles";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminUserRecord,
  AssetCategory,
  AuditLogEntry,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  MaintenanceRecord,
  PhotoItem,
  StatusHistoryEntry,
  TalukAdminRecord,
  UserRole,
  WorkerOption,
} from "@/types/domain";

export const SUPER_ADMIN_TALUK_COOKIE = "infratrack_admin_taluk";

export async function getEffectiveAdminTalukId(
  profile: UserProfile
): Promise<string | null> {
  if (!profile.isSuperAdmin) {
    return profile.talukId;
  }
  const cookieStore = await cookies();
  const val = cookieStore.get(SUPER_ADMIN_TALUK_COOKIE)?.value;
  return val && val !== "all" ? val : null;
}

export async function listAdminComplaints(
  talukId?: string | null
): Promise<ComplaintDetail[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  let query = supabase
    .from("complaints")
    .select(
      `
      id, code, title, description, category, status, priority, area, taluk_id,
      transferred_from_taluk_id, transfer_count, lat, lng,
      accuracy_meters, location_source, captured_at, location_status,
      exif_lat, exif_lng, location_confidence_reason, ip_region_flag,
      sla_due_at, created_at, updated_at, citizen_id, assigned_worker_id,
      rejection_reason, internal_note, work_notes,
      taluks!complaints_taluk_id_fkey ( name ),
      transferred_from_taluk:taluks!complaints_transferred_from_taluk_id_fkey ( name ),
      assets ( name ),
      citizen:profiles!complaints_citizen_id_fkey ( full_name ),
      worker:profiles!complaints_assigned_worker_id_fkey ( full_name ),
      complaint_photos ( id, storage_path, kind, created_at ),
      status_history ( id, from_status, to_status, event_type, note, created_at, profiles ( full_name, role ) ),
      ratings ( score, comment, created_at )
    `
    )
    .order("created_at", { ascending: false });

  if (talukId) {
    query = query.eq("taluk_id", talukId);
  }

  const { data: rows, error } = await query;

  if (error || !rows) return [];

  // Collect all storage paths to batch-sign in one call
  const allPaths: string[] = [];
  for (const row of rows) {
    const rawPhotos = Array.isArray(row.complaint_photos)
      ? row.complaint_photos
      : [];
    for (const p of rawPhotos) {
      if (typeof p.storage_path === "string") {
        allPaths.push(p.storage_path);
      }
    }
  }

  const signedMap = new Map<string, string>();
  if (allPaths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("complaint-photos")
      .createSignedUrls(Array.from(new Set(allPaths)), 3600);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedMap.set(item.path, item.signedUrl);
      }
    }
  }

  return rows.map((row) => {
    const asset = row.assets as { name?: string } | null;
    const taluk = row.taluks as { name?: string } | null;
    const transferredFromTaluk = row.transferred_from_taluk as {
      name?: string;
    } | null;
    const citizen = row.citizen as { full_name?: string } | null;
    const worker = row.worker as { full_name?: string } | null;

    const rawPhotos = Array.isArray(row.complaint_photos)
      ? row.complaint_photos
      : [];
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

    const rawHistory = Array.isArray(row.status_history)
      ? row.status_history
      : [];
    const history: StatusHistoryEntry[] = rawHistory
      .map((h) => {
        const actor = h.profiles as { full_name?: string; role?: UserRole } | null;
        return {
          id: String(h.id),
          fromStatus: (h.from_status as ComplaintStatus | null) ?? null,
          toStatus: h.to_status as ComplaintStatus,
          eventType: (h.event_type === "transferred"
            ? "transferred"
            : "status") as StatusHistoryEntry["eventType"],
          changedByName: actor?.full_name ?? "System",
          changedByRole: actor?.role ?? "admin",
          note: typeof h.note === "string" ? h.note : null,
          createdAt: String(h.created_at),
        };
      })
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

    const rawRatingsList = (
      Array.isArray(row.ratings)
        ? row.ratings
        : row.ratings
          ? [row.ratings]
          : []
    ) as Array<{ score?: number; comment?: string; created_at?: string }>;
    const ratingsHistory = rawRatingsList
      .map((r) => ({
        score: Number(r.score),
        comment: typeof r.comment === "string" ? r.comment : null,
        createdAt: String(r.created_at),
      }))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    const closedEvents = history.filter((h) => h.toStatus === "closed");
    const lastClosedAt =
      closedEvents.length > 0
        ? closedEvents[closedEvents.length - 1].createdAt
        : null;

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
      transferredFromTalukId:
        typeof row.transferred_from_taluk_id === "string"
          ? row.transferred_from_taluk_id
          : null,
      transferredFromTalukName: transferredFromTaluk?.name ?? null,
      transferCount:
        typeof row.transfer_count === "number" ? row.transfer_count : 0,
      lat: Number(row.lat),
      lng: Number(row.lng),
      slaDueAt: typeof row.sla_due_at === "string" ? row.sla_due_at : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      assetName: asset?.name ?? null,
      citizenId: String(row.citizen_id),
      citizenName: citizen?.full_name ?? "Citizen",
      assignedWorkerId:
        typeof row.assigned_worker_id === "string"
          ? row.assigned_worker_id
          : null,
      assignedWorkerName: worker?.full_name ?? null,
      rejectionReason:
        typeof row.rejection_reason === "string" ? row.rejection_reason : null,
      internalNote:
        typeof row.internal_note === "string" ? row.internal_note : null,
      workNotes: typeof row.work_notes === "string" ? row.work_notes : null,
      closedAt: lastClosedAt,
      accuracyMeters:
        typeof row.accuracy_meters === "number" ? row.accuracy_meters : null,
      locationSource:
        row.location_source === "manual" ? "manual" : "gps",
      capturedAt:
        typeof row.captured_at === "string" ? row.captured_at : null,
      locationStatus:
        (row.location_status as ComplaintDetail["locationStatus"]) ??
        "unverified",
      exifLat: typeof row.exif_lat === "number" ? row.exif_lat : null,
      exifLng: typeof row.exif_lng === "number" ? row.exif_lng : null,
      locationConfidenceReason:
        typeof row.location_confidence_reason === "string"
          ? row.location_confidence_reason
          : null,
      ipRegionFlag:
        typeof row.ip_region_flag === "string" ? row.ip_region_flag : null,
      photos,
      history,
      rating: ratingsHistory[0] ?? null,
      ratingsHistory,
    };
  });
}

export async function listWorkers(
  talukId?: string | null
): Promise<WorkerOption[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  let workersQuery = supabase
    .from("profiles")
    .select("id, full_name, phone, taluk_id, taluks!profiles_taluk_id_fkey ( name ), assigned_area, is_active, must_change_password")
    .eq("role", "worker")
    .order("full_name", { ascending: true });

  if (talukId) {
    workersQuery = workersQuery.eq("taluk_id", talukId);
  }

  let activeQuery = supabase
    .from("complaints")
    .select("assigned_worker_id")
    .in("status", ["assigned", "in_progress"]);

  if (talukId) {
    activeQuery = activeQuery.eq("taluk_id", talukId);
  }

  const [workersRes, activeComplaintsRes] = await Promise.all([
    workersQuery,
    activeQuery,
  ]);

  if (workersRes.error) {
    console.error("[Admin:listWorkers]", workersRes.error.message);
  }

  const counts = new Map<string, number>();
  for (const row of activeComplaintsRes.data ?? []) {
    if (typeof row.assigned_worker_id === "string") {
      counts.set(
        row.assigned_worker_id,
        (counts.get(row.assigned_worker_id) ?? 0) + 1
      );
    }
  }

  return (workersRes.data ?? []).map((w) => {
    const talukRel = w.taluks as { name?: string } | null;
    return {
      id: String(w.id),
      fullName: String(w.full_name),
      phone: typeof w.phone === "string" ? w.phone : null,
      activeTasks: counts.get(String(w.id)) ?? 0,
      talukId: typeof w.taluk_id === "string" ? w.taluk_id : null,
      talukName: talukRel?.name ?? null,
      assignedArea: typeof w.assigned_area === "string" ? w.assigned_area : null,
      isActive: w.is_active !== false,
      mustChangePassword: Boolean(w.must_change_password),
    };
  });
}

export async function listTalukAdmins(): Promise<TalukAdminRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, phone, taluk_id, taluks!profiles_taluk_id_fkey ( name ), is_active, must_change_password, created_at")
    .eq("role", "admin")
    .eq("is_super_admin", false)
    .order("created_at", { ascending: false });

  return (data ?? []).map((u) => {
    const talukRel = u.taluks as { name?: string } | null;
    return {
      id: String(u.id),
      fullName: String(u.full_name),
      phone: typeof u.phone === "string" ? u.phone : null,
      talukId: typeof u.taluk_id === "string" ? u.taluk_id : null,
      talukName: talukRel?.name ?? null,
      isActive: u.is_active !== false,
      mustChangePassword: Boolean(u.must_change_password),
      createdAt: String(u.created_at),
    };
  });
}

export async function listAllUsers(
  talukId?: string | null
): Promise<AdminUserRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("id, full_name, phone, role, taluk_id, created_at")
    .order("created_at", { ascending: false });

  if (talukId) {
    query = query.or(`taluk_id.eq.${talukId},role.eq.citizen`);
  }

  const { data } = await query;

  return (data ?? []).map((u) => ({
    id: String(u.id),
    fullName: String(u.full_name),
    phone: typeof u.phone === "string" ? u.phone : null,
    role: (u.role as UserRole) ?? "citizen",
    createdAt: String(u.created_at),
  }));
}

export async function listMaintenanceRecords(
  talukId?: string | null
): Promise<MaintenanceRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("maintenance_records")
    .select(
      `
      id, asset_id, summary, completed_at,
      assets ( code, name, taluk_id ),
      complaints ( code, taluk_id ),
      profiles ( full_name )
    `
    )
    .order("completed_at", { ascending: false });

  return (data ?? [])
    .filter((r) => {
      if (!talukId) return true;
      const asset = r.assets as { taluk_id?: string | null } | null;
      const complaint = r.complaints as { taluk_id?: string | null } | null;
      return asset?.taluk_id === talukId || complaint?.taluk_id === talukId;
    })
    .map((r) => {
      const asset = r.assets as { code?: string; name?: string } | null;
      const complaint = r.complaints as { code?: string } | null;
      const worker = r.profiles as { full_name?: string } | null;
      return {
        id: String(r.id),
        assetId: String(r.asset_id),
        assetCode: asset?.code ?? "AST",
        assetName: asset?.name ?? "Asset",
        complaintCode: complaint?.code ?? null,
        workerName: worker?.full_name ?? null,
        summary: String(r.summary),
        completedAt: String(r.completed_at),
      };
    });
}

export async function listAuditLog(
  talukId?: string | null,
  limit = 100
): Promise<AuditLogEntry[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_log")
    .select(
      "id, action, entity_type, entity_id, details, created_at, profiles ( full_name, taluk_id )"
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? [])
    .filter((row) => {
      if (!talukId) return true;
      const actor = row.profiles as { taluk_id?: string | null } | null;
      return actor?.taluk_id === talukId;
    })
    .map((row) => {
      const actor = row.profiles as { full_name?: string } | null;
    return {
      id: String(row.id),
      actorName: actor?.full_name ?? "Admin",
      action: String(row.action),
      entityType: String(row.entity_type),
      entityId: String(row.entity_id),
      details:
        row.details && typeof row.details === "object"
          ? JSON.stringify(row.details)
          : typeof row.details === "string"
          ? row.details
          : null,
      createdAt: String(row.created_at),
    };
  });
}

export async function recordAuditLog(input: {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const supabase = await createClient();
  await supabase.from("audit_log").insert({
    actor_id: input.actorId,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId,
    details: input.details ?? null,
  });
}
