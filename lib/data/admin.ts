import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminTalukAccount,
  AdminUserRecord,
  AssetCategory,
  AuditLogEntry,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  MaintenanceRecord,
  PhotoItem,
  StatusHistoryEntry,
  UserRole,
  WorkerOption,
} from "@/types/domain";

export interface AdminQueryScope {
  role: "admin" | "super_admin";
  userId: string;
  talukIds: string[];
  filterTalukId?: string | null;
}

export async function listAdminComplaints(
  scope?: AdminQueryScope
): Promise<ComplaintDetail[]> {
  if (!getSupabaseEnv().isConfigured) return [];
  if (scope?.role === "admin" && scope.talukIds.length === 0) return [];

  const supabase = await createClient();
  let query = supabase
    .from("complaints")
    .select(
      `
      id, code, title, description, category, status, priority, area, taluk_id, lat, lng,
      accuracy_meters, location_source, captured_at, location_status,
      exif_lat, exif_lng, location_confidence_reason, ip_region_flag,
      sla_due_at, created_at, updated_at, citizen_id, assigned_worker_id,
      rejection_reason, internal_note, work_notes,
      assets ( name ),
      taluks ( name ),
      citizen:profiles!complaints_citizen_id_fkey ( full_name ),
      worker:profiles!complaints_assigned_worker_id_fkey ( full_name ),
      complaint_photos ( id, storage_path, kind, created_at ),
      status_history ( id, from_status, to_status, note, created_at, profiles ( full_name, role ) ),
      ratings ( score, comment, created_at )
    `
    )
    .order("created_at", { ascending: false });

  if (scope?.role === "admin") {
    query = query.in("taluk_id", scope.talukIds);
  } else if (scope?.role === "super_admin" && scope.filterTalukId === "unset") {
    query = query.is("taluk_id", null);
  } else if (
    scope?.role === "super_admin" &&
    scope.filterTalukId &&
    scope.filterTalukId !== "all"
  ) {
    query = query.eq("taluk_id", scope.filterTalukId);
  }

  const { data: rows, error } = await query;

  if (error) {
    console.error("[Admin:listComplaints]", error.message);
    return [];
  }
  if (!rows) return [];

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
      talukName: (row.taluks as { name?: string } | null)?.name ?? null,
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
  scope?: AdminQueryScope
): Promise<WorkerOption[]> {
  if (!getSupabaseEnv().isConfigured) return [];
  if (scope?.role === "admin" && scope.talukIds.length === 0) return [];

  const supabase = await createClient();
  let workersQuery = supabase
    .from("profiles")
    .select(
      "id, full_name, phone, taluk_id, is_active, assigned_area, assigned_categories, taluks ( name )"
    )
    .eq("role", "worker")
    .order("full_name", { ascending: true });

  if (scope?.role === "admin") {
    workersQuery = workersQuery.in("taluk_id", scope.talukIds);
  } else if (
    scope?.role === "super_admin" &&
    scope.filterTalukId &&
    scope.filterTalukId !== "all" &&
    scope.filterTalukId !== "unset"
  ) {
    workersQuery = workersQuery.eq("taluk_id", scope.filterTalukId);
  }

  const [workersRes, activeComplaintsRes] = await Promise.all([
    workersQuery,
    supabase
      .from("complaints")
      .select("assigned_worker_id")
      .in("status", ["assigned", "in_progress"]),
  ]);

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
    const taluk = w.taluks as { name?: string } | null;
    return {
      id: String(w.id),
      fullName: String(w.full_name),
      phone: typeof w.phone === "string" ? w.phone : null,
      activeTasks: counts.get(String(w.id)) ?? 0,
      talukId: typeof w.taluk_id === "string" ? w.taluk_id : null,
      talukName: taluk?.name ?? null,
      isActive: w.is_active !== false,
      assignedArea:
        typeof w.assigned_area === "string" ? w.assigned_area : null,
      assignedCategories: Array.isArray(w.assigned_categories)
        ? (w.assigned_categories as AssetCategory[])
        : [],
    };
  });
}

