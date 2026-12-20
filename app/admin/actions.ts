"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { SUPER_ADMIN_TALUK_COOKIE, recordAuditLog } from "@/lib/data/admin";
import { createNotificationRecord } from "@/lib/data/notifications";
import { verifyActionRole, type UserProfile } from "@/lib/data/profiles";
import { canTransitionStatus } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import {
  createServiceClient,
  getMissingServiceRoleMessage,
} from "@/lib/supabase/service";
import {
  assetUpsertSchema,
  assignWorkerSchema,
  createTalukAdminSchema,
  createWorkerSchema,
  moveWorkerTalukSchema,
  rejectComplaintSchema,
  sendBackComplaintSchema,
  transferComplaintSchema,
  updateInternalNoteSchema,
  verifyComplaintSchema,
  type AssetUpsertInput,
  type AssignWorkerInput,
  type CreateTalukAdminInput,
  type CreateWorkerInput,
  type MoveWorkerTalukInput,
  type RejectComplaintInput,
  type SendBackComplaintInput,
  type TransferComplaintInput,
  type VerifyComplaintInput,
} from "@/lib/validations/admin";
import type { ActionResult } from "@/types/action";
import type { ComplaintStatus } from "@/types/domain";

function assertTalukAccess(
  profile: UserProfile,
  targetTalukId: string | null | undefined
): string | null {
  if (profile.isSuperAdmin) {
    return "Super administrators cannot access taluk operational records.";
  }
  if (!profile.talukId) {
    return "Your admin account is not assigned to a taluk.";
  }
  if (!targetTalukId || targetTalukId !== profile.talukId) {
    return "Access denied: this record belongs to another taluk.";
  }
  return null;
}

export async function setSuperAdminTalukFilterAction(
  talukId: string
): Promise<ActionResult<null>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }
  const cookieStore = await cookies();
  cookieStore.set(SUPER_ADMIN_TALUK_COOKIE, talukId || "all", {
    path: "/admin",
    httpOnly: true,
    sameSite: "lax",
  });
  revalidatePath("/admin", "layout");
  return { ok: true, data: null };
}

export async function verifyComplaintAction(
  input: VerifyComplaintInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = verifyComplaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid verification input.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, taluk_id")
    .eq("id", parsed.data.complaintId)
    .single();

  if (!complaint) return { ok: false, error: "Complaint not found." };
  const denyVerify = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denyVerify) return { ok: false, error: denyVerify };

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "verified", "admin")) {
    return {
      ok: false,
      error: `Cannot verify complaint from '${fromStatus}' status.`,
    };
  }

  const { error } = await supabase
    .from("complaints")
    .update({
      status: "verified",
      priority: parsed.data.priority,
      sla_due_at: parsed.data.slaDueAt
        ? new Date(parsed.data.slaDueAt).toISOString()
        : null,
      internal_note: parsed.data.internalNote,
    })
    .eq("id", parsed.data.complaintId);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: parsed.data.complaintId,
    from_status: fromStatus,
    to_status: "verified",
    changed_by: auth.profile.id,
    note: `Verified with ${parsed.data.priority} priority.`,
  });

  await createNotificationRecord({
    userId: String(complaint.citizen_id),
    title: `${complaint.code} verified`,
    body: `Your complaint has been verified (${parsed.data.priority} priority) and queued for worker assignment.`,
    href: `/citizen/complaints/${complaint.id}`,
  });

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "verify_complaint",
    entityType: "complaint",
    entityId: String(complaint.code),
    details: { priority: parsed.data.priority, slaDueAt: parsed.data.slaDueAt },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  return { ok: true, data: { message: `${complaint.code} verified.` } };
}

export async function rejectComplaintAction(
  input: RejectComplaintInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = rejectComplaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Provide a rejection reason.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, taluk_id")
    .eq("id", parsed.data.complaintId)
    .single();

  if (!complaint) return { ok: false, error: "Complaint not found." };
  const denyReject = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denyReject) return { ok: false, error: denyReject };

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "rejected", "admin")) {
    return {
      ok: false,
      error: `Cannot reject complaint from '${fromStatus}' status.`,
    };
  }

  const { error } = await supabase
    .from("complaints")
    .update({
      status: "rejected",
      rejection_reason: parsed.data.reason,
    })
    .eq("id", parsed.data.complaintId);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: parsed.data.complaintId,
    from_status: fromStatus,
    to_status: "rejected",
    changed_by: auth.profile.id,
    note: `Rejected: ${parsed.data.reason}`,
  });

  await createNotificationRecord({
    userId: String(complaint.citizen_id),
    title: `${complaint.code} rejected`,
    body: parsed.data.reason,
    href: `/citizen/complaints/${complaint.id}`,
  });

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "reject_complaint",
    entityType: "complaint",
    entityId: String(complaint.code),
    details: { reason: parsed.data.reason },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  return { ok: true, data: { message: `${complaint.code} rejected.` } };
}

