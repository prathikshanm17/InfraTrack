"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { setSuperAdminTalukFilterAction } from "@/app/admin/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TalukRecord } from "@/types/domain";

export function SuperAdminTalukFilter({
  taluks,
  selectedTalukId,
}: {
  taluks: TalukRecord[];
  selectedTalukId: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function handleChange(value: string) {
    setPending(true);
    await setSuperAdminTalukFilterAction(value);
    setPending(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        value={selectedTalukId ?? "all"}
        onValueChange={handleChange}
        disabled={pending}
      >
        <SelectTrigger
          aria-label="Filter admin view by taluk"
          className="h-9 min-w-[150px] text-xs"
        >
          <SelectValue placeholder="All taluks" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All taluks</SelectItem>
          {taluks.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
