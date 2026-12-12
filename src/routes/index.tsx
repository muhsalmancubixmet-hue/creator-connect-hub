import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock3,
  Compass,
  FileText,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  Users,
} from "lucide-react";

import { AppShell } from "@/components/business/AppShell";
import { CreatorGrid } from "@/components/business/CreatorCard";
import { CampaignStatusBadge, LoadingSkeleton, StatCard } from "@/components/business/common";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, useDisplayCurrency } from "@/data/mock";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import {
  getDiscoverCreators,
  mapBackendCreatorToCreator,
  getBusinessCampaigns,
  getBusinessInquiries,
  getBusinessDashboardStats,
} from "@/lib/business-api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Business Dashboard — Influencers.com" },
      {
        name: "description",
        content:
          "Your influencer marketing command centre: contacts, campaigns, shortlists and recommended creators.",
      },
      { property: "og:title", content: "Business Dashboard — Influencers.com" },
      {
        property: "og:description",
        content: "Find the right creators for your next campaign.",
      },
    ],
  }),
  component: Dashboard,
});

const quickActions = [
  {
    title: "Find Influencers",
    description: "Search the creator marketplace.",
    icon: Compass,
    to: "/discover" as const,
    tone: "primary",
  },
  {
    title: "Create Requirement",
    description: "Tell creators what your business needs.",
    icon: FileText,
    to: "/requirements/new" as const,
    tone: "accent",
  },
  {
    title: "Create Campaign",
    description: "Start managing a collaboration.",
    icon: Megaphone,
    to: "/campaigns" as const,
    tone: "primary",
  },
  {
    title: "Direct Messages",
    description: "Chat with creators & negotiate.",
    icon: MessageSquare,
    to: "/messages" as const,
    tone: "accent",
  },
];

