import "server-only";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { AuditLogEntry, TalukAdminRecord } from "@/types/domain";

export async function listSuperAdminTalukAdmins(): Promise<TalukAdminRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, phone, taluk_id, taluks!profiles_taluk_id_fkey ( name ), is_active, must_change_password, created_at"
    )
    .eq("role", "admin")
    .eq("is_super_admin", false)
    .order("created_at", { ascending: false });

  const emailById = new Map<string, string>();
  const serviceClient = createServiceClient();
  if (serviceClient && (data?.length ?? 0) > 0) {
    const { data: authUsers } = await serviceClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    for (const u of authUsers?.users ?? []) {
      if (u.id && u.email) {
        emailById.set(u.id, u.email);
      }
    }
  }

  return (data ?? []).map((u) => {
    const talukRel = u.taluks as { name?: string } | null;
    const id = String(u.id);
    return {
      id,
      fullName: String(u.full_name),
      email: emailById.get(id),
      phone: typeof u.phone === "string" ? u.phone : null,
      talukId: typeof u.taluk_id === "string" ? u.taluk_id : null,
      talukName: talukRel?.name ?? null,
      isActive: u.is_active !== false,
      mustChangePassword: Boolean(u.must_change_password),
      createdAt: String(u.created_at),
    };
  });
}

export async function listSuperAdminAuditLogs(): Promise<AuditLogEntry[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_log")
    .select("id, action, entity_type, entity_id, details, created_at, profiles ( full_name )")
    .eq("entity_type", "taluk_admin")
    .order("created_at", { ascending: false })
    .limit(100);

  return (data ?? []).map((row) => {
    const actor = row.profiles as { full_name?: string } | null;
    return {
      id: String(row.id),
      actorName: actor?.full_name ?? "Super Admin",
      action: String(row.action),
      entityType: String(row.entity_type),
      entityId: String(row.entity_id),
      details: row.details ? JSON.stringify(row.details) : null,
      createdAt: String(row.created_at),
    };
  });
}
