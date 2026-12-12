"use server";

import { revalidatePath } from "next/cache";
import { createNotificationRecord } from "@/lib/data/notifications";
import { verifyActionRole } from "@/lib/data/profiles";
import { canTransitionStatus } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import {
  MAX_COMPLAINT_PHOTOS,
  validatePhotoFile,
} from "@/lib/validations/complaints";
import {
  workerCompleteTaskSchema,
  workerPhotoUploadSchema,
  workerStartTaskSchema,
  type WorkerCompleteTaskInput,
  type WorkerStartTaskInput,
} from "@/lib/validations/worker";
import type { ActionResult } from "@/types/action";
import type { ComplaintStatus } from "@/types/domain";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function startWorkerTaskAction(
  input: WorkerStartTaskInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = workerStartTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task update.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, assigned_worker_id")
    .eq("id", parsed.data.complaintId)
    .eq("assigned_worker_id", auth.profile.id)
    .single();

  if (!complaint) {
    return { ok: false, error: "Assigned task not found." };
  }

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "in_progress", "worker")) {
    return {
      ok: false,
      error: `Cannot start work from '${fromStatus}' status.`,
    };
  }

  const { error } = await supabase
    .from("complaints")
    .update({
      status: "in_progress",
      work_notes: parsed.data.workNotes ?? null,
    })
    .eq("id", complaint.id)
    .eq("assigned_worker_id", auth.profile.id);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: complaint.id,
    from_status: fromStatus,
    to_status: "in_progress",
    changed_by: auth.profile.id,
    note: parsed.data.workNotes ?? "Field work started.",
  });

  await createNotificationRecord({
    userId: String(complaint.citizen_id),
    title: `${complaint.code} is now in progress`,
    body: `${auth.profile.fullName} has started repair work on site.`,
    href: `/citizen/complaints/${complaint.id}`,
  });

  revalidatePath("/worker");
  revalidatePath(`/worker/tasks/${complaint.id}`);
  return { ok: true, data: { message: `${complaint.code} marked In Progress.` } };
}

