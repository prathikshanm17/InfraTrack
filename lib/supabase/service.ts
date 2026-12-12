import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseEnv } from "@/lib/env";

/**
 * Server-only Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * Must never be imported by client components or browser-shipped modules.
 */
export function createServiceClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceKey) {
    return null;
  }

  const { url } = requireSupabaseEnv();
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function getMissingServiceRoleMessage(): string {
  console.error(
    "[Supabase:service] SUPABASE_SERVICE_ROLE_KEY is missing from environment variables."
  );
  if (process.env.NODE_ENV === "development") {
    return "Add SUPABASE_SERVICE_ROLE_KEY to .env.local and restart";
  }
  return "Worker creation is unavailable. Contact the system owner.";
}
