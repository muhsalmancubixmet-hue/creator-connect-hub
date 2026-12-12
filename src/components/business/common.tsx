import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CampaignStatus } from "@/data/mock";

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="card-elevated flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-muted-foreground">
        {icon ?? <Inbox className="size-5" />}
      </span>
      <h3 className="mt-4 font-display text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card-elevated p-5">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="mt-4 h-4 w-2/3" />
          <Skeleton className="mt-2 h-3 w-1/3" />
          <Skeleton className="mt-4 h-16 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

const statusTone: Record<string, { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "bg-secondary text-secondary-foreground" },
  published: { label: "Published", tone: "bg-primary/10 text-primary" },
  open: { label: "Open", tone: "bg-primary/10 text-primary" },
  active: { label: "Active", tone: "bg-primary/10 text-primary" },
  applications: { label: "Applications", tone: "bg-chart-4/15 text-foreground" },
  shortlisted: { label: "Shortlisted", tone: "bg-primary/10 text-primary" },
  invited: { label: "Invited", tone: "bg-accent-soft text-accent" },
  accepted: { label: "Accepted", tone: "bg-success/15 text-success" },
  "in progress": { label: "In Progress", tone: "bg-accent/15 text-accent" },
  "content submitted": { label: "Content Submitted", tone: "bg-warning/25 text-warning-foreground" },
  approved: { label: "Approved", tone: "bg-success/15 text-success" },
  completed: { label: "Completed", tone: "bg-success/20 text-success" },
  paused: { label: "Paused", tone: "bg-warning/25 text-warning-foreground" },
  closed: { label: "Closed", tone: "bg-secondary text-secondary-foreground" },
  cancelled: { label: "Cancelled", tone: "bg-destructive/10 text-destructive" },
  canceled: { label: "Cancelled", tone: "bg-destructive/10 text-destructive" },
};

function normalizeStatus(raw: string): { label: string; tone: string } {
  const key = String(raw || "")
    .trim()
    .replace(/[_-]+/g, " ")
    .toLowerCase();
  if (statusTone[key]) return statusTone[key];
  const label = key
    ? key.replace(/\b\w/g, (ch) => ch.toUpperCase())
    : "Unknown";
  return { label, tone: "bg-secondary text-secondary-foreground" };
}

export function CampaignStatusBadge({
  status,
  className,
}: {
  status: CampaignStatus | string;
  className?: string;
}) {
  const { label, tone } = normalizeStatus(status);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
        tone,
        className,
      )}
    >
      {label}
    </span>
  );
}

export function StatCard({
  label,
  value,
  change,
  icon,
  tone = "primary",
}: {
  label: string;
  value: string | number;
  change?: string;
  icon?: ReactNode;
  tone?: "primary" | "accent" | "warning";
}) {
  return (
    <div className="card-elevated hover-lift p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm text-muted-foreground">{label}</p>
        {icon && (
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl",
              tone === "primary" && "bg-primary/10 text-primary",
              tone === "accent" && "bg-accent-soft text-accent",
              tone === "warning" && "bg-warning/25 text-warning-foreground",
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-2xl font-semibold tracking-tight break-words sm:text-3xl">
        {value}
      </p>
      {change && <p className="mt-1 text-xs text-muted-foreground">{change}</p>}
    </div>
  );
}

export function MatchBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label="Match score"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full gradient-primary" style={{ width: `${clamped}%` }} />
      </div>
      <span className="shrink-0 font-display text-xs font-semibold">{clamped}% Match</span>
    </div>
  );
}
