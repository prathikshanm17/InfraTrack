import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { AssetCategory, AssetRecord } from "@/types/domain";

function mapAssetRow(row: Record<string, unknown>): AssetRecord {
  return {
    id: String(row.id),
    code: String(row.code ?? ""),
    name: String(row.name ?? ""),
    category: (row.category as AssetCategory) ?? "road",
    ward: String(row.ward ?? ""),
    conditionScore: Number(row.condition_score ?? 0),
    lat: Number(row.lat ?? 12.9716),
    lng: Number(row.lng ?? 77.5946),
    lastMaintainedAt:
      typeof row.last_maintained_at === "string"
        ? row.last_maintained_at
        : null,
  };
}

export async function listAssets(): Promise<AssetRecord[]> {
  if (!getSupabaseEnv().isConfigured) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assets")
    .select(
      "id, code, name, category, ward, condition_score, lat, lng, last_maintained_at"
    )
    .order("code", { ascending: true });

  if (error || !data) {
    return [];
  }

  return data.map((row) => mapAssetRow(row as Record<string, unknown>));
}
