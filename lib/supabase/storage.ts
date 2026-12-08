import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const FEEDBACK_PHOTOS_BUCKET = "feedback-photos";

export async function createSignedPhotoUrls(
  supabase: SupabaseClient<Database>,
  paths: Array<string | null | undefined>,
  expiresInSeconds = 3600
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(
    new Set(
      paths.filter(
        (path): path is string =>
          typeof path === "string" &&
          path.trim().length > 0 &&
          !path.startsWith("http://") &&
          !path.startsWith("https://")
      )
    )
  );

  const urlMap = new Map<string, string>();

  // Preserve any external URLs as-is
  for (const path of paths) {
    if (
      typeof path === "string" &&
      (path.startsWith("http://") || path.startsWith("https://"))
    ) {
      urlMap.set(path, path);
    }
  }

  if (uniquePaths.length === 0) {
    return urlMap;
  }

  const { data, error } = await supabase.storage
    .from(FEEDBACK_PHOTOS_BUCKET)
    .createSignedUrls(uniquePaths, expiresInSeconds);

  if (error || !data) {
    return urlMap;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return urlMap;
}
