import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  CalendarDays,
  FileText,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import {
  CampaignStatusBadge,
  EmptyState,
  LoadingSkeleton,
} from "@/components/business/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney, useDisplayCurrency } from "@/data/mock";
import { getBusinessRequirements } from "@/lib/business-api";

export const Route = createFileRoute("/requirements/")({
  head: () => ({
    meta: [
      { title: "Requirements — Influencers.com Business" },
      {
        name: "description",
        content: "Post what your business needs and let matching creators apply to your brief.",
      },
      { property: "og:title", content: "Requirements — Influencers.com Business" },
      {
        property: "og:description",
        content: "Post influencer requirements and review applicants.",
      },
    ],
  }),
  component: Requirements,
});

export function RequirementCard({ id, requirement }: { id?: string; requirement?: any }) {
  const r = requirement;
  if (!r) return null;

  const budget = r.budget ?? (r.min_budget_cents || 0) / 100;
  const currency = r.currency || "INR";
  const creatorsNeeded = r.creatorsNeeded ?? r.creators_needed ?? 1;
  const applications = r.applications ?? r.applications_count ?? 0;
  const deliverables = r.deliverables || [];
  const location = r.location || r.location_text || "Worldwide";
  const deadline = r.deadline ? r.deadline.split("T")[0] : "Open";

  return (
    <Link
      to="/requirements/$requirementId"
      params={{ requirementId: r.id }}
      className="card-elevated hover-lift flex flex-col p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <CampaignStatusBadge status={r.status} />
        <span className="text-xs text-muted-foreground">{applications} applications</span>
      </div>
      <h3 className="mt-3 font-display text-base font-semibold">{r.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
      {deliverables.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {deliverables.map((d: string) => (
            <Badge key={d} variant="secondary" className="rounded-full font-normal">
              {d}
            </Badge>
          ))}
        </div>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
        <div className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{location}</span>
        </div>
        <div className="inline-flex min-w-0 items-center gap-1.5">
          <Users className="size-3.5 shrink-0" />{" "}
          <span className="truncate">{creatorsNeeded} creators</span>
        </div>
        <div className="inline-flex min-w-0 items-center gap-1.5">
          <CalendarDays className="size-3.5 shrink-0" />{" "}
          <span className="truncate">Due {deadline}</span>
        </div>
        <div className="min-w-0 truncate font-display font-semibold text-foreground">
          {formatMoney(budget, currency)}
        </div>
      </dl>
    </Link>
  );
}

const STATUS_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "OPEN", label: "Open" },
  { key: "DRAFT", label: "Draft" },
  { key: "CLOSED", label: "Closed" },
] as const;

function Requirements() {
  useDisplayCurrency();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]["key"]>("ALL");

  const {
    data: apiReqs = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["business-requirements"],
    queryFn: getBusinessRequirements,
  });

  const filteredReqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apiReqs.filter((r) => {
      const upper = String(r.status || "").toUpperCase();
      if (statusFilter === "OPEN" && upper !== "OPEN" && upper !== "PUBLISHED") return false;
      if (statusFilter === "DRAFT" && upper !== "DRAFT") return false;
      if (
        statusFilter === "CLOSED" &&
        upper !== "CLOSED" &&
        upper !== "CANCELLED" &&
        upper !== "ARCHIVED"
      )
        return false;
      if (q) {
        const hay = [r.title, r.description, r.location_text, ...(r.deliverables || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apiReqs, search, statusFilter]);

  return (
    <AppShell>
      <PageHeader
        title="Requirements"
        subtitle="Tell creators what your business needs and let them come to you."
        actions={
          <Button asChild className="rounded-xl">
            <Link to="/requirements/new">
              <Plus className="size-4" /> Create Requirement
            </Link>
          </Button>
        }
      />

      <div className="card-elevated mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl gradient-accent text-accent-foreground">
            <FileText className="size-5" />
          </span>
          <div>
            <p className="font-display text-base font-semibold">Creator Collaboration Pipeline</p>
            <p className="text-sm text-muted-foreground">
              Published requirements get responses from verified creators within 48 hours on
              average.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0 rounded-xl">
          <Link to="/discover">Invite creators directly</Link>
        </Button>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={statusFilter === f.key}
              onClick={() => setStatusFilter(f.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                statusFilter === f.key
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search requirements"
            placeholder="Search requirements..."
            className="h-9 rounded-xl pl-9"
          />
        </div>
      </div>

      {isError ? (
        <EmptyState
          icon={<AlertCircle className="size-5 text-destructive" />}
          title="Could not load requirements"
          description="There was a problem loading your requirements. Please try again."
          action={
            <Button className="rounded-xl" onClick={() => void refetch()}>
              <RefreshCw className="size-4" /> Retry
            </Button>
          }
        />
      ) : isLoading ? (
        <LoadingSkeleton rows={6} />
      ) : apiReqs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center">
          <FileText className="mx-auto size-10 text-muted-foreground/40" />
          <h3 className="mt-3 font-display text-base font-semibold">No requirements posted yet</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a custom brief and verified creators will apply with pitches and quotes.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button asChild size="sm" className="rounded-xl">
              <Link to="/requirements/new">
                <Plus className="size-4" /> Post Your First Requirement
              </Link>
            </Button>
          </div>
        </div>
      ) : filteredReqs.length === 0 ? (
        <EmptyState
          title="No requirements match your filter"
          description="Try clearing the search query or switching status filter."
          action={
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredReqs.map((r: any) => (
            <RequirementCard key={r.id} requirement={r} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
