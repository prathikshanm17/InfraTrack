"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Plus, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import {
  createTalukAdminAction,
  resetTalukAdminPasswordAction,
  toggleTalukAdminActiveAction,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TalukAdminRecord, TalukRecord } from "@/types/domain";

export function TalukAdminsManager({
  admins,
  taluks,
}: {
  admins: TalukAdminRecord[];
  taluks: TalukRecord[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [talukId, setTalukId] = React.useState(taluks[0]?.id ?? "");
  const [pending, setPending] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [credentialModal, setCredentialModal] = React.useState<{
    title: string;
    email?: string;
    tempPassword: string;
  } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await createTalukAdminAction({
      fullName,
      email,
      phone,
      talukId,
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
    setCredentialModal({
      title: `Taluk admin ready for ${res.data.fullName}`,
      email: res.data.email,
      tempPassword: res.data.tempPassword,
    });
    router.refresh();
  }

  async function handleReset(admin: TalukAdminRecord) {
    setBusyId(admin.id);
    const res = await resetTalukAdminPasswordAction(admin.id);
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    setCredentialModal({
      title: `New temporary password for ${admin.fullName}`,
      tempPassword: res.data.tempPassword,
    });
    router.refresh();
  }

  async function handleToggle(admin: TalukAdminRecord) {
    setBusyId(admin.id);
    const res = await toggleTalukAdminActiveAction(admin.id, !admin.isActive);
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

  const columns: DataTableColumn<TalukAdminRecord>[] = [
    {
      key: "name",
      header: "Admin",
      sortValue: (a) => a.fullName,
      render: (a) => (
        <div className="space-y-0.5">
          <p className="font-medium text-foreground">{a.fullName}</p>
          <p className="text-xs text-muted-foreground">
            {a.isActive ? "Active" : "Deactivated"}
          </p>
        </div>
      ),
    },
    {
      key: "taluk",
      header: "Taluk",
      sortValue: (a) => a.talukName ?? "",
      render: (a) => (
        <span className="text-xs font-medium text-foreground">
          {a.talukName ?? "Unassigned"}
        </span>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (a) => (
        <span className="font-mono text-xs text-muted-foreground">
          {a.phone ?? "Not provided"}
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
            disabled={busyId === a.id}
            onClick={() => void handleReset(a)}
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
            onClick={() => void handleToggle(a)}
            className="min-h-[36px]"
          >
            {a.isActive ? (
              <>
                <UserX className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
                Deactivate
              </>
            ) : (
              <>
                <UserCheck className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
                Activate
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
        <Button size="sm" onClick={() => setOpen(true)} className="min-h-[44px]">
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
          (a.talukName ?? "").toLowerCase().includes(q)
        }
        emptyState={
          <EmptyState
            icon={ShieldCheck}
            title="No taluk admins yet"
            description="Create per-taluk administrators so each taluk manages its own queue and workers."
            actionLabel="Add taluk admin"
            onAction={() => setOpen(true)}
          />
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Taluk Admin</DialogTitle>
            <DialogDescription>
              Creates a confirmed administrator scoped strictly to one taluk.
              They must change their temporary password on first sign-in.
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
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ta-phone">Phone Number</Label>
              <Input
                id="ta-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 00000 00000"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ta-taluk">Assigned Taluk</Label>
              <Select value={talukId} onValueChange={setTalukId}>
                <SelectTrigger id="ta-taluk">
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
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating..." : "Create Taluk Admin"}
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
              Copy this temporary password now. It is shown only once.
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
