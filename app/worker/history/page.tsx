import { PageHeader } from "@/components/shared/PageHeader";
import { WorkerTasksTable } from "@/components/worker/WorkerTasksTable";
import { requirePageRole } from "@/lib/data/profiles";
import { listWorkerTasks } from "@/lib/data/worker";

export default async function WorkerHistoryPage() {
  const profile = await requirePageRole(["worker"], "/worker/history");
  const allTasks = await listWorkerTasks(profile.id);
  const completedTasks = allTasks.filter(
    (t) => t.status === "completed" || t.status === "closed"
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Worker", href: "/worker" },
          { label: "Work History" },
        ]}
        title="Completed Work History"
        count={completedTasks.length}
        description="Repairs you have completed and submitted with after photos."
      />
      <WorkerTasksTable
        tasks={completedTasks}
        emptyTitle="No completed tasks yet"
        emptyDescription="Tasks you mark as completed will appear in your history."
      />
    </div>
  );
}
