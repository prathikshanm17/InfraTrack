import { ComplaintsSplitQueue } from "@/components/admin/ComplaintsSplitQueue";
import { SuperAdminTalukFilter } from "@/components/admin/SuperAdminTalukFilter";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAdminComplaints, listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ talukId?: string }>;
}) {
  const [profile, taluks, params] = await Promise.all([
    requirePageRole(["admin", "super_admin"], "/admin/complaints"),
    listActiveTaluks(),
    searchParams,
  ]);
  const filterTalukId = params.talukId ?? "all";
  const scope = {
    role: (profile.role === "super_admin" ? "super_admin" : "admin") as
      | "admin"
      | "super_admin",
    userId: profile.id,
    talukIds: profile.adminTalukIds,
    filterTalukId,
  };

  const [complaints, workers] = await Promise.all([
    listAdminComplaints(scope),
    listWorkers(scope),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Complaints Queue" },
        ]}
        title="Complaints Queue"
        count={complaints.length}
        description="Assign incoming citizen reports, transfer across taluks, review after photos, and close resolved issues."
      />
      {profile.role === "super_admin" ? (
        <SuperAdminTalukFilter taluks={taluks} value={filterTalukId} />
      ) : null}
      <ComplaintsSplitQueue
        complaints={complaints}
        workers={workers}
        taluks={taluks}
        isSuperAdmin={profile.role === "super_admin"}
        hasAssignedTaluks={
          profile.role === "super_admin" || profile.adminTalukIds.length > 0
        }
      />
    </div>
  );
}
