"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/types/domain";

export function NotificationPopover({
  notifications,
  onMarkRead,
  onMarkAllRead,
  viewAllHref,
}: {
  notifications: NotificationItem[];
  onMarkRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  viewAllHref?: string;
}) {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifications (${unreadCount} unread)`}
        >
          <Bell className="h-4 w-4" strokeWidth={1.75} />
          {unreadCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-[4px] bg-destructive px-1 font-mono text-[10px] font-semibold text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 sm:w-96" align="end">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <span className="text-sm font-semibold text-foreground">
            Notifications
          </span>
          {unreadCount > 0 && onMarkAllRead ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              Mark all read
            </button>
          ) : null}
        </div>
        <div className="max-h-80 divide-y divide-border overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              No notifications yet.
            </p>
          ) : (
            notifications.map((item) => {
              const content = (
                <div
                  className={cn(
                    "flex flex-col gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-secondary/60",
                    !item.isRead && "bg-primary/5"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {item.title}
                    </span>
                    {!item.isRead ? (
                      <span
                        aria-label="Unread"
                        className="mt-1 h-1.5 w-1.5 shrink-0 bg-primary"
                      />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">{item.body}</p>
                </div>
              );

              return item.href ? (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => onMarkRead?.(item.id)}
                  className="block"
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onMarkRead?.(item.id)}
                  className="block w-full text-left"
                >
                  {content}
                </button>
              );
            })
          )}
        </div>
        {viewAllHref ? (
          <div className="border-t border-border px-3 py-2 text-center">
            <Link
              href={viewAllHref}
              className="text-xs font-medium text-primary hover:underline"
            >
              View all notifications
            </Link>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
