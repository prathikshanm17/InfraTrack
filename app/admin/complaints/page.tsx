import { ComplaintsSplitQueue } from "@/components/admin/ComplaintsSplitQueue";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAdminComplaints, listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminComplaintsPage() {
  await requirePageRole(["admin"], "/admin/complaints");
  const [complaints, workers] = await Promise.all([
    listAdminComplaints(),
    listWorkers(),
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
        description="Verify incoming citizen reports, set priority and SLA due dates, and dispatch field workers."
      />
      <ComplaintsSplitQueue complaints={complaints} workers={workers} />
    </div>
  );
}
