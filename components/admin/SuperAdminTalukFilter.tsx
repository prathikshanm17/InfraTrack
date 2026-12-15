"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
  value,
  includeUnset = true,
}: {
  taluks: TalukRecord[];
  value: string;
  includeUnset?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") {
      params.delete("talukId");
    } else {
      params.set("talukId", next);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-border bg-card px-3 py-2">
      <span className="text-xs font-medium text-muted-foreground">
        Taluk scope:
      </span>
      <Select value={value || "all"} onValueChange={handleChange}>
        <SelectTrigger className="min-h-[36px] w-full sm:w-56" aria-label="Filter by taluk">
          <SelectValue placeholder="All taluks" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All taluks</SelectItem>
          {includeUnset ? (
            <SelectItem value="unset">Taluk not set</SelectItem>
          ) : null}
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
