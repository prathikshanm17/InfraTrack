"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import {
  adminCloseComplaintAction,
  adminReopenComplaintAction,
  assignWorkerAction,
  rejectComplaintAction,
  requestNewPhotoAction,
  sendBackToWorkerAction,
  transferComplaintAction,
  updateInternalNoteAction,
} from "@/app/admin/actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BeforeAfterGallery } from "@/components/shared/BeforeAfterGallery";
import { EmptyState } from "@/components/shared/EmptyState";
import { MapPicker } from "@/components/shared/MapPicker";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { SlaIndicator } from "@/components/shared/SlaIndicator";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatusStepper } from "@/components/shared/StatusStepper";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { WhoHasIt } from "@/components/shared/WhoHasIt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { detectTalukForCoordinates } from "@/lib/constants/taluks";
import { CATEGORY_LABELS, getAllowedTransitions } from "@/lib/status";
import { canInitiateTransfer } from "@/lib/transfer";
import { COMPLAINT_PRIORITIES } from "@/lib/validations/admin";
import type {
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  TalukRecord,
  WorkerOption,
} from "@/types/domain";

const LOCATION_CONFIDENCE_LABEL: Record<
  ComplaintDetail["locationStatus"],
  { label: string; variant: "primary" | "alert" | "default" }
> = {
  verified: { label: "Location verified", variant: "primary" },
  pin_adjusted: { label: "Pin adjusted (within 300 m)", variant: "default" },
  low_accuracy: { label: "Low GPS accuracy", variant: "alert" },
  photo_mismatch: { label: "Photo EXIF mismatch", variant: "alert" },
  outside_area: { label: "Outside service area", variant: "alert" },
  taluk_mismatch: { label: "Taluk mismatch", variant: "alert" },
  unverified: { label: "Manual unverified", variant: "default" },
};

function defaultSlaDate(): string {
  const dt = new Date(Date.now() + 48 * 3600 * 1000);
  return dt.toISOString().slice(0, 16);
}