export async function assignWorkerAction(
  input: AssignWorkerInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = assignWorkerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid assignment details.",
    };
  }

  const supabase = await createClient();
  const [complaintRes, workerRes] = await Promise.all([
    supabase
      .from("complaints")
      .select("id, code, status, citizen_id, title, assigned_worker_id, taluk_id")
      .eq("id", parsed.data.complaintId)
      .single(),
    supabase
      .from("profiles")
      .select("id, full_name, role, taluk_id")
      .eq("id", parsed.data.workerId)
      .eq("role", "worker")
      .single(),
  ]);

  if (!complaintRes.data) return { ok: false, error: "Complaint not found." };
  if (!workerRes.data) {
    return { ok: false, error: "Selected worker account not found." };
  }

  const complaint = complaintRes.data;
  const worker = workerRes.data;
  const denyAssign = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denyAssign) return { ok: false, error: denyAssign };

  if (!worker.taluk_id || worker.taluk_id !== complaint.taluk_id) {
    return {
      ok: false,
      error: "Workers can only be assigned to complaints in their own taluk.",
    };
  }
  const fromStatus = complaint.status as ComplaintStatus;
  const previousWorkerId = complaint.assigned_worker_id
    ? String(complaint.assigned_worker_id)
    : null;

  if (!canTransitionStatus(fromStatus, "assigned", "admin")) {
    return {
      ok: false,
      error: `Cannot assign worker from '${fromStatus}' status.`,
    };
  }

  const nowIso = new Date().toISOString();
  const isFromPending = fromStatus === "pending";
  const isReassign = fromStatus === "assigned";

  const { error } = await supabase
    .from("complaints")
    .update({
      status: "assigned",
      assigned_worker_id: worker.id,
      priority: parsed.data.priority,
      sla_due_at: parsed.data.slaDueAt
        ? new Date(parsed.data.slaDueAt).toISOString()
        : null,
      internal_note: parsed.data.internalNote,
      ...(isFromPending ? { verified_at: nowIso } : {}),
      assigned_at: nowIso,
    })
    .eq("id", complaint.id);

  if (error) return { ok: false, error: error.message };

  await supabase.from("assignments").insert({
    complaint_id: complaint.id,
    worker_id: worker.id,
    assigned_by: auth.profile.id,
  });

  if (isFromPending) {
    await supabase.from("status_history").insert([
      {
        complaint_id: complaint.id,
        from_status: "pending",
        to_status: "verified",
        changed_by: auth.profile.id,
        note: "Verified and assigned by admin.",
        created_at: nowIso,
      },
      {
        complaint_id: complaint.id,
        from_status: "verified",
        to_status: "assigned",
        changed_by: auth.profile.id,
        note: `Assigned to ${worker.full_name}.`,
        created_at: nowIso,
      },
    ]);
  } else {
    await supabase.from("status_history").insert({
      complaint_id: complaint.id,
      from_status: fromStatus,
      to_status: "assigned",
      changed_by: auth.profile.id,
      note: isReassign
        ? `Reassigned to ${worker.full_name}.`
        : `Assigned to ${worker.full_name}.`,
      created_at: nowIso,
    });
  }

  const notifications = [
    createNotificationRecord({
      userId: String(complaint.citizen_id),
      title: isReassign
        ? `${complaint.code} reassigned`
        : `${complaint.code} assigned`,
      body: `Field crew member ${worker.full_name} is assigned to your report.`,
      href: `/citizen/complaints/${complaint.id}`,
    }),
    createNotificationRecord({
      userId: String(worker.id),
      title: `New task: ${complaint.code}`,
      body: `${complaint.title} (${parsed.data.priority} priority).`,
      href: `/worker/tasks/${complaint.id}`,
    }),
  ];

  if (isReassign && previousWorkerId && previousWorkerId !== worker.id) {
    notifications.push(
      createNotificationRecord({
        userId: previousWorkerId,
        title: `${complaint.code} reassigned`,
        body: `This task has been reassigned to ${worker.full_name}.`,
        href: `/worker`,
      })
    );
  }

  await Promise.all(notifications);

  await recordAuditLog({
    actorId: auth.profile.id,
    action: isReassign ? "reassign_worker" : "assign_worker",
    entityType: "complaint",
    entityId: String(complaint.code),
    details: {
      workerId: worker.id,
      workerName: worker.full_name,
      previousWorkerId,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/workers");
  revalidatePath("/worker");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: {
      message: isReassign
        ? `Reassigned ${complaint.code} to ${worker.full_name}.`
        : `Assigned ${complaint.code} to ${worker.full_name}.`,
    },
  };
}

export async function adminCloseComplaintAction(
  complaintId: string
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, taluk_id")
    .eq("id", complaintId)
    .single();

  if (!complaint) return { ok: false, error: "Complaint not found." };
  const denyClose = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denyClose) return { ok: false, error: denyClose };

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "closed", "admin")) {
    return {
      ok: false,
      error: `Cannot close complaint from '${fromStatus}' status.`,
    };
  }

  const { count: afterCount } = await supabase
    .from("complaint_photos")
    .select("id", { count: "exact", head: true })
    .eq("complaint_id", complaintId)
    .eq("kind", "after");

  if ((afterCount ?? 0) < 1) {
    return {
      ok: false,
      error: "Cannot close issue without at least 1 after photo from the worker.",
    };
  }

  const { error } = await supabase
    .from("complaints")
    .update({ status: "closed", closed_at: new Date().toISOString() })
    .eq("id", complaintId);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: complaintId,
    from_status: fromStatus,
    to_status: "closed",
    changed_by: auth.profile.id,
    note: "Closed by municipal administrator after reviewing after photos.",
  });

  await createNotificationRecord({
    userId: String(complaint.citizen_id),
    title: `${complaint.code} closed`,
    body: "Your complaint has been closed. Rate this repair to share your feedback.",
    href: `/citizen/complaints/${complaint.id}#rate-repair`,
  });

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "close_complaint",
    entityType: "complaint",
    entityId: String(complaint.code),
  });

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  return { ok: true, data: { message: `${complaint.code} closed.` } };
}

