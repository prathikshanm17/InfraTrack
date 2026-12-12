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

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, phone, role")
      .eq("id", user.id)
      .single();

    return {
      id: user.id,
      email: user.email ?? "",
      fullName:
        profile?.full_name ??
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "InfraTrack User"),
      phone: profile?.phone ?? null,
      role: normalizeRole(profile?.role),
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
    redirect(getRoleHomePath(profile.role));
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
