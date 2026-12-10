import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import {
  AlertTriangle,
  BadgeCheck,
  Download,
  GitCompareArrows,
  Loader2,
  MessageSquare,
  RefreshCw,
  X,
} from "lucide-react";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { EmptyState } from "@/components/business/common";
import { Button } from "@/components/ui/button";
import { formatFollowers, formatMoney, useDisplayCurrency, type Creator } from "@/data/mock";
import { getCreatorDetail, mapBackendCreatorToCreator } from "@/lib/business-api";

const searchSchema = z.object({ ids: fallback(z.string(), "").default("") });

export const Route = createFileRoute("/compare")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Compare Influencers — Influencers.com Business" },
      {
        name: "description",
        content:
          "Compare creators side by side on followers, engagement, pricing, audience and past collaborations.",
      },
      { property: "og:title", content: "Compare Influencers — Influencers.com Business" },
      {
        property: "og:description",
        content: "Side-by-side creator comparison before you send a collaboration request.",
      },
    ],
  }),
  component: Compare,
});

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

function Compare() {
  useDisplayCurrency();
  const navigate = useNavigate();
  const { ids } = Route.useSearch();
  const idList = ids
    ? ids
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const { data: compareResult, isLoading, refetch } = useQuery<{
    creators: Creator[];
    failedCount: number;
  }>({
    queryKey: ["compare-creators", idList],
    queryFn: async () => {
      if (idList.length === 0) return { creators: [], failedCount: 0 };
      const results = await Promise.allSettled(
        idList.map(async (id) => {
          const detail = await getCreatorDetail(id);
          return mapBackendCreatorToCreator(detail);
        }),
      );
      const creators = results
        .filter((r): r is PromiseFulfilledResult<Creator> => r.status === "fulfilled")
        .map((r) => r.value);
      const failedCount = results.filter((r) => r.status === "rejected").length;
      return { creators, failedCount };
    },
    enabled: idList.length > 0,
  });

  const selected = compareResult?.creators ?? [];
  const failedCount = compareResult?.failedCount ?? 0;

  const handleRemoveCreator = (idToRemove: string) => {
    const remaining = idList.filter((id) => id !== idToRemove);
    void navigate({
      to: "/compare",
      search: { ids: remaining.join(",") },
      replace: true,
    });
  };

  const rows: {
    label: string;
    textValue: (c: Creator) => string;
    render: (c: Creator) => React.ReactNode;
  }[] = [
    {
      label: "Followers",
      textValue: (c) => formatFollowers(c.followers),
      render: (c) => formatFollowers(c.followers),
    },
    {
      label: "Engagement",
      textValue: (c) => `${c.engagement}%`,
      render: (c) => `${c.engagement}%`,
    },
    {
      label: "Location",
      textValue: (c) => c.location || "—",
      render: (c) => c.location || "—",
    },
    {
      label: "Category",
      textValue: (c) => (c.category as string) || "—",
      render: (c) => (c.category as string) || "—",
    },
    {
      label: "Languages",
      textValue: (c) => (c.languages?.length ? c.languages.join(", ") : "—"),
      render: (c) => (c.languages?.length ? c.languages.join(", ") : "—"),
    },
    {
      label: "Platforms",
      textValue: (c) =>
        c.socials?.length ? c.socials.map((s) => s.platform).join(", ") : c.mainPlatform || "—",
      render: (c) =>
        c.socials?.length ? c.socials.map((s) => s.platform).join(", ") : c.mainPlatform || "—",
    },
    {
      label: "Services",
      textValue: (c) => (c.services?.length ? c.services.map((s) => s.name).join(", ") : "—"),
      render: (c) => (c.services?.length ? c.services.map((s) => s.name).join(", ") : "—"),
    },
    {
      label: "Starting price",
      textValue: (c) => formatMoney(c.startingPrice || 0, c.currency || "INR"),
      render: (c) => formatMoney(c.startingPrice || 0, c.currency || "INR"),
    },
    {
      label: "Audience",
      textValue: (c) =>
        c.audience
          ? `${c.audience.female}% female · ${c.audience.topAge}${c.audience.topCities?.length ? ` · ${c.audience.topCities[0]}` : ""}`
          : "—",
      render: (c) =>
        c.audience
          ? `${c.audience.female}% female · ${c.audience.topAge}${c.audience.topCities?.length ? ` · ${c.audience.topCities[0]}` : ""}`
          : "—",
    },
    {
      label: "Previous collaborations",
      textValue: (c) =>
        c.collaborations?.length ? c.collaborations.map((x) => x.brand).join(", ") : "—",
      render: (c) =>
        c.collaborations?.length ? c.collaborations.map((x) => x.brand).join(", ") : "—",
    },
    {
      label: "Response rate",
      textValue: (c) => (c.responseRate != null ? `${c.responseRate}%` : "—"),
      render: (c) => (c.responseRate != null ? `${c.responseRate}%` : "—"),
    },
  ];

  const handleExportCsv = () => {
    if (selected.length === 0) return;
    const header = ["Metric", ...selected.map((c) => `${c.name} (${c.handle})`)];
    const lines = [
      header.map(escapeCsvCell).join(","),
      ...rows.map((r) =>
        [r.label, ...selected.map((c) => r.textValue(c))].map(escapeCsvCell).join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `creator-comparison-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <PageHeader
        title="Influencer comparison"
        subtitle="Compare up to four creators before you commit budget."
        actions={
          selected.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="rounded-xl" onClick={handleExportCsv}>
                <Download className="size-4" /> Export CSV
              </Button>
              <Button asChild className="rounded-xl">
                <Link to="/messages">
                  <MessageSquare className="size-4" /> Open Messages
                </Link>
              </Button>
            </div>
          )
        }
      />

      {failedCount > 0 && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
        >
          <span className="inline-flex items-center gap-2 text-foreground">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
            {failedCount} {failedCount === 1 ? "creator profile" : "creator profiles"} could not be
            loaded.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => void refetch()}
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
          <span className="ml-2 text-xs text-muted-foreground">Loading creator comparison...</span>
        </div>
      ) : selected.length === 0 ? (
        <EmptyState
          icon={<GitCompareArrows className="size-5" />}
          title={failedCount > 0 ? "Could not load selected creators" : "No creators selected"}
          description={
            failedCount > 0
              ? "Please retry or select creators again from Discover."
              : "Tick the Compare box on creator cards in Discover to build a comparison."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {failedCount > 0 && (
                <Button variant="outline" className="rounded-xl" onClick={() => void refetch()}>
                  <RefreshCw className="size-4" /> Retry
                </Button>
              )}
              <Button asChild className="rounded-xl">
                <Link to="/discover">Discover influencers</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="card-elevated overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-10 w-28 min-w-[112px] border-r border-border bg-card px-3 py-5 text-left align-bottom text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:w-44 sm:px-5"
                >
                  Metric
                </th>
                {selected.map((c) => (
                  <th
                    key={c.id}
                    scope="col"
                    className="relative border-l border-border px-5 py-5 text-left align-top"
                  >
                    <button
                      type="button"
                      aria-label={`Remove ${c.name} from comparison`}
                      onClick={() => handleRemoveCreator(c.id)}
                      className="absolute right-3 top-3 grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                    <img
                      src={c.avatar}
                      alt={c.name}
                      className="size-14 rounded-2xl object-cover shadow-soft"
                    />
                    <p className="mt-2 inline-flex items-center gap-1 font-display text-base font-semibold">
                      {c.name}
                      {c.verified && <BadgeCheck className="size-4 text-primary" />}
                    </p>
                    <p className="text-xs font-normal text-muted-foreground">{c.handle}</p>
                    <Button asChild size="sm" variant="outline" className="mt-3 rounded-lg">
                      <Link to="/creators/$creatorId" params={{ creatorId: c.id }}>
                        View profile
                      </Link>
                    </Button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.label} className={i % 2 ? "bg-secondary/40" : ""}>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 w-28 min-w-[112px] border-r border-border px-3 py-3.5 text-left font-medium text-muted-foreground sm:w-44 sm:px-5 ${
                      i % 2 ? "bg-secondary" : "bg-card"
                    }`}
                  >
                    {r.label}
                  </th>
                  {selected.map((c) => (
                    <td key={c.id} className="border-l border-border px-5 py-3.5">
                      {r.render(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
