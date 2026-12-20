"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  changeAdminTalukAction,
  createTalukAdminAction,
  resetTalukAdminPasswordAction,
  toggleTalukAdminActiveAction,
} from "@/app/super-admin/actions";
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
import type { TalukAdminRecord, TalukRecord } from "@/types/domain";

export function SuperAdminTaluksTable({
  taluks,
  admins,
}: {
  taluks: TalukRecord[];
  admins: TalukAdminRecord[];
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  // One-time temporary password banner
  const [tempCred, setTempCred] = React.useState<{
    label: string;
    password: string;
  } | null>(null);

  // Create admin dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createTalukId, setCreateTalukId] = React.useState(taluks[0]?.id ?? "");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");

  // Change taluk dialog
  const [moveTarget, setMoveTarget] = React.useState<TalukAdminRecord | null>(
    null
  );
  const [moveToTalukId, setMoveToTalukId] = React.useState("");

  const rows = React.useMemo(() => {
    return taluks.map((taluk) => {
      const assigned =
        admins.find((a) => a.talukId === taluk.id && a.isActive) ??
        admins.find((a) => a.talukId === taluk.id) ??
        null;
      return { taluk, admin: assigned };
    });
  }, [taluks, admins]);

  function openCreateForTaluk(talukId: string) {
    setCreateTalukId(talukId);
    setFullName("");
    setEmail("");
    setPhone("");
    setCreateOpen(true);
  }

  function openMoveDialog(admin: TalukAdminRecord) {
    const otherTaluk = taluks.find((t) => t.id !== admin.talukId);
    setMoveTarget(admin);
    setMoveToTalukId(otherTaluk?.id ?? "");
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await createTalukAdminAction({
      fullName,
      email,
      phone,
      talukId: createTalukId,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setCreateOpen(false);
    setTempCred({
      label: `${res.data.email}`,
      password: res.data.tempPassword,
    });
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleMoveTaluk() {
    if (!moveTarget || !moveToTalukId) return;
    setPending(true);
    const res = await changeAdminTalukAction({
      adminId: moveTarget.id,
      talukId: moveToTalukId,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setMoveTarget(null);
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleToggleActive(admin: TalukAdminRecord) {
    setPending(true);
    const res = await toggleTalukAdminActiveAction(admin.id, !admin.isActive);
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleResetPassword(admin: TalukAdminRecord) {
    setPending(true);
    const res = await resetTalukAdminPasswordAction(admin.id);
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setTempCred({
      label: `${admin.fullName}${admin.email ? ` (${admin.email})` : ""}`,
      password: res.data.tempPassword,
    });
    toast.success(res.data.message);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {tempCred ? (
        <div className="flex flex-col gap-3 rounded-[4px] border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-foreground">
              Temporary password for {tempCred.label} (shown once)
            </p>
            <p className="font-mono text-sm font-semibold text-primary">
              {tempCred.password}
            </p>
            <p className="text-muted-foreground">
              The admin must change this password on first sign-in.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(tempCred.password);
                toast.success("Temporary password copied.");
              }}
            >
              <Copy className="h-4 w-4" strokeWidth={1.75} />
              Copy
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setTempCred(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-card md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/50 text-xs font-semibold text-muted-foreground">
              <th className="px-4 py-3">Taluk</th>
              <th className="px-4 py-3">Assigned admin</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ taluk, admin }) => (
              <tr key={taluk.id} className="hover:bg-secondary/30">
                <td className="px-4 py-3 font-medium text-foreground">
                  {taluk.name}
                </td>
                <td className="px-4 py-3">
                  {admin ? (
                    <div>
                      <p className="font-medium text-foreground">
                        {admin.fullName}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {admin.email ?? "Email unavailable"}
                      </p>
                    </div>
                  ) : (
                    <Badge variant="alert">No admin assigned</Badge>
                  )}
                </td>
                <td className="px-4 py-3">
                  {admin ? (
                    <Badge variant={admin.isActive ? "primary" : "default"}>
                      {admin.isActive ? "Active" : "Deactivated"}
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Unassigned
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    {!admin || !admin.isActive ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openCreateForTaluk(taluk.id)}
                        disabled={pending}
                      >
                        <Plus className="h-4 w-4" strokeWidth={1.75} />
                        Create admin
                      </Button>
                    ) : null}
                    {admin ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openMoveDialog(admin)}
                          disabled={pending}
                        >
                          Change taluk
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleActive(admin)}
                          disabled={pending}
                        >
                          {admin.isActive ? "Deactivate" : "Reactivate"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleResetPassword(admin)}
                          disabled={pending}
                        >
                          <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                          Reset password
                        </Button>
                      </>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked List */}
      <div className="space-y-3 md:hidden">
        {rows.map(({ taluk, admin }) => (
          <div
            key={taluk.id}
            className="space-y-3 rounded-[4px] border border-border bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-semibold text-foreground">
                {taluk.name}
              </p>
              {admin ? (
                <Badge variant={admin.isActive ? "primary" : "default"}>
                  {admin.isActive ? "Active" : "Deactivated"}
                </Badge>
              ) : (
                <Badge variant="alert">No admin assigned</Badge>
              )}
            </div>

            {admin ? (
              <div className="text-xs">
                <p className="font-medium text-foreground">{admin.fullName}</p>
                <p className="font-mono text-muted-foreground">
                  {admin.email ?? "Email unavailable"}
                </p>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 pt-1">
              {!admin || !admin.isActive ? (
                <Button
                  type="button"
                  onClick={() => openCreateForTaluk(taluk.id)}
                  disabled={pending}
                  className="w-full"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Create admin
                </Button>
              ) : null}
              {admin ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openMoveDialog(admin)}
                    disabled={pending}
                    className="w-full"
                  >
                    Change taluk
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleToggleActive(admin)}
                    disabled={pending}
                    className="w-full"
                  >
                    {admin.isActive ? "Deactivate" : "Reactivate"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleResetPassword(admin)}
                    disabled={pending}
                    className="w-full"
                  >
                    <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                    Reset password
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {/* Create Admin Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create taluk admin</DialogTitle>
            <DialogDescription>
              A temporary password will be generated and shown once. The admin
              must change it on first sign-in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAdmin} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sa-admin-taluk">Taluk</Label>
              <Select value={createTalukId} onValueChange={setCreateTalukId}>
                <SelectTrigger id="sa-admin-taluk">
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
            <div className="space-y-1.5">
              <Label htmlFor="sa-admin-name">Full name</Label>
              <Input
                id="sa-admin-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Kavitha Rao"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sa-admin-email">Email</Label>
              <Input
                id="sa-admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="admin@domain.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sa-admin-phone">Phone (optional)</Label>
              <Input
                id="sa-admin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 00000"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating..." : "Create admin"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change Taluk Dialog */}
      <Dialog
        open={Boolean(moveTarget)}
        onOpenChange={(open) => {
          if (!open) setMoveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Change taluk for {moveTarget?.fullName ?? "admin"}
            </DialogTitle>
            <DialogDescription>
              Moving this admin from {moveTarget?.talukName ?? "their current taluk"} to a new taluk.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-[4px] border border-alert/40 bg-alert/10 p-3 text-xs text-foreground">
              The old taluk ({moveTarget?.talukName ?? "previous taluk"}) will
              have no admin until another is assigned.
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sa-move-taluk">New taluk</Label>
              <Select value={moveToTalukId} onValueChange={setMoveToTalukId}>
                <SelectTrigger id="sa-move-taluk">
                  <SelectValue placeholder="Select taluk" />
                </SelectTrigger>
                <SelectContent>
                  {taluks
                    .filter((t) => t.id !== moveTarget?.talukId)
                    .map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMoveTarget(null)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleMoveTaluk}
              disabled={pending || !moveToTalukId}
            >
              {pending ? "Saving..." : "Confirm change"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