export async function adminReopenComplaintAction(
  complaintId: string,
  reason = "Reopened by administrator after low citizen rating."
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, taluk_id")
    .eq("id", complaintId)
    .single();

  if (!complaint) return { ok: false, error: "Complaint not found." };
  const denyReopen = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denyReopen) return { ok: false, error: denyReopen };

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "pending", "admin")) {
    return {
      ok: false,
      error: `Cannot reopen complaint from '${fromStatus}' status.`,
    };
  }

  const trimmedReason = reason.trim() || "Reopened by administrator.";
  const { error } = await supabase
    .from("complaints")
    .update({ status: "pending", assigned_worker_id: null, assigned_at: null })
    .eq("id", complaintId);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: complaintId,
    from_status: fromStatus,
    to_status: "pending",
    changed_by: auth.profile.id,
    note: trimmedReason,
  });

  await createNotificationRecord({
    userId: String(complaint.citizen_id),
    title: `${complaint.code} reopened`,
    body: "An administrator reopened this report for follow-up repair.",
    href: `/citizen/complaints/${complaint.id}`,
  });

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "reopen_complaint",
    entityType: "complaint",
    entityId: String(complaint.code),
    details: { reason: trimmedReason },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  revalidatePath(`/citizen/complaints/${complaint.id}`);
  return { ok: true, data: { message: `${complaint.code} reopened.` } };
}