export async function listTalukAdmins(): Promise<AdminTalukAccount[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const [adminsRes, linksRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, is_active, must_change_password, created_at")
      .eq("role", "admin")
      .order("created_at", { ascending: false }),
    supabase
      .from("admin_taluks")
      .select("user_id, taluk_id, taluks ( name )"),
  ]);

  const taluksByUser = new Map<
    string,
    { ids: string[]; names: string[] }
  >();
  for (const link of linksRes.data ?? []) {
    const uid = String(link.user_id);
    const tid = String(link.taluk_id);
    const tname = (link.taluks as { name?: string } | null)?.name;
    const entry = taluksByUser.get(uid) ?? { ids: [], names: [] };
    entry.ids.push(tid);
    if (tname) entry.names.push(tname);
    taluksByUser.set(uid, entry);
  }

  return (adminsRes.data ?? []).map((a) => {
    const mapped = taluksByUser.get(String(a.id)) ?? { ids: [], names: [] };
    return {
      id: String(a.id),
      fullName: String(a.full_name),
      phone: typeof a.phone === "string" ? a.phone : null,
      talukIds: mapped.ids,
      talukNames: mapped.names,
      isActive: a.is_active !== false,
      mustChangePassword: Boolean(a.must_change_password),
      createdAt: String(a.created_at),
    };
  });
}

export async function listAllUsers(): Promise<AdminUserRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, created_at")
    .order("created_at", { ascending: false });

  return (data ?? []).map((u) => ({
    id: String(u.id),
    fullName: String(u.full_name),
    phone: typeof u.phone === "string" ? u.phone : null,
    role: (u.role as UserRole) ?? "citizen",
    createdAt: String(u.created_at),
  }));
}

export async function listMaintenanceRecords(
  scope?: AdminQueryScope
): Promise<MaintenanceRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];
  if (scope?.role === "admin" && scope.talukIds.length === 0) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("maintenance_records")
    .select(
      `
      id, asset_id, summary, completed_at,
      assets ( code, name, taluk_id, taluks ( name ) ),
      complaints ( code ),
      profiles ( full_name )
    `
    )
    .order("completed_at", { ascending: false });

  const mapped = (data ?? []).map((r) => {
    const asset = r.assets as {
      code?: string;
      name?: string;
      taluk_id?: string | null;
      taluks?: { name?: string } | null;
    } | null;
    const complaint = r.complaints as { code?: string } | null;
    const worker = r.profiles as { full_name?: string } | null;
    return {
      id: String(r.id),
      assetId: String(r.asset_id),
      assetCode: asset?.code ?? "AST",
      assetName: asset?.name ?? "Asset",
      talukId: typeof asset?.taluk_id === "string" ? asset.taluk_id : null,
      talukName: asset?.taluks?.name ?? null,
      complaintCode: complaint?.code ?? null,
      workerName: worker?.full_name ?? null,
      summary: String(r.summary),
      completedAt: String(r.completed_at),
    };
  });

  if (scope?.role === "admin") {
    return mapped.filter((m) => m.talukId && scope.talukIds.includes(m.talukId));
  }
  if (
    scope?.role === "super_admin" &&
    scope.filterTalukId &&
    scope.filterTalukId !== "all"
  ) {
    return scope.filterTalukId === "unset"
      ? mapped.filter((m) => !m.talukId)
      : mapped.filter((m) => m.talukId === scope.filterTalukId);
  }
  return mapped;
}

export async function listAuditLog(
  limit = 100,
  scope?: AdminQueryScope
): Promise<AuditLogEntry[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  let query = supabase
    .from("audit_log")
    .select("id, actor_id, action, entity_type, entity_id, details, created_at, profiles ( full_name )")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (scope?.role === "admin") {
    query = query.eq("actor_id", scope.userId);
  }

  const { data } = await query;

  return (data ?? []).map((row) => {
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
