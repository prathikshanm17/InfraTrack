"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordAuditLog } from "@/lib/data/admin";
import { verifyActionRole } from "@/lib/data/profiles";
import {
  createServiceClient,
  getMissingServiceRoleMessage,
} from "@/lib/supabase/service";
import { createTalukAdminSchema, type CreateTalukAdminInput } from "@/lib/validations/admin";
import type { ActionResult } from "@/types/action";

function generateTempPassword(): string {
  const raw = randomBytes(9).toString("base64url").slice(0, 10);
  return `It#${raw}9`;
}

async function notifyAdminOfWaitingReports(
  serviceClient: NonNullable<ReturnType<typeof createServiceClient>>,
  adminId: string,
  talukId: string
) {
  const [{ count }, { data: talukRow }] = await Promise.all([
    serviceClient
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("taluk_id", talukId)
      .eq("status", "pending"),
    serviceClient
      .from("taluks")
      .select("name")
      .eq("id", talukId)
      .single(),
  ]);

  const waiting = count ?? 0;
  if (waiting > 0) {
    const talukName = talukRow?.name ?? "your taluk";
    await serviceClient.from("notifications").insert({
      user_id: adminId,
      title: `${waiting} waiting ${waiting === 1 ? "report" : "reports"} in ${talukName}`,
      body: `There ${waiting === 1 ? "is" : "are"} ${waiting} pending citizen ${waiting === 1 ? "report" : "reports"} waiting for review in ${talukName} taluk.`,
      href: "/admin/complaints",
    });
  }
}

export async function createTalukAdminAction(
  input: CreateTalukAdminInput
): Promise<ActionResult<{ message: string; tempPassword: string; email: string }>> {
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

  const { data: existingActive } = await serviceClient
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .eq("is_super_admin", false)
    .eq("is_active", true)
    .eq("taluk_id", parsed.data.talukId)
    .maybeSingle();

  if (existingActive) {
    return {
      ok: false,
      error:
        "This taluk already has an active admin. Deactivate or move the existing admin first.",
    };
  }

  const tempPassword = generateTempPassword();
  const { data: created, error: createErr } =
    await serviceClient.auth.admin.createUser({
      email: parsed.data.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        must_change_password: true,
        is_active: true,
      },
    });

  if (createErr || !created.user) {
    console.error("[SuperAdmin:createTalukAdmin]", createErr?.message);
    return {
      ok: false,
      error: createErr?.message ?? "Could not create taluk admin account.",
    };
  }

  const { error: profileErr } = await serviceClient
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      role: "admin",
      taluk_id: parsed.data.talukId,
      is_super_admin: false,
      is_active: true,
      must_change_password: true,
    })
    .eq("id", created.user.id);

  if (profileErr) {
    await serviceClient.auth.admin.deleteUser(created.user.id);
    if (profileErr.code === "23505") {
      return {
        ok: false,
        error:
          "This taluk already has an active admin. Deactivate or move the existing admin first.",
      };
    }
    return { ok: false, error: profileErr.message };
  }

  await notifyAdminOfWaitingReports(
    serviceClient,
    created.user.id,
    parsed.data.talukId
  );

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "create_taluk_admin",
    entityType: "taluk_admin",
    entityId: created.user.id,
    details: {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      talukId: parsed.data.talukId,
    },
  });

  revalidatePath("/super-admin");
  revalidatePath("/super-admin/audit-log");
  return {
    ok: true,
    data: {
      message: `Taluk admin ${parsed.data.fullName} created.`,
      tempPassword,
      email: parsed.data.email,
    },
  };
}

const changeAdminTalukSchema = z.object({
  adminId: z.string().uuid("Invalid admin ID."),
  talukId: z.string().uuid("Select a destination taluk."),
});

