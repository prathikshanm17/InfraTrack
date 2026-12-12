"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/citizen/actions";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import type { NotificationItem } from "@/types/domain";

export function NotificationsList({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function handleMarkRead(id: string) {
    setPending(true);
    await markNotificationReadAction(id);
    setPending(false);
    router.refresh();
  }

  async function handleMarkAll() {
    setPending(true);
    await markAllNotificationsReadAction();
    setPending(false);
    router.refresh();
  }

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="No notifications"
        description="Status updates on your reported complaints will appear here."
        actionLabel="Report an Issue"
        actionHref="/citizen/report"
      />
    );
  }

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <div className="space-y-3">
      {hasUnread ? (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={handleMarkAll}
            disabled={pending}
          >
            <CheckCheck className="h-4 w-4" strokeWidth={1.75} />
            Mark all read
          </Button>
        </div>
      ) : null}

      <div className="divide-y divide-border rounded-[4px] border border-border bg-card">
        {notifications.map((item) => (
          <div
            key={item.id}
            className={`flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center ${
              !item.isRead ? "bg-primary/5" : ""
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-foreground">
                  {item.title}
                </p>
                {!item.isRead ? (
                  <span className="rounded-[4px] bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium uppercase text-primary">
                    Unread
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">{item.body}</p>
            </div>

            <div className="flex items-center gap-2">
              {item.href ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={item.href}>Open</Link>
                </Button>
              ) : null}
              {!item.isRead ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleMarkRead(item.id)}
                  disabled={pending}
                >
                  Mark read
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
