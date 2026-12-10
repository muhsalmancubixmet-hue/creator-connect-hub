import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, Bell, CheckCheck, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { EmptyState } from "@/components/business/common";
import { NotificationItem } from "@/components/business/NotificationItem";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  getBusinessNotifications,
  markBusinessNotificationRead,
  type BusinessNotificationItem,
} from "@/lib/business-api";
import type { AppNotification } from "@/data/mock";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Influencers.com Business" },
      {
        name: "description",
        content:
          "Creator responses, applications, messages, deadlines and content approvals in one feed.",
      },
      { property: "og:title", content: "Notifications — Influencers.com Business" },
      { property: "og:description", content: "Everything happening across your campaigns." },
    ],
  }),
  component: Notifications,
});

function mapKindToType(kind: string): AppNotification["type"] {
  switch (kind?.toUpperCase()) {
    case "CAMPAIGN":
      return "application";
    case "USER":
      return "message";
    case "VERIFICATION":
      return "approved";
    default:
      return "match";
  }
}

function formatNotificationTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "Recent";
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
    return date.toLocaleDateString();
  } catch {
    return "Recent";
  }
}

function Notifications() {
  const [tab, setTab] = useState<"all" | "unread">("all");
  const queryClient = useQueryClient();

  const {
    data: rawNotifications = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<BusinessNotificationItem[]>({
    queryKey: ["business-notifications"],
    queryFn: getBusinessNotifications,
  });

  const markReadMutation = useMutation({
    mutationFn: markBusinessNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-notifications"] });
    },
    onError: () => {
      toast.error("Failed to mark notification as read.");
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async (unreadIds: string[]) => {
      const results = await Promise.allSettled(
        unreadIds.map((id) => markBusinessNotificationRead(id)),
      );
      if (results.some((r) => r.status === "rejected")) {
        throw new Error("Failed to mark all notifications as read");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-notifications"] });
      toast.success("All notifications marked as read");
    },
    onError: () => {
      toast.error("Failed to mark all notifications as read.");
    },
  });

  const notificationsList: AppNotification[] = rawNotifications.map((n) => ({
    id: n.id,
    type: mapKindToType(n.kind),
    title: n.title,
    body: n.message,
    time: formatNotificationTime(n.created_at),
    read: Boolean(n.is_read),
  }));

  const list = tab === "all" ? notificationsList : notificationsList.filter((n) => !n.read);

  const unreadItems = notificationsList.filter((n) => !n.read);

  const handleMarkAllRead = () => {
    if (unreadItems.length === 0) {
      toast.info("No unread notifications to mark");
      return;
    }
    markAllReadMutation.mutate(unreadItems.map((n) => n.id));
  };

  const handleItemClick = (notif: AppNotification) => {
    if (!notif.read) {
      markReadMutation.mutate(notif.id);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Notifications"
        subtitle="Creator responses, applications, deadlines and approvals."
        actions={
          <Button
            variant="outline"
            className="rounded-xl"
            disabled={unreadItems.length === 0 || markAllReadMutation.isPending}
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="size-4" />{" "}
            {markAllReadMutation.isPending ? "Marking..." : "Mark all read"}
          </Button>
        }
      />

      <div className="mb-4 flex gap-2">
        {(["all", "unread"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors",
              tab === t
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
            {t === "unread" && unreadItems.length > 0 && (
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  tab === t
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-primary/15 text-primary",
                )}
              >
                {unreadItems.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {isError ? (
        <EmptyState
          icon={<AlertCircle className="size-5 text-destructive" />}
          title="Could not load notifications"
          description="There was a problem fetching your notifications. Please try again."
          action={
            <Button className="rounded-xl" onClick={() => void refetch()}>
              <RefreshCw className="size-4" /> Retry
            </Button>
          }
        />
      ) : (
        <div className="card-elevated divide-y divide-border overflow-hidden">
          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <Skeleton className="size-9 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-56" />
                    <Skeleton className="h-3 w-80 max-w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted-foreground">
              <Bell className="mx-auto mb-2 size-8 text-muted-foreground/30" />
              <p>No {tab === "unread" ? "unread " : ""}notifications right now.</p>
              <Button asChild variant="outline" size="sm" className="mt-4 rounded-xl">
                <Link to="/discover">Discover creators</Link>
              </Button>
            </div>
          ) : (
            list.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleItemClick(n)}
                className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <NotificationItem notification={n} />
              </button>
            ))
          )}
        </div>
      )}
    </AppShell>
  );
}
