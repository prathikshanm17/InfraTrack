"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  KeyRound,
  MapPin,
  Plus,
  ShieldAlert,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import {
  createTalukAdminAction,
  resetAdminPasswordAction,
  toggleAdminActiveAction,
  updateAdminTaluksAction,
} from "@/app/admin/actions";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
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
import type { AdminTalukAccount, TalukRecord } from "@/types/domain";

export function TalukAdminsManager({
  admins,
  taluks,
}: {
  admins: AdminTalukAccount[];
  taluks: TalukRecord[];
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [selectedTalukIds, setSelectedTalukIds] = React.useState<string[]>([]);
  const [pending, setPending] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [editAdmin, setEditAdmin] = React.useState<AdminTalukAccount | null>(
    null
  );
  const [editTalukIds, setEditTalukIds] = React.useState<string[]>([]);

  const [credentialModal, setCredentialModal] = React.useState<{
    title: string;
    email?: string;
    tempPassword: string;
  } | null>(null);

  function toggleTaluk(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((t) => t !== id) : [...list, id];
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (selectedTalukIds.length === 0) {
      toast.error("Select at least one taluk.");
      return;
    }
    setPending(true);
    const res = await createTalukAdminAction({
      fullName,
      email,
      phone,
      talukIds: selectedTalukIds,
    });
    setPending(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(res.data.message);
    setCreateOpen(false);
    setFullName("");
    setEmail("");
    setPhone("");
    setSelectedTalukIds([]);
    setCredentialModal({
      title: `Taluk admin created: ${res.data.fullName}`,
      email: res.data.email,
      tempPassword: res.data.tempPassword,
    });
    router.refresh();
  }

  async function handleSaveTaluks(e: React.FormEvent) {
    e.preventDefault();
    if (!editAdmin) return;
    setPending(true);
    const res = await updateAdminTaluksAction({
      adminId: editAdmin.id,
      talukIds: editTalukIds,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    setEditAdmin(null);
    router.refresh();
  }

  async function handleResetPassword(admin: AdminTalukAccount) {
    setBusyId(admin.id);
    const res = await resetAdminPasswordAction(admin.id);
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    setCredentialModal({
      title: `Temporary password for ${admin.fullName}`,
      tempPassword: res.data.tempPassword,
    });
    router.refresh();
  }

  async function handleToggleActive(admin: AdminTalukAccount) {
    const nextActive = admin.isActive === false;
    setBusyId(admin.id);
    const res = await toggleAdminActiveAction(admin.id, nextActive);
    setBusyId(null);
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

  const columns: DataTableColumn<AdminTalukAccount>[] = [
    {
      key: "name",
      header: "Admin",
      sortValue: (a) => a.fullName,
      render: (a) => (
        <div className="space-y-0.5">
          <p className="font-medium text-foreground">{a.fullName}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {a.phone ?? "No phone"}
          </p>
        </div>
      ),
    },
    {
      key: "taluks",
      header: "Assigned Taluks",
      render: (a) => (
        <span className="text-xs text-foreground">
          {a.talukNames.length > 0 ? a.talukNames.join(", ") : "None assigned"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <span className="font-mono text-xs text-muted-foreground">
          {a.isActive === false ? "Deactivated" : "Active"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (a) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setEditAdmin(a);
              setEditTalukIds(a.talukIds);
            }}
            className="min-h-[36px]"
          >
            <MapPin className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
            Change taluk
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyId === a.id}
            onClick={() => void handleResetPassword(a)}
            className="min-h-[36px]"
          >
            <KeyRound className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
            Reset password
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyId === a.id}
            onClick={() => void handleToggleActive(a)}
            className="min-h-[36px]"
          >
            {a.isActive === false ? (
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

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setCreateOpen(true)} className="min-h-[44px]">
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Add taluk admin
        </Button>
      </div>

      <DataTable
        data={admins}
        columns={columns}
        getRowId={(a) => a.id}
        searchPlaceholder="Search taluk admins..."
        filterFn={(a, q) =>
          a.fullName.toLowerCase().includes(q) ||
          a.talukNames.some((t) => t.toLowerCase().includes(q))
        }
        emptyState={
          <EmptyState
            icon={ShieldAlert}
            title="No taluk admins yet"
            description="Create taluk administrators and assign them to one or more taluks."
            actionLabel="Add taluk admin"
            onAction={() => setCreateOpen(true)}
          />
        }
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Taluk Admin</DialogTitle>
            <DialogDescription>
              Creates a taluk administrator account with a one-time temporary
              password. They will be required to change it on first sign-in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="ta-name">Full Name</Label>
              <Input
                id="ta-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ta-email">Email</Label>
              <Input
                id="ta-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ta-phone">Phone (optional)</Label>
              <Input
                id="ta-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 00000 00000"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Taluks (select one or more)</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {taluks.map((t) => (
                  <label
                    key={t.id}
                    className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[4px] border border-border px-2.5 py-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={selectedTalukIds.includes(t.id)}
                      onChange={() =>
                        setSelectedTalukIds((prev) => toggleTaluk(prev, t.id))
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{t.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating..." : "Create Admin"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editAdmin)}
        onOpenChange={(next) => {
          if (!next) setEditAdmin(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Change taluks for {editAdmin?.fullName ?? ""}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTaluks} className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {taluks.map((t) => (
                <label
                  key={t.id}
                  className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[4px] border border-border px-2.5 py-1.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={editTalukIds.includes(t.id)}
                    onChange={() =>
                      setEditTalukIds((prev) => toggleTaluk(prev, t.id))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{t.name}</span>
                </label>
              ))}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditAdmin(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : "Save taluks"}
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
              admin must change it on first sign-in.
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