export async function createWorkerAfterPhotoUploadUrlAction(input: {
  complaintId: string;
  mimeType: string;
}): Promise<ActionResult<{ path: string; signedUrl: string; token: string }>> {
  const auth = await verifyActionRole(["worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const ext = MIME_TO_EXT[input.mimeType];
  if (!ext) {
    return {
      ok: false,
      error: "Unsupported image format. Use JPG, PNG, WebP, or GIF.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id")
    .eq("id", input.complaintId)
    .eq("assigned_worker_id", auth.profile.id)
    .single();

  if (!complaint) {
    return { ok: false, error: "Assigned task not found." };
  }

  const path = `${auth.profile.id}/after/${input.complaintId}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await supabase.storage
    .from("complaint-photos")
    .createSignedUploadUrl(path);

  if (error || !data) {
    console.error("[Worker:afterUploadUrl]", error?.message);
    return {
      ok: false,
      error: "Could not initialize photo upload. Please try again.",
    };
  }

  return {
    ok: true,
    data: { path, signedUrl: data.signedUrl, token: data.token },
  };
}

export async function deleteWorkerAfterPhotoAction(
  path: string
): Promise<ActionResult<null>> {
  const auth = await verifyActionRole(["worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const expectedPrefix = `${auth.profile.id}/after/`;
  if (!path.startsWith(expectedPrefix) || path.includes("..")) {
    return { ok: false, error: "Invalid photo path." };
  }

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("complaint-photos")
    .remove([path]);

  if (error) {
    console.error("[Worker:deleteAfterPhoto]", error.message);
    return { ok: false, error: "Could not remove photo." };
  }

  return { ok: true, data: null };
}

export async function completeWorkerTaskAction(
  input: WorkerCompleteTaskInput
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = workerCompleteTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Enter completion notes.",
    };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id, code, status, citizen_id, asset_id, assigned_worker_id")
    .eq("id", parsed.data.complaintId)
    .eq("assigned_worker_id", auth.profile.id)
    .single();

  if (!complaint) {
    return { ok: false, error: "Assigned task not found." };
  }

  const fromStatus = complaint.status as ComplaintStatus;
  if (!canTransitionStatus(fromStatus, "completed", "worker")) {
    return {
      ok: false,
      error: `Cannot complete task from '${fromStatus}' status.`,
    };
  }

  const newAfterPaths = parsed.data.afterPhotoPaths ?? [];
  const expectedPrefix = `${auth.profile.id}/after/${complaint.id}/`;
  for (const p of newAfterPaths) {
    if (!p.startsWith(expectedPrefix) || p.includes("..")) {
      return { ok: false, error: "Invalid after photo path." };
    }
  }

  const { count: existingAfterCount } = await supabase
    .from("complaint_photos")
    .select("id", { count: "exact", head: true })
    .eq("complaint_id", complaint.id)
    .eq("kind", "after");

  if ((existingAfterCount ?? 0) + newAfterPaths.length < 1) {
    return {
      ok: false,
      error: "Upload at least 1 after photo before marking as fixed.",
    };
  }

  if (newAfterPaths.length > 0) {
    const { error: photoErr } = await supabase.from("complaint_photos").insert(
      newAfterPaths.map((storagePath) => ({
        complaint_id: complaint.id,
        storage_path: storagePath,
        kind: "after",
        uploaded_by: auth.profile.id,
      }))
    );
    if (photoErr) {
      return { ok: false, error: photoErr.message };
    }
  }

  const completedAt = new Date().toISOString();

  const { error } = await supabase
    .from("complaints")
    .update({
      status: "completed",
      work_notes: parsed.data.workNotes,
      materials_used: parsed.data.materialsUsed ?? null,
      time_spent_minutes: parsed.data.timeSpentMinutes ?? null,
    })
    .eq("id", complaint.id)
    .eq("assigned_worker_id", auth.profile.id);

  if (error) return { ok: false, error: error.message };

  await supabase.from("status_history").insert({
    complaint_id: complaint.id,
    from_status: fromStatus,
    to_status: "completed",
    changed_by: auth.profile.id,
    note: parsed.data.workNotes,
  });

  // Auto-create maintenance record if linked to an asset (DB trigger syncs assets.last_maintained_at)
  if (complaint.asset_id) {
    await supabase.from("maintenance_records").insert({
      asset_id: complaint.asset_id,
      complaint_id: complaint.id,
      worker_id: auth.profile.id,
      summary: parsed.data.workNotes,
      completed_at: completedAt,
    });
  }

  const { data: admins } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "admin");

  await Promise.all([
    createNotificationRecord({
      userId: String(complaint.citizen_id),
      title: `${complaint.code} repair completed`,
      body: "Field repair is finished and awaiting municipal admin review.",
      href: `/citizen/complaints/${complaint.id}`,
    }),
    ...(admins ?? []).map((adminRow) =>
      createNotificationRecord({
        userId: String(adminRow.id),
        title: `${complaint.code} awaiting review`,
        body: `${auth.profile.fullName} marked the repair as fixed with after photos.`,
        href: `/admin/complaints`,
      })
    ),
  ]);

  revalidatePath("/worker");
  revalidatePath("/worker/history");
  revalidatePath(`/worker/tasks/${complaint.id}`);
  revalidatePath("/admin/complaints");
  revalidatePath("/admin/maintenance");
  return { ok: true, data: { message: `${complaint.code} marked Completed.` } };
}

export async function uploadWorkerPhotosAction(
  formData: FormData
): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["worker"]);
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = workerPhotoUploadSchema.safeParse({
    complaintId: formData.get("complaintId"),
    kind: formData.get("kind"),
  });

  if (!parsed.success) {
    return { ok: false, error: "Invalid photo upload request." };
  }

  const supabase = await createClient();
  const { data: complaint } = await supabase
    .from("complaints")
    .select("id")
    .eq("id", parsed.data.complaintId)
    .eq("assigned_worker_id", auth.profile.id)
    .single();

  if (!complaint) {
    return { ok: false, error: "Assigned task not found." };
  }

  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length === 0) {
    return { ok: false, error: "Select at least one photo to upload." };
  }
  if (files.length > MAX_COMPLAINT_PHOTOS) {
    return {
      ok: false,
      error: `Upload at most ${MAX_COMPLAINT_PHOTOS} photos at a time.`,
    };
  }
  for (const file of files) {
    const err = validatePhotoFile(file);
    if (err) return { ok: false, error: err };
  }

  const uploadedPaths: string[] = [];
  for (const file of files) {
    const ext = MIME_TO_EXT[file.type] ?? "jpg";
    const path = `${auth.profile.id}/${crypto.randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("complaint-photos")
      .upload(path, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from("complaint-photos").remove(uploadedPaths);
      }
      return { ok: false, error: uploadError.message };
    }
    uploadedPaths.push(path);
  }

  const { error: insertError } = await supabase
    .from("complaint_photos")
    .insert(
      uploadedPaths.map((storagePath) => ({
        complaint_id: parsed.data.complaintId,
        storage_path: storagePath,
        kind: parsed.data.kind,
        uploaded_by: auth.profile.id,
      }))
    );

  if (insertError) {
    await supabase.storage.from("complaint-photos").remove(uploadedPaths);
    return { ok: false, error: insertError.message };
  }

  revalidatePath(`/worker/tasks/${parsed.data.complaintId}`);
  return {
    ok: true,
    data: {
      message: `Uploaded ${uploadedPaths.length} ${parsed.data.kind} photo(s).`,
    },
  };
}