export async function sendBackToWorkerAction(
  input: SendBackComplaintInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = sendBackComplaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Enter a reason to send back.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, assigned_worker_id, taluk_id")
    .eq("id", parsed.data.complaintId)
    .single();

  if (!complaint) return { ok: false, error: "Complaint not found." };
  const denySendBack = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denySendBack) return { ok: false, error: denySendBack };

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "in_progress", "admin")) {
    return {
      ok: false,
      error: `Cannot send back complaint from '${fromStatus}' status.`,
    };
  }

  const { error } = await supabase
    .from("complaints")
    .update({ status: "in_progress" })
    .eq("id", complaint.id);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: complaint.id,
    from_status: fromStatus,
    to_status: "in_progress",
    changed_by: auth.profile.id,
    note: `Sent back to worker: ${parsed.data.reason}`,
  });

  const notifications = [
    createNotificationRecord({
      userId: String(complaint.citizen_id),
      title: `${complaint.code} returned for rework`,
      body: "Administrator requested additional repair work before closing.",
      href: `/citizen/complaints/${complaint.id}`,
    }),
  ];

  if (complaint.assigned_worker_id) {
    notifications.push(
      createNotificationRecord({
        userId: String(complaint.assigned_worker_id),
        title: `${complaint.code} sent back by Admin`,
        body: parsed.data.reason,
        href: `/worker/tasks/${complaint.id}`,
      })
    );
  }

  await Promise.all(notifications);

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "send_back_complaint",
    entityType: "complaint",
    entityId: String(complaint.code),
    details: { reason: parsed.data.reason },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/worker");
  revalidatePath(`/worker/tasks/${complaint.id}`);
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: { message: `${complaint.code} sent back to worker.` },
  };
}

export async function updateInternalNoteAction(input: {
  complaintId: string;
  internalNote: string;
}): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = updateInternalNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid internal note.",
    };
  }

  const supabase = await createClient();
  const { data: existingNoteTarget } = await supabase
    .from("complaints")
    .select("taluk_id")
    .eq("id", parsed.data.complaintId)
    .single();
  if (!existingNoteTarget) return { ok: false, error: "Complaint not found." };
  const denyNote = assertTalukAccess(auth.profile, existingNoteTarget.taluk_id);
  if (denyNote) return { ok: false, error: denyNote };

  const { error } = await supabase
    .from("complaints")
    .update({ internal_note: parsed.data.internalNote || null })
    .eq("id", parsed.data.complaintId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/complaints");
  return { ok: true, data: { message: "Internal note saved." } };
}

export async function requestNewPhotoAction(
  complaintId: string
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, taluk_id")
    .eq("id", complaintId)
    .single();

  if (!complaint) return { ok: false, error: "Complaint not found." };
  const denyClose = assertTalukAccess(auth.profile, complaint.taluk_id);
  if (denyClose) return { ok: false, error: denyClose };

  await supabase.from("status_history").insert({
    complaint_id: complaintId,
    from_status: complaint.status,
    to_status: complaint.status,
    changed_by: auth.profile.id,
    note: "Administrator requested a clearer site photo from the citizen.",
  });

  await createNotificationRecord({
    userId: String(complaint.citizen_id),
    title: `${complaint.code}: clearer site photo requested`,
    body: "Please submit a clear on-site photo so municipal engineers can verify the exact location.",
    href: `/citizen/complaints/${complaint.id}`,
  });

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "request_new_photo",
    entityType: "complaint",
    entityId: String(complaint.code),
  });

  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: { message: `Photo request sent to citizen for ${complaint.code}.` },
  };
}

export async function saveAssetAction(
  input: AssetUpsertInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = assetUpsertSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid asset details.",
    };
  }

  if (auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super administrators cannot manage assets." };
  }
  const targetTalukId = auth.profile.talukId;

  const supabase = await createClient();
  const payload = {
    code: parsed.data.code,
    name: parsed.data.name,
    category: parsed.data.category,
    ward: parsed.data.ward,
    condition_score: parsed.data.conditionScore,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    ...(targetTalukId ? { taluk_id: targetTalukId } : {}),
  };

  if (parsed.data.id) {
    const { data: existingAsset } = await supabase
      .from("assets")
      .select("taluk_id")
      .eq("id", parsed.data.id)
      .single();
    const denyAsset = assertTalukAccess(auth.profile, existingAsset?.taluk_id);
    if (denyAsset) return { ok: false, error: denyAsset };

    const { error } = await supabase
      .from("assets")
      .update(payload)
      .eq("id", parsed.data.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("assets").insert(payload);
    if (error) return { ok: false, error: error.message };
  }

  await recordAuditLog({
    actorId: auth.profile.id,
    action: parsed.data.id ? "update_asset" : "create_asset",
    entityType: "asset",
    entityId: parsed.data.code,
    details: { name: parsed.data.name, ward: parsed.data.ward },
  });

  revalidatePath("/admin/assets");
  revalidatePath("/citizen/assets");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: {
      message: parsed.data.id ? "Asset updated." : "Asset created.",
    },
  };
}