function Dashboard() {
  const displayCurrency = useDisplayCurrency();
  const { business } = useAuth();

  const {
    data: creatorData,
    isLoading: loadingCreators,
    isError: errorCreators,
    refetch: refetchCreators,
  } = useQuery({
    queryKey: ["dashboard-creators"],
    queryFn: async () => {
      const res = await getDiscoverCreators();
      return (res.results || []).map(mapBackendCreatorToCreator);
    },
  });

  const {
    data: stats,
    isLoading: loadingStats,
    isError: errorStats,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ["business-dashboard-stats"],
    queryFn: getBusinessDashboardStats,
  });

  const {
    data: apiCampaigns = [],
    isLoading: loadingCampaigns,
    isError: errorCampaigns,
    refetch: refetchCampaigns,
  } = useQuery({
    queryKey: ["business-campaigns"],
    queryFn: getBusinessCampaigns,
  });

  const {
    data: inquiries = [],
    isLoading: loadingInquiries,
    isError: errorInquiries,
    refetch: refetchInquiries,
  } = useQuery({
    queryKey: ["business-inquiries"],
    queryFn: getBusinessInquiries,
  });

  const hasError = errorCreators || errorStats || errorCampaigns || errorInquiries;
  const retryAll = () => {
    if (errorCreators) void refetchCreators();
    if (errorStats) void refetchStats();
    if (errorCampaigns) void refetchCampaigns();
    if (errorInquiries) void refetchInquiries();
  };

  const liveCreators = creatorData || [];
  const recommended = liveCreators.slice(0, 6);
  const companyName = business?.company_name || "Your Business";

  // Combine real campaigns and direct collaborations
  const activeEngagements = [
    ...apiCampaigns.map((c) => {
      const needed = Math.max(1, c.creators_needed || 1);
      const applied = c.applications_count || 0;
      const fillPct =
        c.status === "COMPLETED"
          ? 100
          : c.status === "DRAFT"
            ? 0
            : Math.min(100, Math.round((applied / needed) * 100));
      return {
        id: c.id,
        name: c.title,
        category: c.category || c.category_name || "Campaign",
        status: c.status || "Published",
        budget: (c.total_budget_cents || 0) / 100,
        creatorsCount: needed,
        applicationsCount: applied,
        progress: fillPct,
        isDirect: false,
      };
    }),
    ...inquiries.map((inq) => ({
      id: inq.id,
      name: inq.campaign || inq.subject,
      category: `Direct Partner · @${inq.creator_handle}`,
      status:
        inq.status === "ACCEPTED"
          ? "Accepted"
          : inq.status === "DECLINED"
            ? "Declined"
            : inq.status === "NEW"
              ? "Invited"
              : "In Progress",
      budget: inq.budget_cents ? inq.budget_cents / 100 : 0,
      creatorsCount: 1,
      applicationsCount: inq.messages_count || 0,
      progress: null as number | null,
      isDirect: true,
    })),
  ].slice(0, 4);

  // Generate real activity feed from inquiries and campaigns
  const realActivities = inquiries.map((inq) => {
    const isAccepted = inq.status === "ACCEPTED";
    const inqBudgetNum = inq.budget_cents ? inq.budget_cents / 100 : 0;
    const formattedInqBudget =
      inqBudgetNum > 0 ? formatMoney(inqBudgetNum, displayCurrency) : inq.budget;
    return {
      id: inq.id,
      title: isAccepted
        ? `${inq.creator_name} accepted collaboration proposal (${formattedInqBudget})`
        : `Proposal sent to ${inq.creator_name} for ${inq.campaign}`,
      time: inq.date || "Recent",
      isAccepted,
    };
  });

  const statItems = [
    {
      label: "Inquiries Sent",
      value: String(stats?.total_inquiries ?? inquiries.length),
      change: `${inquiries.length} total direct proposals`,
      tone: "primary" as const,
      icon: Send,
    },
    {
      label: "Active Campaigns",
      value: String(stats?.active_campaigns ?? apiCampaigns.length),
      change: `${apiCampaigns.length} live public campaigns`,
      tone: "accent" as const,
      icon: Megaphone,
    },
    {
      label: "Accepted Collabs",
      value: String(
        stats?.accepted_collaborations ?? inquiries.filter((i) => i.status === "ACCEPTED").length,
      ),
      change: "Ready for production",
      tone: "accent" as const,
      icon: CheckCircle2,
    },
    {
      label: "Total Budget",
      value: formatMoney(stats?.total_budget ?? 0, displayCurrency),
      change: "Allocated across initiatives",
      tone: "primary" as const,
      icon: Clock3,
    },
  ];

  return (
    <AppShell>
      <section className="card-elevated relative overflow-hidden p-6 lg:p-9">
        <div className="absolute inset-0 gradient-hero" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1 text-xs font-medium text-primary shadow-soft">
              <Sparkles className="size-3.5" /> Verified Creators on Influencers.com
            </span>
            <h1 className="mt-4 font-display text-[28px] font-semibold leading-tight break-words lg:text-4xl">
              Good day, {companyName}
            </h1>
            <p className="mt-2 text-muted-foreground lg:text-lg">
              Manage your active influencer partnerships and discover regional talent.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-xl shadow-soft">
                <Link to="/discover">
                  Find Influencers <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-xl bg-card">
                <Link to="/requirements/new">Create Requirement</Link>
              </Button>
            </div>
          </div>
          <div className="hidden shrink-0 lg:block">
            <div className="flex -space-x-4">
              {liveCreators.slice(0, 5).map((c) => (
                <img
                  key={c.id}
                  src={c.avatar}
                  alt={c.name}
                  className="size-16 rounded-2xl border-4 border-card object-cover shadow-soft"
                />
              ))}
            </div>
            <p className="mt-3 text-right text-sm text-muted-foreground">
              {liveCreators.length} verified creators available
            </p>
          </div>
        </div>
      </section>

      {hasError && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm"
        >
          <span className="inline-flex items-center gap-2 text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            Some dashboard data failed to load.
          </span>
          <Button type="button" size="sm" variant="outline" className="rounded-xl" onClick={retryAll}>
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loadingStats || loadingCampaigns || loadingInquiries
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card-elevated p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-20" />
                <Skeleton className="mt-2 h-3 w-32" />
              </div>
            ))
          : statItems.map((s) => {
              const Icon = s.icon;
              return (
                <StatCard
                  key={s.label}
                  label={s.label}
                  value={s.value}
                  change={s.change}
                  tone={s.tone}
                  icon={<Icon className="size-4.5" />}
                />
              );
            })}
      </div>

      <h2 className="mt-9 font-display text-lg font-semibold">Quick actions</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {quickActions.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.title}
              to={a.to}
              className="card-elevated hover-lift group flex flex-col p-5"
            >
              <span
                className={
                  a.tone === "primary"
                    ? "grid size-11 place-items-center rounded-2xl gradient-primary text-primary-foreground"
                    : "grid size-11 place-items-center rounded-2xl gradient-accent text-accent-foreground"
                }
              >
                <Icon className="size-5" />
              </span>
              <p className="mt-4 font-display text-base font-semibold">{a.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                Open
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          );
        })}
      </div>

      <div className="mt-9 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="card-elevated p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Active engagements</h2>
            <Link to="/campaigns" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-4">
            {loadingCampaigns || loadingInquiries ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-border p-4">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="mt-2 h-3 w-36" />
                </div>
              ))
            ) : activeEngagements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center">
                <p className="text-xs text-muted-foreground">
                  No active campaigns or collaborations yet.
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Button asChild size="sm" variant="outline" className="rounded-xl">
                    <Link to="/campaigns">Create campaign</Link>
                  </Button>
                  <Button asChild size="sm" className="rounded-xl">
                    <Link to="/discover">Find creators</Link>
                  </Button>
                </div>
              </div>
            ) : (
              activeEngagements.map((c) =>
                c.isDirect ? (
                  <Link
                    key={c.id}
                    to="/messages"
                    className="block rounded-2xl border border-border p-4 transition-colors hover:bg-secondary/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-sm">{c.name}</p>
                      <CampaignStatusBadge status={c.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {c.category} · {formatMoney(c.budget, displayCurrency)} · {c.applicationsCount}{" "}
                      {c.applicationsCount === 1 ? "message" : "messages"}
                    </p>
                  </Link>
                ) : (
                  <Link
                    key={c.id}
                    to="/campaigns/$campaignId"
                    params={{ campaignId: c.id }}
                    className="block rounded-2xl border border-border p-4 transition-colors hover:bg-secondary/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-sm">{c.name}</p>
                      <CampaignStatusBadge status={c.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {c.category} · {formatMoney(c.budget, displayCurrency)} · {c.applicationsCount}/
                      {c.creatorsCount} {c.creatorsCount === 1 ? "creator" : "creators"} applied
                    </p>
                    {c.progress !== null && <Progress value={c.progress} className="mt-3 h-1.5" />}
                  </Link>
                ),
              )
            )}
          </div>
        </div>

        <div className="card-elevated p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Live activity feed</h2>
            <Link to="/messages" className="text-sm font-medium text-primary hover:underline">
              Inbox
            </Link>
          </div>
          <ul className="mt-4 space-y-4">
            {loadingInquiries ? (
              Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="flex gap-3">
                  <Skeleton className="mt-1 size-8 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-2.5 w-20" />
                  </div>
                </li>
              ))
            ) : realActivities.length === 0 ? (
              <li className="py-8 text-center">
                <p className="text-xs text-muted-foreground">No recent brand activity.</p>
                <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
                  <Link to="/discover">Browse creators</Link>
                </Button>
              </li>
            ) : (
              realActivities.slice(0, 5).map((n) => (
                <li key={n.id} className="flex gap-3">
                  <span
                    className={
                      n.isAccepted
                        ? "mt-1 grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "mt-1 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
                    }
                  >
                    {n.isAccepted ? (
                      <CheckCircle2 className="size-4" />
                    ) : (
                      <MessageSquare className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-medium">{n.title}</p>
                    <p className="text-[10px] text-muted-foreground">{n.time}</p>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      <div className="mt-9 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Recommended influencers</h2>
          <p className="text-sm text-muted-foreground">
            Regional creators registered on Influencers.com
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-xl">
          <Link to="/discover">
            <Users className="size-4" /> Browse all
          </Link>
        </Button>
      </div>
      <div className="mt-4">
        {loadingCreators ? (
          <LoadingSkeleton rows={6} />
        ) : recommended.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border py-12 text-center">
            <p className="text-xs text-muted-foreground">No creators match criteria yet.</p>
            <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
              <Link to="/discover">Explore marketplace</Link>
            </Button>
          </div>
        ) : (
          <CreatorGrid creators={recommended} />
        )}
      </div>
    </AppShell>
  );
}
