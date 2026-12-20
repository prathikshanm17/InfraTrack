import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { AssetCategory, AssetRecord } from "@/types/domain";

function mapAssetRow(row: Record<string, unknown>): AssetRecord {
  const talukRel = row.taluks as { name?: string } | null;
  return {
    id: String(row.id),
    code: String(row.code ?? ""),
    name: String(row.name ?? ""),
    category: (row.category as AssetCategory) ?? "road",
    ward: String(row.ward ?? ""),
    talukId: typeof row.taluk_id === "string" ? row.taluk_id : null,
    talukName: talukRel?.name ?? null,
    conditionScore: Number(row.condition_score ?? 0),
    lat: Number(row.lat ?? 12.9716),
    lng: Number(row.lng ?? 77.5946),
    lastMaintainedAt:
      typeof row.last_maintained_at === "string"
        ? row.last_maintained_at
        : null,
  };
}

export async function listAssets(
  talukId?: string | null
): Promise<AssetRecord[]> {
  if (!getSupabaseEnv().isConfigured) {
    return [];
  }

  const supabase = await createClient();
  let query = supabase
    .from("assets")
    .select(
      "id, code, name, category, ward, taluk_id, taluks ( name ), condition_score, lat, lng, last_maintained_at"
    )
    .order("code", { ascending: true });

  if (talukId) {
    query = query.eq("taluk_id", talukId);
  }

  const { data, error } = await query;

  if (error || !data) {
    return [];
  }

  return data.map((row) => mapAssetRow(row as Record<string, unknown>));
}