export async function deleteAssetAction(
  assetId: string,
  assetCode: string
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { data: existingAsset } = await supabase
    .from("assets")
    .select("taluk_id")
    .eq("id", assetId)
    .single();
  const denyAssetDel = assertTalukAccess(auth.profile, existingAsset?.taluk_id);
  if (denyAssetDel) return { ok: false, error: denyAssetDel };

  const { error } = await supabase.from("assets").delete().eq("id", assetId);
  if (error) return { ok: false, error: error.message };

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "delete_asset",
    entityType: "asset",
    entityId: assetCode,
  });

  revalidatePath("/admin/assets");
  revalidatePath("/citizen/assets");
  revalidatePath("/admin/audit-log");
  return { ok: true, data: { message: `Asset ${assetCode} deleted.` } };
}

function generateTemporaryPassword(): string {
  const raw = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  return `Infra#${raw}9`;
}

export async function createWorkerAction(
  input: CreateWorkerInput
): Promise<
  ActionResult<{
    message: string;
    tempPassword: string;
    email: string;
    fullName: string;
  }>
> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = createWorkerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid worker details.",
    };
  }

  if (auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super administrators cannot create workers." };
  }
  const targetTalukId = auth.profile.talukId;

  if (!targetTalukId) {
    return {
      ok: false,
      error: "Your admin account is not assigned to a taluk.",
    };
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return {
      ok: false,
      error: getMissingServiceRoleMessage(),
    };
  }

  const tempPassword = generateTemporaryPassword();

  const { data: created, error: createError } =
    await serviceClient.auth.admin.createUser({
      email: parsed.data.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        must_change_password: true,
        is_active: true,
      },
    });

  if (createError || !created.user) {
    return {
      ok: false,
      error: createError?.message ?? "Failed to create worker account.",
    };
  }

  const { error: roleError } = await serviceClient
    .from("profiles")
    .upsert(
      {
        id: created.user.id,
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        role: "worker",
        taluk_id: targetTalukId,
        is_super_admin: false,
        assigned_categories: parsed.data.assignedCategories,
        assigned_area: parsed.data.assignedArea,
        must_change_password: true,
        is_active: true,
      },
      { onConflict: "id" }
    );

  if (roleError) {
    console.error("[Admin:createWorker:upsert]", roleError.message);
    await serviceClient.auth.admin.deleteUser(created.user.id);
    return {
      ok: false,
      error: `Could not create worker, nothing was saved. ${roleError.message}`,
    };
  }

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "create_worker",
    entityType: "user",
    entityId: created.user.id,
    details: {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      assignedCategories: parsed.data.assignedCategories,
      assignedArea: parsed.data.assignedArea,
    },
  });

  revalidatePath("/admin/workers");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/users");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: {
      message: `Worker ${parsed.data.fullName} created.`,
      tempPassword,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
    },
  };
}

export async function toggleWorkerActiveAction(
  workerId: string,
  nextActive: boolean
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  if (!auth.profile.isSuperAdmin) {
    const { data: targetProfile } = await serviceClient
      .from("profiles")
      .select("taluk_id")
      .eq("id", workerId)
      .single();
    const deny = assertTalukAccess(auth.profile, targetProfile?.taluk_id);
    if (deny) return { ok: false, error: deny };
  }

  const { error: authErr } = await serviceClient.auth.admin.updateUserById(
    workerId,
    {
      ban_duration: nextActive ? "none" : "876000h",
      user_metadata: { is_active: nextActive },
    }
  );
  if (authErr) {
    return { ok: false, error: authErr.message };
  }

  await serviceClient
    .from("profiles")
    .update({ is_active: nextActive })
    .eq("id", workerId);

  await recordAuditLog({
    actorId: auth.profile.id,
    action: nextActive ? "activate_worker" : "deactivate_worker",
    entityType: "user",
    entityId: workerId,
  });

  revalidatePath("/admin/workers");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/users");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: {
      message: nextActive ? "Worker account activated." : "Worker deactivated.",
    },
  };
}

