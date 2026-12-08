import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export interface CurrentUserSummary {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export async function getCurrentUserSummary(): Promise<CurrentUserSummary | null> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return null;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    return {
      id: user.id,
      email: user.email ?? "",
      fullName: profile?.full_name ?? user.email ?? "User",
      role: profile?.role === "admin" ? "admin" : "citizen",
    };
  } catch {
    return null;
  }
}
