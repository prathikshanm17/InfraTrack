import { ComplaintsSplitQueue } from "@/components/admin/ComplaintsSplitQueue";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  getEffectiveAdminTalukId,
  listAdminComplaints,
  listWorkers,
} from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listTaluks } from "@/lib/data/taluks";

export default async function AdminComplaintsPage() {
  const profile = await requirePageRole(["admin"], "/admin/complaints");
  const talukId = await getEffectiveAdminTalukId(profile);
  const [complaints, workers, taluks] = await Promise.all([
    listAdminComplaints(talukId),
    listWorkers(talukId),
    listTaluks(),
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
        description="Review incoming citizen reports, set priority and due dates, and assign field workers."
      />
      <ComplaintsSplitQueue
        complaints={complaints}
        workers={workers}
        taluks={taluks}
        isSuperAdmin={profile.isSuperAdmin}
      />
    </div>
  );
}