export async function resetWorkerPasswordAction(
  workerId: string
): Promise<ActionResult<{ message: string; tempPassword: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  if (!auth.profile.isSuperAdmin) {
    const { data: targetProfile } = await serviceClient
      .from("profiles")
      .select("taluk_id")
      .eq("id", workerId)
      .single();
    const deny = assertTalukAccess(auth.profile, targetProfile?.taluk_id);
    if (deny) return { ok: false, error: deny };
  }

  const tempPassword = generateTemporaryPassword();
  const { error: authErr } = await serviceClient.auth.admin.updateUserById(
    workerId,
    {
      password: tempPassword,
      user_metadata: { must_change_password: true },
    }
  );
  if (authErr) {
    return { ok: false, error: authErr.message };
  }

  await serviceClient
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", workerId);

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "reset_worker_password",
    entityType: "user",
    entityId: workerId,
  });

  revalidatePath("/admin/workers");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: {
      message: "Temporary password generated.",
      tempPassword,
    },
  };
}

export async function createTalukAdminAction(
  input: CreateTalukAdminInput
): Promise<
  ActionResult<{
    message: string;
    tempPassword: string;
    email: string;
    fullName: string;
  }>
> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }

  const parsed = createTalukAdminSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid taluk admin details.",
    };
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  const tempPassword = generateTemporaryPassword();
  const { data: created, error: createError } =
    await serviceClient.auth.admin.createUser({
      email: parsed.data.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        must_change_password: true,
        is_active: true,
      },
    });

  if (createError || !created.user) {
    return {
      ok: false,
      error: createError?.message ?? "Failed to create taluk admin account.",
    };
  }

  const { error: profError } = await serviceClient.from("profiles").upsert(
    {
      id: created.user.id,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      role: "admin",
      taluk_id: parsed.data.talukId,
      is_super_admin: false,
      must_change_password: true,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (profError) {
    return { ok: false, error: profError.message };
  }

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "create_taluk_admin",
    entityType: "user",
    entityId: created.user.id,
    details: {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      talukId: parsed.data.talukId,
    },
  });

  revalidatePath("/admin/taluk-admins");
  revalidatePath("/admin/users");
  revalidatePath("/admin/audit-log");
  return {
    ok: true,
    data: {
      message: `Taluk admin ${parsed.data.fullName} created.`,
      tempPassword,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
    },
  };
}

export async function toggleTalukAdminActiveAction(
  adminId: string,
  nextActive: boolean
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }
  return toggleWorkerActiveAction(adminId, nextActive);
}

export async function resetTalukAdminPasswordAction(
  adminId: string
): Promise<ActionResult<{ message: string; tempPassword: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }
  return resetWorkerPasswordAction(adminId);
}

export async function moveWorkerTalukAction(
  input: MoveWorkerTalukInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }

  const parsed = moveWorkerTalukSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transfer details.",
    };
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  const { error } = await serviceClient
    .from("profiles")
    .update({ taluk_id: parsed.data.talukId })
    .eq("id", parsed.data.workerId)
    .eq("role", "worker");

  if (error) return { ok: false, error: error.message };

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "move_worker_taluk",
    entityType: "user",
    entityId: parsed.data.workerId,
    details: { talukId: parsed.data.talukId },
  });

  revalidatePath("/admin/workers");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  return { ok: true, data: { message: "Worker transferred to new taluk." } };
}

export async function transferComplaintAction(
  input: TransferComplaintInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = transferComplaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transfer details.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("transfer_complaint", {
    p_complaint_id: parsed.data.complaintId,
    p_to_taluk: parsed.data.toTalukId,
    p_reason: parsed.data.reason,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not transfer complaint.",
    };
  }

  const payload = (data ?? {}) as {
    code?: string;
    from_taluk_name?: string;
    to_taluk_name?: string;
  };

  revalidatePath("/admin");
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/audit-log");
  revalidatePath("/citizen/complaints");
  revalidatePath("/worker/tasks");

  const code = payload.code ?? "Complaint";
  const fromName = payload.from_taluk_name ?? "previous taluk";
  const toName = payload.to_taluk_name ?? "destination taluk";
  return {
    ok: true,
    data: {
      message: `${code} transferred from ${fromName} to ${toName}.`,
    },
  };
}
