import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { BeforeAfterGallery } from "@/components/shared/BeforeAfterGallery";
import { IssueMap } from "@/components/shared/IssueMap";
import { PageHeader } from "@/components/shared/PageHeader";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { SlaIndicator } from "@/components/shared/SlaIndicator";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatusStepper } from "@/components/shared/StatusStepper";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { WhoHasIt } from "@/components/shared/WhoHasIt";
import { Button } from "@/components/ui/button";
import { WorkerTaskActions } from "@/components/worker/WorkerTaskActions";
import { requirePageRole } from "@/lib/data/profiles";
import { getWorkerTaskDetail } from "@/lib/data/worker";
import { CATEGORY_LABELS } from "@/lib/status";

export default async function WorkerTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requirePageRole(["worker"], "/worker");
  const { id } = await params;
  const task = await getWorkerTaskDetail(id, profile.id);

  if (!task) {
    notFound();
  }

  const afterCount = task.photos.filter((p) => p.kind === "after").length;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${task.lat},${task.lng}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Worker", href: "/worker" },
          { label: task.code },
        ]}
        title={task.title}
        description={`${task.talukName ? `${task.talukName} taluk · ` : ""}${CATEGORY_LABELS[task.category]}: ${task.area}`}
      />

      <div className="space-y-3 rounded-[4px] border border-border bg-card p-4">
        <StatusStepper
          status={task.status}
          history={task.history}
          rejectionReason={task.rejectionReason}
        />
        <WhoHasIt
          status={task.status}
          viewerRole="worker"
          workerName={task.assignedWorkerName}
          closedAt={task.closedAt}
          rejectionReason={task.rejectionReason}
        />
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12">
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-7">
          <section className="space-y-2 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Work order details
            </h2>
            <p className="text-sm leading-6 text-foreground">
              {task.description}
            </p>
            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Reported by</dt>
                <dd className="font-medium text-foreground">
                  {task.citizenName}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Coordinates</dt>
                <dd className="font-mono text-foreground">
                  {task.lat.toFixed(6)}, {task.lng.toFixed(6)}
                </dd>
              </div>
              {task.assetName ? (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Linked asset</dt>
                  <dd className="font-medium text-foreground">
                    {task.assetName}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Site, before, and after photos
            </h2>
            <BeforeAfterGallery photos={task.photos} />
          </section>

          <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                Location map
              </h2>
              <Button asChild variant="outline" size="sm" className="min-h-[44px]">
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
                  Open in Maps
                </a>
              </Button>
            </div>
            <IssueMap
              heightClass="h-64"
              zoom={15}
              pins={[
                {
                  id: task.id,
                  code: task.code,
                  title: task.title,
                  category: task.category,
                  status: task.status,
                  priority: task.priority,
                  area: task.area,
                  lat: task.lat,
                  lng: task.lng,
                },
              ]}
            />
          </section>

          <WorkerTaskActions
            complaintId={task.id}
            status={task.status}
            initialWorkNotes={task.workNotes}
            existingAfterCount={afterCount}
          />
        </div>

        <div className="order-1 space-y-6 lg:order-2 lg:col-span-5">
          <section className="space-y-4 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Task summary
            </h2>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="mb-1 text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={task.status} />
                </dd>
              </div>
              <div>
                <dt className="mb-1 text-muted-foreground">Priority</dt>
                <dd>
                  <PriorityBadge priority={task.priority} />
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">SLA target</dt>
                <dd className="mt-0.5">
                  <SlaIndicator dueAt={task.slaDueAt} status={task.status} />
                </dd>
              </div>
            </dl>
          </section>

          {task.rating ? (
            <section className="space-y-2 rounded-[4px] border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  Citizen feedback
                </h2>
                <span className="font-mono text-xs font-semibold text-foreground">
                  {task.rating.score} of 5
                </span>
              </div>
              {task.rating.comment ? (
                <p className="text-sm text-foreground">{task.rating.comment}</p>
              ) : null}
              <p className="font-mono text-xs text-muted-foreground">
                Rated on{" "}
                {new Date(task.rating.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </section>
          ) : null}

          <section className="space-y-4 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Status timeline
            </h2>
            <StatusTimeline entries={task.history} />
          </section>
        </div>
      </div>
    </div>
  );
}