export async function changeAdminTalukAction(input: {
  adminId: string;
  talukId: string;
}): Promise<ActionResult<{ message: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }

  const parsed = changeAdminTalukSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid taluk selection.",
    };
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  const { data: target } = await serviceClient
    .from("profiles")
    .select("id, full_name, role, taluk_id, is_super_admin, is_active")
    .eq("id", parsed.data.adminId)
    .single();

  if (!target || target.role !== "admin" || target.is_super_admin) {
    return {
      ok: false,
      error: "Only taluk administrator accounts can be moved.",
    };
  }

  if (target.taluk_id === parsed.data.talukId) {
    return { ok: false, error: "Select a different taluk." };
  }

  if (target.is_active !== false) {
    const { data: existingActive } = await serviceClient
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .eq("is_super_admin", false)
      .eq("is_active", true)
      .eq("taluk_id", parsed.data.talukId)
      .neq("id", parsed.data.adminId)
      .maybeSingle();

    if (existingActive) {
      return {
        ok: false,
        error:
          "The destination taluk already has an active admin. Deactivate or move that admin first.",
      };
    }
  }

  const { error } = await serviceClient
    .from("profiles")
    .update({ taluk_id: parsed.data.talukId })
    .eq("id", parsed.data.adminId);

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error:
          "The destination taluk already has an active admin. Deactivate or move that admin first.",
      };
    }
    return { ok: false, error: error.message };
  }

  if (target.is_active !== false) {
    await notifyAdminOfWaitingReports(
      serviceClient,
      parsed.data.adminId,
      parsed.data.talukId
    );
  }

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "change_admin_taluk",
    entityType: "taluk_admin",
    entityId: parsed.data.adminId,
    details: {
      fullName: target.full_name,
      fromTalukId: target.taluk_id,
      toTalukId: parsed.data.talukId,
    },
  });

  revalidatePath("/super-admin");
  revalidatePath("/super-admin/audit-log");
  return {
    ok: true,
    data: { message: `${target.full_name} moved to the new taluk.` },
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

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  const { data: target } = await serviceClient
    .from("profiles")
    .select("id, full_name, role, taluk_id, is_super_admin")
    .eq("id", adminId)
    .single();

  if (!target || target.role !== "admin" || target.is_super_admin) {
    return {
      ok: false,
      error: "Super administrator accounts cannot be deactivated.",
    };
  }

  if (nextActive && target.taluk_id) {
    const { data: existingActive } = await serviceClient
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .eq("is_super_admin", false)
      .eq("is_active", true)
      .eq("taluk_id", target.taluk_id)
      .neq("id", adminId)
      .maybeSingle();

    if (existingActive) {
      return {
        ok: false,
        error:
          "This taluk already has another active admin. Deactivate or move that admin first.",
      };
    }
  }

  const { error: profileErr } = await serviceClient
    .from("profiles")
    .update({ is_active: nextActive })
    .eq("id", adminId);

  if (profileErr) {
    return { ok: false, error: profileErr.message };
  }

  const { data: existingAuth } =
    await serviceClient.auth.admin.getUserById(adminId);
  await serviceClient.auth.admin.updateUserById(adminId, {
    ban_duration: nextActive ? "none" : "876000h",
    user_metadata: {
      ...(existingAuth?.user?.user_metadata ?? {}),
      is_active: nextActive,
    },
  });

  if (nextActive && target.taluk_id) {
    await notifyAdminOfWaitingReports(serviceClient, adminId, target.taluk_id);
  }

  await recordAuditLog({
    actorId: auth.profile.id,
    action: nextActive ? "reactivate_taluk_admin" : "deactivate_taluk_admin",
    entityType: "taluk_admin",
    entityId: adminId,
    details: { fullName: target.full_name, isActive: nextActive },
  });

  revalidatePath("/super-admin");
  revalidatePath("/super-admin/audit-log");
  return {
    ok: true,
    data: {
      message: nextActive ? "Taluk admin reactivated." : "Taluk admin deactivated.",
    },
  };
}

export async function resetTalukAdminPasswordAction(
  adminId: string
): Promise<ActionResult<{ message: string; tempPassword: string }>> {
  const auth = await verifyActionRole(["admin"]);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.profile.isSuperAdmin) {
    return { ok: false, error: "Super admin access required." };
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { ok: false, error: getMissingServiceRoleMessage() };
  }

  const { data: target } = await serviceClient
    .from("profiles")
    .select("id, full_name, role, is_super_admin")
    .eq("id", adminId)
    .single();

  if (!target || target.role !== "admin" || target.is_super_admin) {
    return {
      ok: false,
      error: "Only taluk administrator passwords can be reset here.",
    };
  }

  const tempPassword = generateTempPassword();
  const { data: existingAuth } =
    await serviceClient.auth.admin.getUserById(adminId);
  const { error } = await serviceClient.auth.admin.updateUserById(adminId, {
    password: tempPassword,
    user_metadata: {
      ...(existingAuth?.user?.user_metadata ?? {}),
      must_change_password: true,
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  await serviceClient
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", adminId);

  await recordAuditLog({
    actorId: auth.profile.id,
    action: "reset_taluk_admin_password",
    entityType: "taluk_admin",
    entityId: adminId,
    details: { fullName: target.full_name },
  });

  revalidatePath("/super-admin");
  revalidatePath("/super-admin/audit-log");
  return {
    ok: true,
    data: {
      message: "Temporary password generated.",
      tempPassword,
    },
  };
}
