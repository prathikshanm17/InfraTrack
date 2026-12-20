import { notFound } from "next/navigation";
import { ComplaintCitizenActions } from "@/components/citizen/ComplaintCitizenActions";
import { BeforeAfterGallery } from "@/components/shared/BeforeAfterGallery";
import { IssueMap } from "@/components/shared/IssueMap";
import { PageHeader } from "@/components/shared/PageHeader";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { SlaIndicator } from "@/components/shared/SlaIndicator";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatusStepper } from "@/components/shared/StatusStepper";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { WhoHasIt } from "@/components/shared/WhoHasIt";
import { getCitizenComplaintDetail } from "@/lib/data/complaints";
import { requirePageRole } from "@/lib/data/profiles";
import { CATEGORY_LABELS } from "@/lib/status";

export default async function CitizenComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requirePageRole(["citizen"], "/citizen/complaints");
  const { id } = await params;
  const complaint = await getCitizenComplaintDetail(id, profile.id);

  if (!complaint) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Citizen", href: "/citizen" },
          { label: "My complaints", href: "/citizen/complaints" },
          { label: complaint.code },
        ]}
        title={complaint.title}
        description={`${complaint.talukName ? `${complaint.talukName} taluk · ` : ""}${CATEGORY_LABELS[complaint.category]}: ${complaint.area}`}
      />

      <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
        <StatusStepper
          status={complaint.status}
          history={complaint.history}
          rejectionReason={complaint.rejectionReason}
        />
        <WhoHasIt
          status={complaint.status}
          viewerRole="citizen"
          workerName={complaint.assignedWorkerName}
          closedAt={complaint.closedAt}
          rejectionReason={complaint.rejectionReason}
        />
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12">
        {/* Left on desktop, second on mobile: Description, Photos with Lightbox, Location Map */}
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-7">
          <section className="space-y-2 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Issue description
            </h2>
            <p className="text-sm leading-6 text-foreground">
              {complaint.description}
            </p>
            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Reference ID</dt>
                <dd className="font-mono font-medium text-foreground">
                  {complaint.code}
                </dd>
              </div>
              {complaint.talukName ? (
                <div>
                  <dt className="text-muted-foreground">Current taluk</dt>
                  <dd className="font-medium text-foreground">
                    {complaint.talukName}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted-foreground">Coordinates</dt>
                <dd className="font-mono text-foreground">
                  {complaint.lat.toFixed(6)}, {complaint.lng.toFixed(6)}
                </dd>
              </div>
              {complaint.assetName ? (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Linked asset</dt>
                  <dd className="font-medium text-foreground">
                    {complaint.assetName}
                  </dd>
                </div>
              ) : null}
              {complaint.rejectionReason ? (
                <div className="col-span-2 rounded-[4px] border border-destructive/40 bg-destructive/10 p-2.5">
                  <dt className="font-semibold text-destructive">
                    Rejection reason
                  </dt>
                  <dd className="mt-0.5 text-foreground">
                    {complaint.rejectionReason}
                  </dd>
                </div>
              ) : null}
              {complaint.workNotes ? (
                <div className="col-span-2 rounded-[4px] border border-border bg-secondary/50 p-2.5">
                  <dt className="font-semibold text-foreground">
                    Field crew notes
                  </dt>
                  <dd className="mt-0.5 text-foreground">
                    {complaint.workNotes}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Site and repair photos
            </h2>
            <BeforeAfterGallery photos={complaint.photos} />
          </section>

          <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Location map
            </h2>
            <IssueMap
              heightClass="h-64"
              zoom={15}
              pins={[
                {
                  id: complaint.id,
                  code: complaint.code,
                  title: complaint.title,
                  category: complaint.category,
                  status: complaint.status,
                  priority: complaint.priority,
                  area: complaint.area,
                  lat: complaint.lat,
                  lng: complaint.lng,
                },
              ]}
            />
          </section>
        </div>

        {/* Right on desktop, first on mobile: Status, Priority, Assigned Worker, SLA, Actions, Timeline */}
        <div className="order-1 space-y-6 lg:order-2 lg:col-span-5">
          <section className="space-y-4 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Complaint summary
            </h2>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="mb-1 text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={complaint.status} />
                </dd>
              </div>
              <div>
                <dt className="mb-1 text-muted-foreground">Priority</dt>
                <dd>
                  <PriorityBadge priority={complaint.priority} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Assigned worker</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {complaint.assignedWorkerName ?? "Unassigned"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">SLA target</dt>
                <dd className="mt-0.5">
                  <SlaIndicator
                    dueAt={complaint.slaDueAt}
                    status={complaint.status}
                  />
                </dd>
              </div>
            </dl>
          </section>

          <ComplaintCitizenActions
            complaintId={complaint.id}
            status={complaint.status}
            existingRating={complaint.rating}
          />

          <section className="space-y-4 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Status timeline
            </h2>
            <StatusTimeline entries={complaint.history} />
          </section>
        </div>
      </div>
    </div>
  );
}