export function ComplaintsSplitQueue({
  complaints,
  workers,
  taluks = [],
  isSuperAdmin = false,
}: {
  complaints: ComplaintDetail[];
  workers: WorkerOption[];
  taluks?: TalukRecord[];
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [ratingFilter, setRatingFilter] = React.useState<string>("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(
    complaints[0]?.id ?? null
  );
  const [mobileShowDetail, setMobileShowDetail] = React.useState(false);

  const queueCounts = React.useMemo(
    () => ({
      all: complaints.length,
      new_reports: complaints.filter(
        (c) => c.status === "pending" || c.status === "verified"
      ).length,
      assigned: complaints.filter((c) => c.status === "assigned").length,
      in_progress: complaints.filter((c) => c.status === "in_progress").length,
      awaiting_review: complaints.filter((c) => c.status === "completed").length,
      closed: complaints.filter((c) => c.status === "closed").length,
      rejected: complaints.filter((c) => c.status === "rejected").length,
      low_ratings: complaints.filter((c) => c.rating && c.rating.score <= 2)
        .length,
    }),
    [complaints]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return complaints.filter((c) => {
      if (
        statusFilter === "new_reports" &&
        c.status !== "pending" &&
        c.status !== "verified"
      )
        return false;
      if (statusFilter === "assigned" && c.status !== "assigned") return false;
      if (statusFilter === "in_progress" && c.status !== "in_progress")
        return false;
      if (statusFilter === "awaiting_review" && c.status !== "completed")
        return false;
      if (statusFilter === "closed" && c.status !== "closed") return false;
      if (statusFilter === "rejected" && c.status !== "rejected") return false;
      if (
        statusFilter === "low_ratings" &&
        (!c.rating || c.rating.score > 2)
      )
        return false;
      if (
        statusFilter !== "all" &&
        ![
          "new_reports",
          "assigned",
          "in_progress",
          "awaiting_review",
          "closed",
          "rejected",
          "low_ratings",
        ].includes(statusFilter) &&
        c.status !== statusFilter
      ) {
        return false;
      }
      if (
        ratingFilter === "rated" &&
        !c.rating
      ) {
        return false;
      }
      if (
        ratingFilter === "not_rated" &&
        (c.status !== "closed" || Boolean(c.rating))
      ) {
        return false;
      }
      if (
        ratingFilter === "low" &&
        (!c.rating || c.rating.score > 2)
      ) {
        return false;
      }
      if (
        q &&
        !c.code.toLowerCase().includes(q) &&
        !c.title.toLowerCase().includes(q) &&
        !c.area.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [complaints, query, statusFilter, ratingFilter]);

  const selected = React.useMemo(
    () => filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const [priority, setPriority] = React.useState<ComplaintPriority>("medium");
  const [slaDueAt, setSlaDueAt] = React.useState<string>(defaultSlaDate());
  const [workerId, setWorkerId] = React.useState<string>(workers[0]?.id ?? "");
  const [internalNote, setInternalNote] = React.useState("");
  const [rejectReason, setRejectReason] = React.useState("");
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [sendBackReason, setSendBackReason] = React.useState("");
  const [sendBackOpen, setSendBackOpen] = React.useState(false);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [transferToTalukId, setTransferToTalukId] = React.useState("");
  const [transferReason, setTransferReason] = React.useState("");
  const [suggestedTaluk, setSuggestedTaluk] = React.useState<TalukRecord | null>(
    null
  );
  const [pending, setPending] = React.useState(false);

  const otherTaluks = React.useMemo(
    () => taluks.filter((t) => t.isActive && t.id !== selected?.talukId),
    [taluks, selected?.talukId]
  );

  React.useEffect(() => {
    if (!selected) return;
    setPriority(selected.priority);
    setSlaDueAt(
      selected.slaDueAt
        ? new Date(selected.slaDueAt).toISOString().slice(0, 16)
        : defaultSlaDate()
    );
    const sameTalukWorkers = workers.filter(
      (w) =>
        w.isActive !== false &&
        (!selected.talukId || w.talukId === selected.talukId)
    );
    setWorkerId(
      selected.assignedWorkerId ?? sameTalukWorkers[0]?.id ?? ""
    );
    setInternalNote(selected.internalNote ?? "");
    setRejectReason("");
  }, [selected, workers]);

  if (complaints.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No complaints in queue"
        description="Citizen reports will appear here for review and worker assignment."
      />
    );
  }

  const allowed = selected
    ? getAllowedTransitions(selected.status, "admin")
    : [];
  const canReject = allowed.some((r) => r.to === "rejected");
  const canAssign = allowed.some((r) => r.to === "assigned");
  const canClose = allowed.some((r) => r.to === "closed");
  const canSendBack = allowed.some((r) => r.to === "in_progress");

  const transferEligibility = selected
    ? canInitiateTransfer({
        callerRole: "admin",
        isSuperAdmin,
        callerTalukId: selected.talukId ?? null,
        complaintTalukId: selected.talukId ?? null,
        complaintTalukName: selected.talukName ?? null,
        status: selected.status,
        transferCount: selected.transferCount ?? 0,
      })
    : { allowed: false, reason: undefined };

  function openTransferDialogFor(item: ComplaintDetail) {
    setSelectedId(item.id);
    setMobileShowDetail(true);
    const available = taluks.filter((t) => t.isActive && t.id !== item.talukId);
    const detected = detectTalukForCoordinates(item.lat, item.lng);
    const match = detected
      ? available.find((t) => t.slug === detected.slug) ?? null
      : null;
    setSuggestedTaluk(match);
    setTransferToTalukId(match?.id ?? available[0]?.id ?? "");
    setTransferReason("");
    setTransferOpen(true);
  }

  async function handleAssign() {
    if (!selected) return;
    if (!workerId) {
      toast.error("Select a worker first.");
      return;
    }
    setPending(true);
    const res = await assignWorkerAction({
      complaintId: selected.id,
      workerId,
      priority,
      slaDueAt,
      internalNote,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleReject() {
    if (!selected) return;
    setPending(true);
    const res = await rejectComplaintAction({
      complaintId: selected.id,
      reason: rejectReason,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setRejectOpen(false);
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleClose() {
    if (!selected) return;
    setPending(true);
    const res = await adminCloseComplaintAction(selected.id);
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleSaveNote() {
    if (!selected) return;
    setPending(true);
    const res = await updateInternalNoteAction({
      complaintId: selected.id,
      internalNote,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleSendBack() {
    if (!selected) return;
    setPending(true);
    const res = await sendBackToWorkerAction({
      complaintId: selected.id,
      reason: sendBackReason,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setSendBackOpen(false);
    setSendBackReason("");
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleRequestPhoto() {
    if (!selected) return;
    setPending(true);
    const res = await requestNewPhotoAction(selected.id);
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleReopenLowRating(forReassign = false) {
    if (!selected) return;
    setPending(true);
    const res = await adminReopenComplaintAction(
      selected.id,
      forReassign
        ? "Reopened by administrator for worker reassignment after low rating."
        : "Reopened by administrator after low citizen rating."
    );
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      forReassign
        ? `${selected.code} reopened. Select a worker above to reassign.`
        : res.data.message
    );
    router.refresh();
  }

  async function handleTransfer() {
    if (!selected) return;
    setPending(true);
    const res = await transferComplaintAction({
      complaintId: selected.id,
      toTalukId: transferToTalukId,
      reason: transferReason,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setTransferOpen(false);
    setTransferReason("");
    toast.success(res.data.message);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Queue Tabs with Live Counts */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { key: "new_reports", label: "New reports" },
            { key: "assigned", label: "Assigned" },
            { key: "in_progress", label: "In progress" },
            { key: "awaiting_review", label: "Awaiting review" },
            { key: "closed", label: "Closed" },
            { key: "rejected", label: "Rejected" },
            { key: "low_ratings", label: "Low ratings" },
            { key: "all", label: "All" },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`min-h-[40px] rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary/60"
              }`}
            >
              {tab.label} ({queueCounts[tab.key]})
            </button>
          );
        })}
      </div>

      {/* Sticky Filter Bar */}
      <div className="sticky top-14 z-20 flex flex-col gap-3 rounded-[4px] border border-border bg-card p-3 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search ID, title, or ward..."
          aria-label="Search complaints"
          className="sm:max-w-xs"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {(
              [
                "pending",
                "verified",
                "assigned",
                "in_progress",
                "completed",
                "closed",
                "rejected",
              ] as ComplaintStatus[]
            ).map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={ratingFilter} onValueChange={setRatingFilter}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by rating">
            <SelectValue placeholder="All ratings" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All ratings</SelectItem>
            <SelectItem value="rated">Rated</SelectItem>
            <SelectItem value="not_rated">Not rated yet</SelectItem>
            <SelectItem value="low">Low ratings (1-2)</SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {filtered.length} matching
        </span>
      </div>

      {/* Split Pane (on <lg: list screen or detail screen with Back button) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: List */}
        <div
          className={`max-h-[680px] divide-y divide-border overflow-y-auto rounded-[4px] border border-border bg-card lg:col-span-5 lg:block ${
            mobileShowDetail ? "hidden" : "block"
          }`}
        >
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              No complaints match your filter.
            </p>
          ) : (
            filtered.map((item) => {
              const itemCanTransfer = canInitiateTransfer({
                callerRole: "admin",
                isSuperAdmin,
                callerTalukId: item.talukId ?? null,
                complaintTalukId: item.talukId ?? null,
                complaintTalukName: item.talukName ?? null,
                status: item.status,
                transferCount: item.transferCount ?? 0,
              }).allowed;

              return (
                <div
                  key={item.id}
                  className={`px-4 py-3 transition-colors duration-[120ms] hover:bg-secondary/50 ${
                    selected?.id === item.id ? "bg-primary/5" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setMobileShowDetail(true);
                    }}
                    className="block min-h-[44px] w-full space-y-1.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {item.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(item.transferCount ?? 0) > 0 ? (
                          <Badge variant="default">Transferred</Badge>
                        ) : null}
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {item.talukName ? `${item.talukName}: ` : ""}
                        {CATEGORY_LABELS[item.category]}: {item.area}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.locationStatus !== "taluk_mismatch" ? (
                          <Badge
                            variant={
                              LOCATION_CONFIDENCE_LABEL[item.locationStatus]
                                .variant
                            }
                          >
                            {
                              LOCATION_CONFIDENCE_LABEL[item.locationStatus]
                                .label
                            }
                          </Badge>
                        ) : null}
                        {item.rating ? (
                          <Badge
                            variant={
                              item.rating.score <= 2 ? "alert" : "default"
                            }
                          >
                            {item.rating.score <= 2
                              ? `Low rating (${item.rating.score} of 5)`
                              : `${item.rating.score} of 5`}
                          </Badge>
                        ) : item.status === "closed" ? (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            Not rated yet
                          </span>
                        ) : null}
                        <PriorityBadge priority={item.priority} />
                        <SlaIndicator
                          dueAt={item.slaDueAt}
                          status={item.status}
                        />
                      </div>
                    </div>
                  </button>
                  {item.locationStatus === "taluk_mismatch" ? (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {itemCanTransfer && taluks.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => openTransferDialogFor(item)}
                          className="inline-flex min-h-[32px] items-center rounded-[4px] border border-alert/40 bg-alert/10 px-2 py-0.5 text-xs font-medium text-alert hover:bg-alert/20"
                        >
                          Taluk mismatch: Transfer
                        </button>
                      ) : (
                        <Badge variant="alert">Taluk mismatch</Badge>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Right: Detail & Triage Controls */}
        <div
          className={`lg:col-span-7 lg:block ${
            mobileShowDetail ? "block" : "hidden"
          }`}
        >
          {selected ? (
            <div className="space-y-5 rounded-[4px] border border-border bg-card p-4 sm:p-5">
              <div className="lg:hidden">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMobileShowDetail(false)}
                  className="w-full justify-start"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                  Back to queue
                </Button>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {selected.code}, Reported by {selected.citizenName}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-foreground">
                    {selected.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {CATEGORY_LABELS[selected.category]}: {selected.area},{" "}
                    <span className="font-mono">
                      {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(selected.transferCount ?? 0) > 0 ? (
                    <Badge variant="default">
                      {selected.transferredFromTalukName
                        ? `Transferred from ${selected.transferredFromTalukName}`
                        : "Transferred"}
                    </Badge>
                  ) : null}
                  <StatusBadge status={selected.status} />
                  <PriorityBadge priority={selected.priority} />
                </div>
              </div>

              <p className="text-sm leading-6 text-foreground">
                {selected.description}
              </p>

              {/* Location confidence + Accuracy/EXIF map */}
              <div className="space-y-3 rounded-[4px] border border-border bg-secondary/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Location confidence
                  </span>
                  {selected.locationStatus === "taluk_mismatch" &&
                  transferEligibility.allowed &&
                  otherTaluks.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => openTransferDialogFor(selected)}
                      className="inline-flex min-h-[32px] items-center rounded-[4px] border border-alert/40 bg-alert/10 px-2.5 py-0.5 text-xs font-medium text-alert hover:bg-alert/20"
                    >
                      Taluk mismatch: Transfer report
                    </button>
                  ) : (
                    <Badge
                      variant={
                        LOCATION_CONFIDENCE_LABEL[selected.locationStatus].variant
                      }
                    >
                      {LOCATION_CONFIDENCE_LABEL[selected.locationStatus].label}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-foreground">
                  {selected.locationConfidenceReason ??
                    `Source: ${selected.locationSource.toUpperCase()}`}
                </p>
                {selected.ipRegionFlag ? (
                  <p className="text-xs font-medium text-destructive">
                    {selected.ipRegionFlag}
                  </p>
                ) : null}
                {selected.exifLat !== null && selected.exifLng !== null ? (
                  <p className="font-mono text-xs text-muted-foreground">
                    Photo EXIF GPS: {selected.exifLat.toFixed(6)},{" "}
                    {selected.exifLng.toFixed(6)} (orange marker)
                  </p>
                ) : null}
                <MapPicker
                  lat={selected.lat}
                  lng={selected.lng}
                  accuracyMeters={selected.accuracyMeters}
                  exifLat={selected.exifLat}
                  exifLng={selected.exifLng}
                  interactive={false}
                  heightClass="h-52"
                />
              </div>

              {/* Triage Controls */}
              <div className="space-y-4 rounded-[4px] border border-border bg-secondary/40 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Review and assign
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="triage-priority">Priority</Label>
                    <Select
                      value={priority}
                      onValueChange={(v) => setPriority(v as ComplaintPriority)}
                    >
                      <SelectTrigger id="triage-priority">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COMPLAINT_PRIORITIES.map((p) => (
                          <SelectItem key={p} value={p} className="capitalize">
                            {p}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="triage-sla">SLA Due Date</Label>
                    <Input
                      id="triage-sla"
                      type="datetime-local"
                      value={slaDueAt}
                      onChange={(e) => setSlaDueAt(e.target.value)}
                    />
                  </div>
                </div>

                {canAssign ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="triage-worker">
                      Assign Field Worker
                      {selected.talukName ? ` (${selected.talukName})` : ""}
                    </Label>
                    {(() => {
                      const activeTalukWorkers = workers.filter(
                        (w) =>
                          w.isActive !== false &&
                          (!selected.talukId || w.talukId === selected.talukId)
                      );
                      if (activeTalukWorkers.length === 0) {
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-card p-3 text-xs text-muted-foreground">
                            <span>
                              No active workers in{" "}
                              {selected.talukName ?? "this taluk"} yet.
                            </span>
                            <Link
                              href="/admin/workers"
                              className="font-medium text-primary hover:underline"
                            >
                              Add worker
                            </Link>
                          </div>
                        );
                      }
                      return (
                        <Select value={workerId} onValueChange={setWorkerId}>
                          <SelectTrigger id="triage-worker">
                            <SelectValue placeholder="Select worker" />
                          </SelectTrigger>
                          <SelectContent>
                            {activeTalukWorkers.map((w) => (
                              <SelectItem key={w.id} value={w.id}>
                                {w.fullName} ({w.activeTasks} open)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      );
                    })()}
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="triage-note">Internal Note</Label>
                  <div className="flex gap-2">
                    <Textarea
                      id="triage-note"
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                      rows={2}
                      placeholder="Admin-only notes..."
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleSaveNote}
                    disabled={pending}
                  >
                    Save Note
                  </Button>
                </div>

                <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:flex-wrap">
                  {canAssign ? (
                    <Button onClick={handleAssign} disabled={pending} className="w-full sm:w-auto">
                      {selected.status === "assigned"
                        ? "Reassign worker"
                        : "Assign worker"}
                    </Button>
                  ) : null}
                  {canClose ? (
                    <Button onClick={handleClose} disabled={pending} className="w-full sm:w-auto">
                      Close issue
                    </Button>
                  ) : null}
                  {canSendBack ? (
                    <Button
                      variant="outline"
                      onClick={() => setSendBackOpen(true)}
                      disabled={pending}
                      className="w-full sm:w-auto"
                    >
                      Send back to worker
                    </Button>
                  ) : null}
                  {canReject ? (
                    <Button
                      variant="destructive"
                      onClick={() => setRejectOpen(true)}
                      disabled={pending}
                      className="w-full sm:w-auto"
                    >
                      Reject issue
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRequestPhoto}
                    disabled={pending}
                    className="w-full sm:w-auto"
                  >
                    Request new photo
                  </Button>
                  {otherTaluks.length > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openTransferDialogFor(selected)}
                      disabled={pending || !transferEligibility.allowed}
                      className="w-full sm:w-auto"
                    >
                      Transfer to another taluk
                    </Button>
                  ) : null}
                </div>
                {!transferEligibility.allowed &&
                transferEligibility.reason &&
                selected.status !== "closed" ? (
                  <p className="text-xs text-muted-foreground">
                    {transferEligibility.reason}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <StatusStepper
                  status={selected.status}
                  history={selected.history}
                  rejectionReason={selected.rejectionReason}
                />
                <WhoHasIt
                  status={selected.status}
                  viewerRole="admin"
                  workerName={selected.assignedWorkerName}
                  closedAt={selected.closedAt}
                  rejectionReason={selected.rejectionReason}
                />
              </div>

              {selected.workNotes ? (
                <div className="rounded-[4px] border border-border bg-secondary/40 p-3 text-xs">
                  <p className="font-semibold text-foreground">Worker Completion Note</p>
                  <p className="mt-1 text-foreground">{selected.workNotes}</p>
                </div>
              ) : null}

              {selected.rating || selected.status === "closed" ? (
                <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">
                      Citizen Rating
                    </p>
                    {selected.rating ? (
                      <div className="flex items-center gap-1.5">
                        {selected.rating.score <= 2 ? (
                          <Badge variant="alert">Low rating</Badge>
                        ) : null}
                        <span className="font-mono font-semibold text-foreground">
                          Rated {selected.rating.score} of 5
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">
                        Not rated yet
                      </span>
                    )}
                  </div>
                  {selected.rating ? (
                    <>
                      {selected.rating.comment ? (
                        <p className="text-foreground">
                          {selected.rating.comment}
                        </p>
                      ) : null}
                      <p className="font-mono text-[11px] text-muted-foreground">
                        By {selected.citizenName} on{" "}
                        {new Date(selected.rating.createdAt).toLocaleDateString(
                          "en-IN",
                          { day: "numeric", month: "short", year: "numeric" }
                        )}
                      </p>
                      {selected.rating.score <= 2 &&
                      selected.status === "closed" ? (
                        <div className="flex flex-wrap gap-2 pt-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleReopenLowRating(false)}
                            disabled={pending}
                          >
                            Reopen
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleReopenLowRating(true)}
                            disabled={pending}
                          >
                            Reassign worker
                          </Button>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Before and After Photos
                </h3>
                <BeforeAfterGallery photos={selected.photos} />
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Status Timeline
                </h3>
                <StatusTimeline entries={selected.history} />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {selected?.code ?? "complaint"}?</DialogTitle>
            <DialogDescription>
              Provide a clear reason so the citizen understands why this report
              was rejected.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reject-reason-box">
              Rejection reason (min 8 characters)
            </Label>
            <Textarea
              id="reject-reason-box"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="Duplicate report or outside municipal jurisdiction..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleReject}
              disabled={pending}
            >
              {pending ? "Rejecting..." : "Reject Issue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sendBackOpen} onOpenChange={setSendBackOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Send {selected?.code ?? "task"} back to worker?
            </DialogTitle>
            <DialogDescription>
              Explain what needs to be corrected. The worker will see this
              reason and the task will return to In progress.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="send-back-reason-box">
              Reason (required, min 8 characters)
            </Label>
            <Textarea
              id="send-back-reason-box"
              value={sendBackReason}
              onChange={(e) => setSendBackReason(e.target.value)}
              rows={3}
              placeholder="After photo is unclear or repair is incomplete..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSendBackOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSendBack}
              disabled={pending}
            >
              {pending ? "Sending back..." : "Send back to worker"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Transfer {selected?.code ?? "report"} to another taluk
            </DialogTitle>
            <DialogDescription>
              Move this report from {selected?.talukName ?? "its current taluk"}{" "}
              to the correct taluk admin queue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {suggestedTaluk ? (
              <div className="rounded-[4px] border border-primary/40 bg-primary/5 px-3 py-2 text-xs text-foreground">
                The location is inside {suggestedTaluk.name} taluk.
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="transfer-taluk-select">Destination taluk</Label>
              <Select
                value={transferToTalukId}
                onValueChange={setTransferToTalukId}
              >
                <SelectTrigger id="transfer-taluk-select">
                  <SelectValue placeholder="Select destination taluk" />
                </SelectTrigger>
                <SelectContent>
                  {otherTaluks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="transfer-reason-box">
                Reason for transfer (min 10 characters)
              </Label>
              <Textarea
                id="transfer-reason-box"
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                rows={3}
                placeholder="GPS coordinates and street landmark are within the destination taluk boundary."
              />
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
              Admin of{" "}
              {otherTaluks.find((t) => t.id === transferToTalukId)?.name ??
                "the destination taluk"}{" "}
              will be notified. The assigned worker, if any, will be removed.
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTransferOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleTransfer}
              disabled={
                pending ||
                !transferToTalukId ||
                transferReason.trim().length < 10
              }
            >
              {pending ? "Transferring..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
