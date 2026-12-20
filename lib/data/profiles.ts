import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRoleHomePath } from "@/lib/auth/guards";
import type { UserRole } from "@/types/domain";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  talukId: string | null;
  talukName: string | null;
  isSuperAdmin: boolean;
  mustChangePassword?: boolean;
  isActive?: boolean;
}

function normalizeRole(raw: unknown): UserRole {
  if (raw === "admin" || raw === "worker" || raw === "citizen") {
    return raw;
  }
  return "citizen";
}

export const getCurrentUserProfile = cache(
  async (): Promise<UserProfile | null> => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, full_name, phone, role, taluk_id, is_super_admin, taluks!profiles_taluk_id_fkey ( name )")
      .eq("id", user.id)
      .single();

    let fallbackProfile: {
      full_name?: string | null;
      phone?: string | null;
      role?: string | null;
      taluk_id?: string | null;
      is_super_admin?: boolean | null;
    } | null = null;

    if (error && !profile) {
      console.error("[Profiles:getCurrentUserProfile]", error.message);
      const fb = await supabase
        .from("profiles")
        .select("id, full_name, phone, role, taluk_id, is_super_admin")
        .eq("id", user.id)
        .single();
      fallbackProfile = fb.data;
    }

    const row = profile ?? fallbackProfile;
    const talukRel = (profile as { taluks?: { name?: string } | null } | null)?.taluks;

    return {
      id: user.id,
      email: user.email ?? "",
      fullName:
        row?.full_name ??
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "InfraTrack User"),
      phone: row?.phone ?? null,
      role: normalizeRole(row?.role),
      talukId:
        row && typeof row.taluk_id === "string"
          ? row.taluk_id
          : null,
      talukName: talukRel?.name ?? null,
      isSuperAdmin: Boolean(row?.is_super_admin),
      mustChangePassword: Boolean(user.user_metadata?.must_change_password),
      isActive: user.user_metadata?.is_active !== false,
    };
  }
);

/**
 * Server Component guard: redirects to /login if unauthenticated,
 * or to the user's own role home if their role is not allowed.
 */
export async function requirePageRole(
  allowedRoles: readonly UserRole[],
  currentPath = "/"
): Promise<UserProfile> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect(`/login?redirect=${encodeURIComponent(currentPath)}`);
  }
  if (!allowedRoles.includes(profile.role)) {
    redirect(getRoleHomePath(profile.role, profile.isSuperAdmin));
  }
  if (profile.isSuperAdmin && currentPath.startsWith("/admin")) {
    redirect("/super-admin");
  }
  return profile;
}

export async function requireSuperAdmin(
  currentPath = "/super-admin"
): Promise<UserProfile> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect(`/login?redirect=${encodeURIComponent(currentPath)}`);
  }
  if (profile.role !== "admin" || !profile.isSuperAdmin) {
    redirect(getRoleHomePath(profile.role, profile.isSuperAdmin));
  }
  return profile;
}

/**
 * Server Action guard: re-verifies auth + role on the server.
 */
export async function verifyActionRole(
  allowedRoles: readonly UserRole[]
): Promise<
  | { ok: true; profile: UserProfile }
  | { ok: false; error: string }
> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Authentication required. Please sign in." };
  }
  if (!allowedRoles.includes(profile.role)) {
    return {
      ok: false,
      error: "You do not have permission to perform this action.",
    };
  }
  return { ok: true, profile };
}

export async function updateOwnProfile(input: {
  userId: string;
  fullName: string;
  phone: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      phone: input.phone,
    })
    .eq("id", input.userId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
