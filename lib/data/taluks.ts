import { cache } from "react";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { TalukRecord } from "@/types/domain";

export const listTaluks = cache(async (): Promise<TalukRecord[]> => {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("taluks")
    .select("id, name, slug, is_active")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error || !data) return [];

  return data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    isActive: Boolean(row.is_active),
  }));
});
