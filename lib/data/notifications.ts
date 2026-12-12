import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/types/domain";

export async function listUserNotifications(
  userId: string,
  limit = 25
): Promise<NotificationItem[]> {
  if (!getSupabaseEnv().isConfigured) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body, href, is_read, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    body: String(row.body),
    href: typeof row.href === "string" ? row.href : undefined,
    isRead: Boolean(row.is_read),
    createdAt: String(row.created_at),
  }));
}

export async function createNotificationRecord(input: {
  userId: string;
  title: string;
  body: string;
  href?: string;
}): Promise<void> {
  const supabase = await createClient();
  await supabase.from("notifications").insert({
    user_id: input.userId,
    title: input.title,
    body: input.body,
    href: input.href ?? null,
    is_read: false,
  });
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function markAllNotificationsAsRead(
  userId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
