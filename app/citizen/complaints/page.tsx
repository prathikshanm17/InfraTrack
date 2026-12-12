import Link from "next/link";
import { Plus } from "lucide-react";
import { CitizenComplaintsTable } from "@/components/citizen/CitizenComplaintsTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { listCitizenComplaints } from "@/lib/data/complaints";
import { requirePageRole } from "@/lib/data/profiles";

export default async function CitizenComplaintsPage() {
  const profile = await requirePageRole(["citizen"], "/citizen/complaints");
  const complaints = await listCitizenComplaints(profile.id);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Citizen", href: "/citizen" },
          { label: "My Complaints" },
        ]}
        title="My Complaints"
        count={complaints.length}
        description="Inspect status updates, SLA targets, and before/after repair photos."
        action={
          <Button asChild size="sm">
            <Link href="/citizen/report">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Report Issue
            </Link>
          </Button>
        }
      />

      <CitizenComplaintsTable complaints={complaints} />
    </div>
  );
}
