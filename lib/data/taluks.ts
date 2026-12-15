import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { TalukRecord } from "@/types/domain";

export async function listActiveTaluks(): Promise<TalukRecord[]> {
  if (!getSupabaseEnv().isConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("taluks")
    .select("id, name, slug, active")
    .eq("active", true)
    .order("name", { ascending: true });

  if (error || !data) return [];

  return data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    active: Boolean(row.active),
  }));
}

export async function getActiveTalukById(
  talukId: string
): Promise<TalukRecord | null> {
  if (!getSupabaseEnv().isConfigured) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("taluks")
    .select("id, name, slug, active")
    .eq("id", talukId)
    .eq("active", true)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: String(data.id),
    name: String(data.name),
    slug: String(data.slug),
    active: Boolean(data.active),
  };
}
