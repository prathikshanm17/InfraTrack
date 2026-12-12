import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseEnv } from "@/lib/env";

const REQUIRED_TABLES = [
  "profiles",
  "assets",
  "complaints",
  "complaint_photos",
  "status_history",
  "notifications",
] as const;

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const env = getSupabaseEnv();
  const isPlaceholder =
    env.url.includes("your-project-ref") ||
    env.anonKey.includes("your-supabase-anon-key");

  if (!env.isConfigured || isPlaceholder) {
    return NextResponse.json({
      envPresent: false,
      supabaseReachable: false,
      tablesExist: false,
      missingTables: [...REQUIRED_TABLES],
      googleProviderEnabled: false,
    });
  }

  let supabaseReachable = false;
  let googleProviderEnabled = false;

  try {
    const res = await fetch(`${env.url}/auth/v1/settings`, {
      headers: { apikey: env.anonKey },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (res.ok) {
      supabaseReachable = true;
      const settings = (await res.json()) as {
        external?: { google?: boolean };
      };
      googleProviderEnabled = Boolean(settings.external?.google);
    }
  } catch {
    supabaseReachable = false;
  }

  const missingTables: string[] = [];
  if (supabaseReachable) {
    const supabase = createClient(env.url, env.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    for (const table of REQUIRED_TABLES) {
      const { error } = await supabase
        .from(table)
        .select("id", { head: true, count: "exact" });

      if (error) {
        const msg = error.message.toLowerCase();
        if (
          error.code === "PGRST205" ||
          error.code === "42P01" ||
          msg.includes("could not find the table") ||
          msg.includes("does not exist")
        ) {
          missingTables.push(table);
        }
      }
    }
  }

  return NextResponse.json({
    envPresent: true,
    supabaseReachable,
    tablesExist: supabaseReachable && missingTables.length === 0,
    missingTables,
    googleProviderEnabled,
  });
}
