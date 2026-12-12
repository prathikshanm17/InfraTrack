"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteAssetAction, saveAssetAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { MapPicker } from "@/components/shared/MapPicker";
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
import type { AssetCategory, AssetRecord } from "@/types/domain";

export function AssetsManager({ assets }: { assets: AssetRecord[] }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<AssetRecord | null>(
    null
  );

  const [editingId, setEditingId] = React.useState<string | undefined>(
    undefined
  );
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<AssetCategory>("road");
  const [ward, setWard] = React.useState("");
  const [conditionScore, setConditionScore] = React.useState("80");
  const [lat, setLat] = React.useState(12.9716);
  const [lng, setLng] = React.useState(77.5946);
  const [pending, setPending] = React.useState(false);

  function openCreate() {
    setEditingId(undefined);
    setCode("");
    setName("");
    setCategory("road");
    setWard("");
    setConditionScore("80");
    setLat(12.9716);
    setLng(77.5946);
    setModalOpen(true);
  }

  function openEdit(asset: AssetRecord) {
    setEditingId(asset.id);
    setCode(asset.code);
    setName(asset.name);
    setCategory(asset.category);
    setWard(asset.ward);
    setConditionScore(String(asset.conditionScore));
    setLat(asset.lat);
    setLng(asset.lng);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await saveAssetAction({
      id: editingId,
      code,
      name,
      category,
      ward,
      conditionScore: Number(conditionScore),
      lat,
      lng,
    });
    setPending(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(res.data.message);
    setModalOpen(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setPending(true);
    const res = await deleteAssetAction(deleteTarget.id, deleteTarget.code);
    setPending(false);
    setDeleteTarget(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  const columns: DataTableColumn<AssetRecord>[] = [
    {
      key: "code",
      header: "Code",
      sortValue: (a) => a.code,
      render: (a) => <span className="font-mono text-xs">{a.code}</span>,
    },
    {
      key: "name",
      header: "Asset",
      sortValue: (a) => a.name,
      render: (a) => (
        <div>
          <p className="font-medium text-foreground">{a.name}</p>
          <p className="text-xs text-muted-foreground">{a.ward}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortValue: (a) => a.category,
      render: (a) => (
        <span className="text-xs">{CATEGORY_LABELS[a.category]}</span>
      ),
    },
    {
      key: "condition",
      header: "Condition",
      sortValue: (a) => a.conditionScore,
      render: (a) => (
        <span className="font-mono text-xs font-medium">
          {a.conditionScore}/100
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Add Asset
        </Button>
      </div>

      <DataTable
        data={assets}
        columns={columns}
        getRowId={(a) => a.id}
        searchPlaceholder="Search assets by code, name, or ward..."
        filterFn={(a, q) =>
          a.code.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.ward.toLowerCase().includes(q)
        }
        rowActions={(a) => (
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Edit ${a.code}`}
              onClick={() => openEdit(a)}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Delete ${a.code}`}
              onClick={() => setDeleteTarget(a)}
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" strokeWidth={1.75} />
            </Button>
          </div>
        )}
        emptyState={
          <EmptyState
            icon={Building2}
            title="No assets registered"
            description="Add roads, bridges, streetlights, parks, pipelines, or public buildings."
            actionLabel="Add Asset"
            onAction={openCreate}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Infrastructure Asset" : "Add Infrastructure Asset"}
            </DialogTitle>
            <DialogDescription>
              Set asset metadata, condition score, and Bengaluru coordinates.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="asset-code">Asset Code</Label>
                <Input
                  id="asset-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="AST-BLR-021"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="asset-category">Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as AssetCategory)}
                >
                  <SelectTrigger id="asset-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSET_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="asset-name">Asset Name</Label>
                <Input
                  id="asset-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="100 Feet Road Carriageway"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="asset-ward">Ward / Locality</Label>
                <Input
                  id="asset-ward"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder="Indiranagar (Ward 80)"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="asset-score">Condition score (0 to 100)</Label>
                <Input
                  id="asset-score"
                  type="number"
                  min={0}
                  max={100}
                  value={conditionScore}
                  onChange={(e) => setConditionScore(e.target.value)}
                  required
                />
              </div>
            </div>

            <MapPicker
              lat={lat}
              lng={lng}
              heightClass="h-52"
              onChange={(coords) => {
                setLat(coords.lat);
                setLng(coords.lng);
              }}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : "Save Asset"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.code ?? "asset"}?`}
        description="This removes the asset from the registry. Linked complaints will retain their text coordinates."
        confirmLabel="Delete Asset"
        destructive
        loading={pending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
