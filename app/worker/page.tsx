import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { WorkerTasksTable } from "@/components/worker/WorkerTasksTable";
import { requirePageRole } from "@/lib/data/profiles";
import { listWorkerTasks } from "@/lib/data/worker";

export default async function WorkerTasksPage() {
  const profile = await requirePageRole(["worker"], "/worker");
  const allTasks = await listWorkerTasks(profile.id);

  const nowMs = Date.now();
  const assignedTasks = allTasks.filter((t) => t.status === "assigned");
  const inProgressTasks = allTasks.filter((t) => t.status === "in_progress");
  const completedCount = allTasks.filter(
    (t) => t.status === "completed" || t.status === "closed"
  ).length;

  // Sort all tasks so overdue SLA tasks appear first, then earliest due date
  const sortedTasks = [...allTasks].sort((a, b) => {
    const aDue = a.slaDueAt ? new Date(a.slaDueAt).getTime() : Infinity;
    const bDue = b.slaDueAt ? new Date(b.slaDueAt).getTime() : Infinity;
    const aActive = a.status === "assigned" || a.status === "in_progress";
    const bActive = b.status === "assigned" || b.status === "in_progress";
    const aOverdue = aActive && aDue < nowMs ? 0 : 1;
    const bOverdue = bActive && bDue < nowMs ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    return aDue - bDue;
  });

  const activeTasks = sortedTasks.filter(
    (t) => t.status === "assigned" || t.status === "in_progress"
  );

  const overdueCount = activeTasks.filter(
    (t) => t.slaDueAt && new Date(t.slaDueAt).getTime() < nowMs
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Worker" }, { label: "My tasks" }]}
        title="Assigned field tasks"
        count={activeTasks.length}
        description={`Crew member: ${profile.fullName}. Overdue tasks are listed first.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Assigned" value={assignedTasks.length} />
        <StatCard label="In progress" value={inProgressTasks.length} />
        <StatCard
          label="Overdue SLA"
          value={overdueCount}
          trendTone={overdueCount > 0 ? "alert" : "neutral"}
        />
        <StatCard
          label="Completed"
          value={completedCount}
          trendTone="positive"
        />
      </div>

      <WorkerTasksTable tasks={sortedTasks} showTabs />
    </div>
  );
}
