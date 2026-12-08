import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { UsersTable, type CitizenUserRow } from "@/components/admin/UsersTable";
import { requireAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Citizens Directory – InfraTrack Admin",
  description: "Read-only list of registered citizens and their feedback activity.",
};

export default async function AdminUsersPage() {
  const { supabase } = await requireAdmin();

  const [profilesRes, feedbackUserIdsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, role, created_at")
      .eq("role", "citizen")
      .order("created_at", { ascending: false }),
    supabase.from("feedback").select("user_id"),
  ]);

  const loadError = profilesRes.error || feedbackUserIdsRes.error;

  const feedbackCounts = new Map<string, number>();
  for (const row of feedbackUserIdsRes.data ?? []) {
    feedbackCounts.set(row.user_id, (feedbackCounts.get(row.user_id) ?? 0) + 1);
  }

  const users: CitizenUserRow[] = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    full_name: p.full_name,
    phone: p.phone,
    role: p.role,
    created_at: p.created_at,
    feedbackCount: feedbackCounts.get(p.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
          Citizens Directory
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          View registered citizens and total feedback reports submitted per
          account.
        </p>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to load citizen accounts</p>
            <p className="mt-0.5">{loadError.message}</p>
          </div>
        </div>
      ) : (
        <UsersTable users={users} />
      )}
    </div>
  );
}
