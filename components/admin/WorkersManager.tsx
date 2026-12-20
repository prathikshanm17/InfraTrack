"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Plus, UserCheck, UserX, Wrench } from "lucide-react";
import { toast } from "sonner";
import {
  createWorkerAction,
  moveWorkerTalukAction,
  resetWorkerPasswordAction,
  toggleWorkerActiveAction,
} from "@/app/admin/actions";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_LABELS } from "@/lib/status";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";
import type { AssetCategory, TalukRecord, WorkerOption } from "@/types/domain";

export function WorkersManager({
  workers,
  talukName = null,
  isSuperAdmin = false,
  taluks = [],
}: {
  workers: WorkerOption[];
  talukName?: string | null;
  isSuperAdmin?: boolean;
  taluks?: TalukRecord[];
}) {
  const router = useRouter();
  const [showInactive, setShowInactive] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [talukId, setTalukId] = React.useState(taluks[0]?.id ?? "");
  const [assignedArea, setAssignedArea] = React.useState("");
  const [assignedCategories, setAssignedCategories] = React.useState<
    AssetCategory[]
  >([]);
  const [pending, setPending] = React.useState(false);
  const [busyWorkerId, setBusyWorkerId] = React.useState<string | null>(null);

  const [credentialModal, setCredentialModal] = React.useState<{
    title: string;
    email?: string;
    tempPassword: string;
  } | null>(null);

  function toggleCategory(cat: AssetCategory) {
    setAssignedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await createWorkerAction({
      fullName,
      email,
      phone,
      assignedCategories,
      assignedArea,
      ...(isSuperAdmin && talukId ? { talukId } : {}),
    });
    setPending(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(res.data.message);
    setOpen(false);
    setFullName("");
    setEmail("");
    setPhone("");
    setAssignedArea("");
    setAssignedCategories([]);
    setCredentialModal({
      title: `Worker account ready for ${res.data.fullName}`,
      email: res.data.email,
      tempPassword: res.data.tempPassword,
    });
    router.refresh();
  }

  async function handleResetPassword(worker: WorkerOption) {
    setBusyWorkerId(worker.id);
    const res = await resetWorkerPasswordAction(worker.id);
    setBusyWorkerId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(res.data.message);
    setCredentialModal({
      title: `New temporary password for ${worker.fullName}`,
      tempPassword: res.data.tempPassword,
    });
    router.refresh();
  }

  async function handleToggleActive(worker: WorkerOption) {
    const nextActive = worker.isActive === false;
    setBusyWorkerId(worker.id);
    const res = await toggleWorkerActiveAction(worker.id, nextActive);
    setBusyWorkerId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(res.data.message);
    router.refresh();
  }

  async function handleMoveTaluk(workerId: string, nextTalukId: string) {
    setBusyWorkerId(workerId);
    const res = await moveWorkerTalukAction({ workerId, talukId: nextTalukId });
    setBusyWorkerId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function copyPassword(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Temporary password copied");
    } catch {
      toast.error("Copy failed. Select and copy manually.");
    }
  }

  const columns: DataTableColumn<WorkerOption>[] = [
    {
      key: "name",
      header: "Worker",
      sortValue: (w) => w.fullName,
      render: (w) => (
        <div className="space-y-0.5">
          <span className="font-medium text-foreground">{w.fullName}</span>
          {w.talukName ? (
            <p className="text-xs font-medium text-primary">{w.talukName} taluk</p>
          ) : null}
          {w.assignedArea ? (
            <p className="text-xs text-muted-foreground">{w.assignedArea}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (w) => (
        <span className="font-mono text-xs text-muted-foreground">
          {w.phone ?? "Not provided"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (w) => (w.isActive === false ? 1 : 0),
      render: (w) => (
        <Badge variant={w.isActive === false ? "default" : "primary"}>
          {w.isActive === false ? "Inactive" : "Active"}
        </Badge>
      ),
    },
    {
      key: "activeTasks",
      header: "Open Tasks",
      sortValue: (w) => w.activeTasks,
      render: (w) => (
        <span className="font-mono text-xs font-medium">{w.activeTasks}</span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (w) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {isSuperAdmin && taluks.length > 0 ? (
            <Select
              value={w.talukId ?? ""}
              onValueChange={(val) => void handleMoveTaluk(w.id, val)}
              disabled={busyWorkerId === w.id}
            >
              <SelectTrigger className="h-9 w-36 text-xs" aria-label={`Move ${w.fullName} taluk`}>
                <SelectValue placeholder="Move taluk" />
              </SelectTrigger>
              <SelectContent>
                {taluks.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyWorkerId === w.id}
            onClick={() => void handleResetPassword(w)}
            className="min-h-[36px]"
          >
            <KeyRound className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
            Reset password
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyWorkerId === w.id}
            onClick={() => void handleToggleActive(w)}
            className="min-h-[36px]"
          >
            {w.isActive === false ? (
              <>
                <UserCheck className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
                Activate
              </>
            ) : (
              <>
                <UserX className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
                Deactivate
              </>
            )}
          </Button>
        </div>
      ),
    },
  ];

  const visibleWorkers = React.useMemo(
    () => (showInactive ? workers : workers.filter((w) => w.isActive !== false)),
    [workers, showInactive]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="h-4 w-4 rounded-[4px] border border-border accent-primary"
          />
          Show inactive workers
        </label>
        <Button size="sm" onClick={() => setOpen(true)} className="min-h-[44px]">
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Add worker
        </Button>
      </div>

      <DataTable
        data={visibleWorkers}
        columns={columns}
        getRowId={(w) => w.id}
        searchPlaceholder="Search workers by name or phone..."
        filterFn={(w, q) =>
          w.fullName.toLowerCase().includes(q) ||
          (w.phone ?? "").toLowerCase().includes(q)
        }
        emptyState={
          <EmptyState
            icon={Wrench}
            title={`No workers in ${talukName ?? "this taluk"} yet`}
            description="Add a field worker so complaints in your taluk can be assigned."
            actionLabel="Add worker"
            onAction={() => setOpen(true)}
          />
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Field Worker</DialogTitle>
            <DialogDescription>
              Creates a confirmed worker account with a generated one-time
              temporary password. The worker must change it on first sign-in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="w-name">Full Name</Label>
              <Input
                id="w-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Manjunath K"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="w-email">Email</Label>
              <Input
                id="w-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="worker@domain.com"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="w-phone">Phone Number</Label>
              <Input
                id="w-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 00000 00000"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="w-area">Assigned Area / Ward (optional)</Label>
              <Input
                id="w-area"
                value={assignedArea}
                onChange={(e) => setAssignedArea(e.target.value)}
                placeholder="Ward or locality"
              />
            </div>
            {isSuperAdmin && taluks.length > 0 ? (
              <div className="space-y-1">
                <Label htmlFor="w-taluk">Taluk</Label>
                <Select value={talukId} onValueChange={setTalukId}>
                  <SelectTrigger id="w-taluk">
                    <SelectValue placeholder="Select taluk" />
                  </SelectTrigger>
                  <SelectContent>
                    {taluks.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label>Assigned Categories (optional)</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {ASSET_CATEGORIES.map((cat) => {
                  const checked = assignedCategories.includes(cat);
                  return (
                    <label
                      key={cat}
                      className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[4px] border border-border px-2.5 py-1.5 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>{CATEGORY_LABELS[cat]}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating..." : "Create Worker"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(credentialModal)}
        onOpenChange={(next) => {
          if (!next) setCredentialModal(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{credentialModal?.title}</DialogTitle>
            <DialogDescription>
              Copy this temporary password now. It is shown only once, and the
              worker will be required to change it on first sign-in.
            </DialogDescription>
          </DialogHeader>
          {credentialModal ? (
            <div className="space-y-3">
              {credentialModal.email ? (
                <div className="rounded-[4px] border border-border bg-secondary px-3 py-2 text-xs">
                  <span className="text-muted-foreground">Email: </span>
                  <span className="font-mono font-medium text-foreground">
                    {credentialModal.email}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary px-3 py-2">
                <code className="font-mono text-sm font-semibold text-foreground">
                  {credentialModal.tempPassword}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyPassword(credentialModal.tempPassword)}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" strokeWidth={1.75} />
                  Copy
                </Button>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" onClick={() => setCredentialModal(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
